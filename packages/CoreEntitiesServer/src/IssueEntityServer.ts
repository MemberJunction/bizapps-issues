import { BaseEntity, BaseEntityEvent, EntitySaveOptions, LogError, UserInfo } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import { ActionEngineServer } from '@memberjunction/actions';
import { ActionParam } from '@memberjunction/actions-base';
import { mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import { IssueEngine } from '@mj-biz-apps/issues-core';

import { SequenceService, registerIssueNumberingPolicy } from './SequenceService.js';
import {
  ISSUES_APPLICATION_ID,
  ISSUES_NOTIFICATION_ENTITY_NAME,
  ISSUE_NOTIFICATION_TYPES,
  dedupeUserIds,
  formatIssueLabel,
  isHighOrCriticalIssue,
  resolveAssigneeUserIDs,
  resolveReporterUserID,
  sendIssueNotification,
  stampNotificationsActionCompleted,
} from './IssueNotificationHelper.js';

registerIssueNumberingPolicy();

/**
 * Server-side subclass of {@link mjBizAppsIssuesIssueEntity}.
 *
 * Owns the SERVER-ONLY lifecycle side-effects that must fire on EVERY save path
 * (UI, API, automation) — not just when callers route through IssueService:
 *
 *   1. **IssueNumber assignment** (insert only) — via the atomic
 *      spAssignNextIssueNumber proc, before super.Save(); immutable thereafter.
 *   2. **Lifecycle timestamp stamping** (in Save(), before super.Save()) — when
 *      StatusID changes: stamp ResolvedAt on entering a Resolved/Terminal status,
 *      ClosedAt on entering a Terminal status, and clear them on reopen. These
 *      mutate the row being written, so they happen inline.
 *   3. **IssueType action hooks** (post-save, via RegisterEventHandler) — fire
 *      OnCreate (insert), OnStatusChange (+ OnClose on terminal), and OnAssign
 *      (assignee change) through the Action engine.
 *   4. **Unified Inbox notifications & `ActionCompletedAt` sync** (post-save) —
 *      emit `Issues: Issue Assigned` and `Issues: Status Changed` through
 *      `NotificationEngine`, and stamp `ActionCompletedAt` on open assignment
 *      notifications when reassigned and on open assignment + SLA notifications
 *      when resolved or closed.
 *
 * Registered at priority 2 so this server subclass wins over the priority-1
 * client-shared entity.
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Issues: Issues', 2)
export class IssueEntityServer extends mjBizAppsIssuesIssueEntity {
  private _hookHandlerRegistered = false;

  public override async Save(options?: EntitySaveOptions): Promise<boolean> {
    this.ensureHookHandler();

    const isNew = !this.IsSaved;

    // Snapshot the status & assignee transitions BEFORE super.Save() resets dirty flags.
    const statusField = this.GetFieldByName('StatusID');
    const statusChanged = statusField?.Dirty ?? false;
    const oldStatusID = (statusField?.OldValue as string | null) ?? null;

    const assigneeField = this.GetFieldByName('AssigneeRecordID');
    const assigneeEntityField = this.GetFieldByName('AssigneeEntityID');
    const assigneeChanged = (assigneeField?.Dirty ?? false) || (assigneeEntityField?.Dirty ?? false);
    const oldAssigneeEntityID = assigneeEntityField?.Dirty
      ? ((assigneeEntityField.OldValue as string | null) ?? null)
      : (this.AssigneeEntityID ?? null);
    const oldAssigneeRecordID = assigneeField?.Dirty
      ? ((assigneeField.OldValue as string | null) ?? null)
      : (this.AssigneeRecordID ?? null);
    const assigneeEntityChanged = assigneeEntityField?.Dirty ?? false;

    // 1. IssueNumber is server-assigned and immutable. On insert the sequence
    //    service ALWAYS allocates it (overwriting anything a client supplied);
    //    on update any attempted change is logged and reverted to the stored value.
    if (isNew) {
      await this.assignIssueNumber();
    } else {
      this.restoreIssueNumberIfTampered();
    }

    // 2. Lifecycle timestamps — stamp inline so they're part of this write.
    //    On insert, treat the initial status as "entered" too.
    if (statusChanged || isNew) {
      await this.stampLifecycleTimestamps();
    }

    // Stash what the post-save hook handler needs (dirty flags are gone after save).
    this._pendingHookContext = {
      isNew,
      statusChanged: statusChanged && !isNew,
      oldStatusID,
      assigneeChanged: assigneeChanged && !isNew,
      assigneeEntityChanged,
      oldAssigneeEntityID,
      oldAssigneeRecordID,
    };

    return super.Save(options);
  }

  // ------------------------------------------------------------------
  // 1. IssueNumber assignment
  // ------------------------------------------------------------------

  /** Allocates and sets IssueNumber for a new Issue based on its AppScope. */
  private async assignIssueNumber(): Promise<void> {
    this.validateAppScope();
    try {
      this.IssueNumber = await SequenceService.assignNextIssueNumber(this.AppScope, this);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      LogError(`IssueEntityServer: failed to assign IssueNumber (AppScope=${this.AppScope ?? '(null)'}): ${msg}`);
      throw err;
    }
  }

  /**
   * Validates AppScope before it feeds the numbering routine. Null/blank is allowed
   * (the routine defaults it to 'ISS'); anything else must be 1-50 characters of
   * letters, digits, spaces, underscores or hyphens — preventing a client from
   * minting unbounded junk sequence scopes, colliding via 50-char DB truncation,
   * or smuggling SQL metacharacters.
   */
  private validateAppScope(): void {
    const scope = this.AppScope;
    if (scope == null || scope.trim().length === 0) {
      return;
    }
    if (!APP_SCOPE_PATTERN.test(scope)) {
      const msg = `IssueEntityServer: invalid AppScope '${scope}' — must be 1-50 characters of letters, digits, spaces, underscores or hyphens`;
      LogError(msg);
      throw new Error(msg);
    }
  }

  /**
   * IssueNumber is server-assigned and immutable. If a client dirtied it on an
   * update, restore the stored value and log the tamper attempt so the write
   * cannot move an issue onto another number or trigger a UQ_Issue_IssueNumber collision.
   */
  private restoreIssueNumberIfTampered(): void {
    const field = this.GetFieldByName('IssueNumber');
    if (field?.Dirty) {
      const oldValue = (field.OldValue as string | null) ?? null;
      LogError(
        `IssueEntityServer: IssueNumber is immutable — ignoring attempted change to '${this.IssueNumber ?? '(null)'}' on issue ${this.ID} and restoring '${oldValue ?? '(null)'}'`,
      );
      this.IssueNumber = oldValue;
    }
  }

  // ------------------------------------------------------------------
  // 2. Lifecycle timestamp stamping (inline, mutates the row)
  // ------------------------------------------------------------------

  /**
   * Stamps ResolvedAt / ClosedAt based on the NEW status's flags:
   *  - entering an IsResolved OR IsTerminal status → set ResolvedAt (if not already set)
   *  - entering an IsTerminal status → set ClosedAt
   *  - leaving into a non-terminal, non-resolved (active) status (reopen) → clear both
   * Loads the engine for the IsResolved/IsTerminal lookup.
   */
  private async stampLifecycleTimestamps(): Promise<void> {
    await IssueEngine.Instance.Config(false, this.ContextCurrentUser);

    const isResolved = IssueEngine.Instance.IsResolvedStatus(this.StatusID);
    const isTerminal = IssueEngine.Instance.IsTerminalStatus(this.StatusID);
    const now = new Date();

    if (isTerminal) {
      if (!this.ResolvedAt) {
        this.ResolvedAt = now;
      }
      this.ClosedAt = now;
    } else if (isResolved) {
      if (!this.ResolvedAt) {
        this.ResolvedAt = now;
      }
      // Resolved-but-not-closed: ensure not marked closed.
      this.ClosedAt = null;
    } else {
      // Active (reopened or never resolved): clear lifecycle stamps.
      this.ResolvedAt = null;
      this.ClosedAt = null;
    }
  }

  // ------------------------------------------------------------------
  // 3. Action hooks & Unified Inbox notifications (post-save reactions)
  // ------------------------------------------------------------------

  private _pendingHookContext: HookContext | null = null;

  /**
   * Registers a per-instance save-event handler (once) that fires the IssueType
   * action hooks and Unified Inbox notifications AFTER the save finalizes.
   * Fire-and-forget; failures are logged, never propagated — a misconfigured hook
   * or notification error must not break the save.
   */
  private ensureHookHandler(): void {
    if (this._hookHandlerRegistered) {
      return;
    }
    this._hookHandlerRegistered = true;

    this.RegisterEventHandler((event: BaseEntityEvent) => {
      if (event.type !== 'save') {
        return;
      }
      const ctx = this._pendingHookContext;
      this._pendingHookContext = null;
      if (!ctx) {
        return;
      }
      this.firePostSaveReactions(ctx).catch((err: Error) => {
        const msg = err instanceof Error ? err.message : String(err);
        LogError(`IssueEntityServer: post-save reaction failed for issue ${this.ID}: ${msg}`);
      });
    });
  }

  private async firePostSaveReactions(ctx: HookContext): Promise<void> {
    try {
      await this.fireLifecycleHooks(ctx);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      LogError(`IssueEntityServer: lifecycle hook firing failed for issue ${this.ID}: ${msg}`);
    }

    try {
      await this.dispatchNotifications(ctx);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      LogError(`IssueEntityServer: notification dispatch failed for issue ${this.ID}: ${msg}`);
    }
  }

  /** Dispatches the IssueType action hooks for the events that occurred this save. */
  private async fireLifecycleHooks(ctx: HookContext): Promise<void> {
    await IssueEngine.Instance.Config(false, this.ContextCurrentUser);
    const issueType = IssueEngine.Instance.IssueTypeByID(this.IssueTypeID);
    if (!issueType) {
      return;
    }

    if (ctx.isNew) {
      await this.fireHook(issueType.OnCreateActionID);
    }
    if (ctx.statusChanged) {
      await this.fireHook(issueType.OnStatusChangeActionID);
      if (IssueEngine.Instance.IsTerminalStatus(this.StatusID)) {
        await this.fireHook(issueType.OnCloseActionID);
      }
    }
    if (ctx.assigneeChanged) {
      await this.fireHook(issueType.OnAssignActionID);
    }
  }

  /**
   * Fires a single IssueType action hook by Action ID, passing the issue's identity
   * as input params. No-op when actionID is null. Failures are logged, not thrown.
   */
  private async fireHook(actionID: string | null): Promise<void> {
    if (!actionID) {
      return;
    }
    try {
      const contextUser: UserInfo | undefined = this.ContextCurrentUser;
      await ActionEngineServer.Instance.Config(false, contextUser);
      const action = ActionEngineServer.Instance.Actions.find((a) => a.ID === actionID);
      if (!action) {
        LogError(`IssueEntityServer.fireHook: Action ${actionID} not found`);
        return;
      }

      const params: ActionParam[] = [
        { Name: 'IssueID', Value: this.ID, Type: 'Input' },
        { Name: 'IssueNumber', Value: this.IssueNumber, Type: 'Input' },
        { Name: 'Title', Value: this.Title, Type: 'Input' },
        { Name: 'StatusID', Value: this.StatusID, Type: 'Input' },
        { Name: 'Priority', Value: this.Priority, Type: 'Input' },
        { Name: 'Severity', Value: this.Severity, Type: 'Input' },
      ];

      await ActionEngineServer.Instance.RunAction({
        Action: action,
        ContextUser: contextUser,
        Params: params,
        Filters: [],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      LogError(`IssueEntityServer.fireHook: failed to run Action ${actionID}: ${msg}`);
    }
  }

  // ------------------------------------------------------------------
  // 4. Unified Inbox notifications & ActionCompletedAt hooks
  // ------------------------------------------------------------------

  /**
   * Dispatches `Issues: Issue Assigned` and `Issues: Status Changed` notifications
   * and stamps `ActionCompletedAt` on superseded or resolved actionable notifications.
   */
  private async dispatchNotifications(ctx: HookContext): Promise<void> {
    const contextUser = this.ContextCurrentUser;
    if (!contextUser) {
      return;
    }

    const shouldHandleAssignment =
      ctx.assigneeChanged ||
      (ctx.isNew && Boolean(this.AssigneeEntityID) && Boolean(this.AssigneeRecordID));

    if (shouldHandleAssignment) {
      await this.handleAssignmentNotifications(ctx, contextUser);
    }

    if (ctx.statusChanged) {
      await this.handleStatusChangedNotifications(ctx, contextUser);
    }
  }

  private async handleAssignmentNotifications(
    ctx: HookContext,
    contextUser: UserInfo,
  ): Promise<void> {
    const provider = this.RunViewProviderToUse;
    const actorUserId = contextUser.ID ?? null;

    const newAssigneeUserIDs = await resolveAssigneeUserIDs(
      this.AssigneeEntityID,
      this.AssigneeRecordID,
      contextUser,
      provider,
      this.AssigneeEntity,
    );

    let previousAssigneeUserIDs: string[] = [];
    if (!ctx.isNew && ctx.oldAssigneeEntityID && ctx.oldAssigneeRecordID) {
      const knownOldEntityName = ctx.assigneeEntityChanged ? null : this.AssigneeEntity;
      previousAssigneeUserIDs = await resolveAssigneeUserIDs(
        ctx.oldAssigneeEntityID,
        ctx.oldAssigneeRecordID,
        contextUser,
        provider,
        knownOldEntityName,
      );
    }

    const newSet = new Set(newAssigneeUserIDs.map((id) => id.toLowerCase()));
    const prevSet = new Set(previousAssigneeUserIDs.map((id) => id.toLowerCase()));

    // Stamp ActionCompletedAt on open assignment notifications for previous assignees no longer assigned.
    const removedAssigneeUserIDs = previousAssigneeUserIDs.filter(
      (id) => !newSet.has(id.toLowerCase()),
    );
    if (removedAssigneeUserIDs.length > 0) {
      await stampNotificationsActionCompleted(
        {
          resourceRecordId: this.ID,
          notificationTypeIds: [ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.ID],
          userIds: removedAssigneeUserIDs,
        },
        contextUser,
        provider,
      );
    }

    // Notify newly assigned users / role holders (excluding the acting user).
    const newlyAssignedUserIDs = dedupeUserIds(
      newAssigneeUserIDs.filter((id) => !prevSet.has(id.toLowerCase())),
      actorUserId,
    );
    if (newlyAssignedUserIDs.length === 0) {
      return;
    }

    const priority = isHighOrCriticalIssue(this.Priority, this.Severity) ? 'High' : 'Normal';
    const issueLabel = formatIssueLabel(this.IssueNumber, this.Title);
    const actorLabel = contextUser.Name?.trim() || contextUser.Email?.trim() || null;
    const message = actorLabel
      ? `${actorLabel} assigned ${issueLabel} to you (Priority: ${this.Priority}, Severity: ${this.Severity}).`
      : `You have been assigned to ${issueLabel} (Priority: ${this.Priority}, Severity: ${this.Severity}).`;

    for (const userId of newlyAssignedUserIDs) {
      await sendIssueNotification(
        {
          userId,
          typeNameOrId: ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.Name,
          title: `Issue Assigned: ${issueLabel}`,
          message,
          priority,
          needsAction: true,
          resourceEntityName: ISSUES_NOTIFICATION_ENTITY_NAME,
          resourceRecordId: this.ID,
          sourceApplicationId: ISSUES_APPLICATION_ID,
          resourceConfiguration: JSON.stringify({
            issueId: this.ID,
            issueNumber: this.IssueNumber ?? null,
            entityName: ISSUES_NOTIFICATION_ENTITY_NAME,
            priority: this.Priority,
            severity: this.Severity,
          }),
        },
        contextUser,
      );
    }
  }

  private async handleStatusChangedNotifications(
    ctx: HookContext,
    contextUser: UserInfo,
  ): Promise<void> {
    await IssueEngine.Instance.Config(false, contextUser);

    const wasResolved = ctx.oldStatusID ? IssueEngine.Instance.IsResolvedStatus(ctx.oldStatusID) : false;
    const wasTerminal = ctx.oldStatusID ? IssueEngine.Instance.IsTerminalStatus(ctx.oldStatusID) : false;
    const wasResolvedOrClosed = wasResolved || wasTerminal;

    const isNowResolved = IssueEngine.Instance.IsResolvedStatus(this.StatusID);
    const isNowTerminal = IssueEngine.Instance.IsTerminalStatus(this.StatusID);
    const isNowResolvedOrClosed = isNowResolved || isNowTerminal;

    const enteringResolved = isNowResolved && !wasResolved && !wasTerminal;
    const enteringClosed = isNowTerminal && !wasTerminal;
    const isReopening = wasResolvedOrClosed && !isNowResolvedOrClosed;

    if (!enteringResolved && !enteringClosed && !isReopening) {
      return;
    }

    const provider = this.RunViewProviderToUse;
    const actorUserId = contextUser.ID ?? null;
    const issueLabel = formatIssueLabel(this.IssueNumber, this.Title);
    const statusName =
      IssueEngine.Instance.IssueStatusByID?.(this.StatusID)?.Name ??
      this.Status ??
      (isNowTerminal ? 'Closed' : isNowResolved ? 'Resolved' : 'Reopened');

    if (enteringResolved || enteringClosed) {
      // Stamp ActionCompletedAt on ALL open assignment and SLA notifications for this issue.
      await stampNotificationsActionCompleted(
        {
          resourceRecordId: this.ID,
          notificationTypeIds: [
            ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.ID,
            ISSUE_NOTIFICATION_TYPES.SLA_BREACHING_OR_BREACHED.ID,
          ],
        },
        contextUser,
        provider,
      );

      const reporterUserId = await resolveReporterUserID(
        this.ReporterPersonID,
        this.ReporterEmail,
        contextUser,
        provider,
      );
      const recipients = dedupeUserIds([reporterUserId], actorUserId);

      for (const userId of recipients) {
        await sendIssueNotification(
          {
            userId,
            typeNameOrId: ISSUE_NOTIFICATION_TYPES.STATUS_CHANGED.Name,
            title: `Issue ${statusName}: ${issueLabel}`,
            message: `${issueLabel} has been marked as ${statusName}.`,
            priority: 'Low',
            needsAction: false,
            resourceEntityName: ISSUES_NOTIFICATION_ENTITY_NAME,
            resourceRecordId: this.ID,
            sourceApplicationId: ISSUES_APPLICATION_ID,
            resourceConfiguration: JSON.stringify({
              issueId: this.ID,
              issueNumber: this.IssueNumber ?? null,
              entityName: ISSUES_NOTIFICATION_ENTITY_NAME,
              statusId: this.StatusID,
              statusName,
              reopened: false,
            }),
          },
          contextUser,
        );
      }
      return;
    }

    // Reopening from Resolved/Closed → notify Reporter AND Assignee (runtime Normal priority).
    const [reporterUserId, assigneeUserIDs] = await Promise.all([
      resolveReporterUserID(this.ReporterPersonID, this.ReporterEmail, contextUser, provider),
      resolveAssigneeUserIDs(
        this.AssigneeEntityID,
        this.AssigneeRecordID,
        contextUser,
        provider,
        this.AssigneeEntity,
      ),
    ]);

    const recipients = dedupeUserIds([reporterUserId, ...assigneeUserIDs], actorUserId);
    for (const userId of recipients) {
      await sendIssueNotification(
        {
          userId,
          typeNameOrId: ISSUE_NOTIFICATION_TYPES.STATUS_CHANGED.Name,
          title: `Issue Reopened: ${issueLabel}`,
          message: `${issueLabel} was reopened and moved to ${statusName}.`,
          priority: 'Normal',
          needsAction: false,
          resourceEntityName: ISSUES_NOTIFICATION_ENTITY_NAME,
          resourceRecordId: this.ID,
          sourceApplicationId: ISSUES_APPLICATION_ID,
          resourceConfiguration: JSON.stringify({
            issueId: this.ID,
            issueNumber: this.IssueNumber ?? null,
            entityName: ISSUES_NOTIFICATION_ENTITY_NAME,
            statusId: this.StatusID,
            statusName,
            reopened: true,
          }),
        },
        contextUser,
      );
    }
  }
}

/** Allowed AppScope shape: 1-50 chars of letters, digits, spaces, underscores or hyphens. */
const APP_SCOPE_PATTERN = /^[A-Za-z0-9 _-]{1,50}$/;

/** Snapshot of which lifecycle events occurred during a save, consumed post-save. */
interface HookContext {
  isNew: boolean;
  statusChanged: boolean;
  oldStatusID: string | null;
  assigneeChanged: boolean;
  assigneeEntityChanged: boolean;
  oldAssigneeEntityID: string | null;
  oldAssigneeRecordID: string | null;
}
