import { BaseEntity, BaseEntityEvent, EntitySaveOptions, LogError, RunView, UserInfo } from '@memberjunction/core';
import { EscapeSQLString, RegisterClass, UUIDsEqual } from '@memberjunction/global';
import { mjBizAppsIssuesIssueCommentEntity } from '@mj-biz-apps/issues-entities';

import {
  ISSUES_APPLICATION_ID,
  ISSUES_NOTIFICATION_ENTITY_NAME,
  ISSUE_NOTIFICATION_TYPES,
  dedupeUserIds,
  formatIssueLabel,
  resolveAssigneeUserIDs,
  resolveMentionedUserIDs,
  resolveReporterUserID,
  sendIssueNotification,
} from './IssueNotificationHelper.js';

/** People entity (bizapps-common) — resolved at runtime by name; the comment's AuthorPersonID FKs into it. */
const PEOPLE_ENTITY = 'MJ_BizApps_Common: People';

/** Comment fields whose modification is treated as a content edit (author-only). */
const CONTENT_FIELDS = ['Body', 'Source', 'IssueID'] as const;

/** Maximum excerpt length included in a comment notification body. */
const MAX_COMMENT_EXCERPT_CHARS = 240;

interface ParentIssueProjection {
  ID: string;
  IssueNumber: string | null;
  Title: string | null;
  ReporterPersonID: string | null;
  ReporterEmail: string | null;
  AssigneeEntityID: string | null;
  AssigneeRecordID: string | null;
  AssigneeEntity: string | null;
}

interface PendingCommentNotificationContext {
  authorUserId: string | null;
  authorDisplayName: string | null;
}

/**
 * Server-side subclass of {@link mjBizAppsIssuesIssueCommentEntity}.
 *
 * Owns the SERVER-ONLY authorship guarantees and Unified Inbox notification dispatch
 * that must hold on EVERY save path (UI, API, automation):
 *
 *   1. **Author stamping (insert)** — AuthorPersonID / AuthorEmail are derived
 *      from `this.ContextCurrentUser`, overriding any client-supplied values.
 *      The Person is resolved from the MJ user via `People.LinkedUserID` (with
 *      an Email fallback, since LinkedUserID is deprecated in bizapps-common);
 *      when no Person is linked, AuthorPersonID is null and AuthorEmail carries
 *      the authenticated user's email.
 *   2. **Author immutability + author-only edits (update)** — AuthorPersonID /
 *      AuthorEmail can never change after insert, and content edits (Body,
 *      Source, IssueID) are rejected unless the context user IS the author.
 *   3. **Unified Inbox notifications (post-save on insert)** — dispatches
 *      `Issues: Comment & Mention` via `NotificationEngine` to the parent issue's
 *      Reporter, Assignee user(s)/role holders, and any `@mentioned` MJ users
 *      (deduplicated, excluding the comment author).
 *
 * Registered at priority 2 so this server subclass wins over the priority-1
 * client-shared entity (same as IssueEntityServer).
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Issues: Issue Comments', 2)
export class IssueCommentEntityServer extends mjBizAppsIssuesIssueCommentEntity {
  private _notificationHandlerRegistered = false;
  private _pendingNotificationContext: PendingCommentNotificationContext | null = null;

  public override async Save(options?: EntitySaveOptions): Promise<boolean> {
    const isNew = !this.IsSaved;
    this.ensureNotificationHandler();

    if (isNew) {
      await this.stampAuthorFromContextUser();
      this._pendingNotificationContext = {
        authorUserId: this.ContextCurrentUser?.ID ?? null,
        authorDisplayName:
          this.ContextCurrentUser?.Name?.trim() ||
          this.ContextCurrentUser?.Email?.trim() ||
          null,
      };
    } else {
      await this.enforceAuthorOnlyEdits();
      this._pendingNotificationContext = null;
    }

    return super.Save(options);
  }

  // ------------------------------------------------------------------
  // 1. Author stamping (insert)
  // ------------------------------------------------------------------

  /**
   * Stamps AuthorPersonID/AuthorEmail from the authenticated context user,
   * discarding whatever the client sent. Comment authorship is a server fact.
   */
  private async stampAuthorFromContextUser(): Promise<void> {
    const user = this.ContextCurrentUser;
    if (!user) {
      const msg = 'IssueCommentEntityServer: cannot create a comment without a context user';
      LogError(msg);
      throw new Error(msg);
    }
    this.AuthorPersonID = await this.resolveContextPersonID(user);
    const trimmedEmail = user.Email?.trim() ?? '';
    this.AuthorEmail = trimmedEmail.length > 0 ? trimmedEmail : null;
  }

  // ------------------------------------------------------------------
  // 2. Author immutability + author-only content edits (update)
  // ------------------------------------------------------------------

  /**
   * On update: rejects any change to the authorship fields, and rejects content
   * edits (Body/Source/IssueID) unless the context user is the original author.
   */
  private async enforceAuthorOnlyEdits(): Promise<void> {
    const authorshipDirty =
      (this.GetFieldByName('AuthorPersonID')?.Dirty ?? false) ||
      (this.GetFieldByName('AuthorEmail')?.Dirty ?? false);
    if (authorshipDirty) {
      const msg = `IssueCommentEntityServer: comment authorship (AuthorPersonID/AuthorEmail) is immutable after insert (comment ${this.ID})`;
      LogError(msg);
      throw new Error(msg);
    }

    const contentDirty = CONTENT_FIELDS.some((f) => this.GetFieldByName(f)?.Dirty ?? false);
    if (!contentDirty) {
      return; // nothing guarded is changing
    }

    const user = this.ContextCurrentUser;
    if (!user || !(await this.contextUserIsAuthor(user))) {
      const msg = `IssueCommentEntityServer: only the comment's author may edit its content (comment ${this.ID})`;
      LogError(msg);
      throw new Error(msg);
    }
  }

  /** True when the context user maps to the comment's author (Person match, or non-empty email match for personless authors). */
  private async contextUserIsAuthor(user: UserInfo): Promise<boolean> {
    if (this.AuthorPersonID) {
      const personID = await this.resolveContextPersonID(user);
      return personID != null && UUIDsEqual(personID, this.AuthorPersonID);
    }
    // Personless (email-only) author: match on the authenticated user's non-empty email.
    const authorEmail = this.AuthorEmail?.trim().toLowerCase() ?? '';
    const userEmail = user.Email?.trim().toLowerCase() ?? '';
    return authorEmail.length > 0 && userEmail.length > 0 && authorEmail === userEmail;
  }

  // ------------------------------------------------------------------
  // 3. Post-save Unified Inbox notifications (Comment & Mention)
  // ------------------------------------------------------------------

  private ensureNotificationHandler(): void {
    if (this._notificationHandlerRegistered || typeof this.RegisterEventHandler !== 'function') {
      return;
    }
    this._notificationHandlerRegistered = true;

    this.RegisterEventHandler((event: BaseEntityEvent) => {
      if (event.type !== 'save') {
        return;
      }
      const ctx = this._pendingNotificationContext;
      this._pendingNotificationContext = null;
      if (!ctx) {
        return;
      }
      this.dispatchCommentNotifications(ctx).catch((err: Error) => {
        const msg = err instanceof Error ? err.message : String(err);
        LogError(
          `IssueCommentEntityServer: failed dispatching comment notifications for comment ${this.ID}: ${msg}`,
        );
      });
    });
  }

  private async dispatchCommentNotifications(
    ctx: PendingCommentNotificationContext,
  ): Promise<void> {
    const contextUser = this.ContextCurrentUser;
    if (!contextUser || !this.IssueID) {
      return;
    }

    const provider = this.RunViewProviderToUse;
    const issue = await this.loadParentIssue(this.IssueID, contextUser);
    if (!issue) {
      return;
    }

    const [reporterUserId, assigneeUserIDs, mentionedUserIDs] = await Promise.all([
      resolveReporterUserID(issue.ReporterPersonID, issue.ReporterEmail, contextUser, provider),
      resolveAssigneeUserIDs(
        issue.AssigneeEntityID,
        issue.AssigneeRecordID,
        contextUser,
        provider,
        issue.AssigneeEntity,
      ),
      resolveMentionedUserIDs(this.Body, contextUser, provider),
    ]);

    // Merge Reporter + Assignee(s) + @mentioned users into a single deduplicated set, excluding author.
    const recipients = dedupeUserIds(
      [reporterUserId, ...assigneeUserIDs, ...mentionedUserIDs],
      ctx.authorUserId,
    );
    if (recipients.length === 0) {
      return;
    }

    const mentionedSet = new Set(mentionedUserIDs.map((id) => id.toLowerCase()));
    const issueLabel = formatIssueLabel(issue.IssueNumber, issue.Title);
    const excerpt = this.buildExcerpt(this.Body);
    const authorPrefix = ctx.authorDisplayName ? `${ctx.authorDisplayName}: ` : '';

    for (const userId of recipients) {
      const isMentioned = mentionedSet.has(userId.toLowerCase());
      const title = isMentioned
        ? `Mentioned on ${issueLabel}`
        : `New Comment on ${issueLabel}`;
      const message = excerpt
        ? `${authorPrefix}${excerpt}`
        : `${ctx.authorDisplayName ?? 'Someone'} commented on ${issueLabel}.`;

      await sendIssueNotification(
        {
          userId,
          typeNameOrId: ISSUE_NOTIFICATION_TYPES.COMMENT_AND_MENTION.Name,
          title,
          message,
          priority: 'Normal',
          needsAction: false,
          resourceEntityName: ISSUES_NOTIFICATION_ENTITY_NAME,
          resourceRecordId: this.IssueID,
          sourceApplicationId: ISSUES_APPLICATION_ID,
          resourceConfiguration: JSON.stringify({
            issueId: this.IssueID,
            commentId: this.ID,
            issueNumber: issue.IssueNumber ?? null,
            entityName: ISSUES_NOTIFICATION_ENTITY_NAME,
            mentioned: isMentioned,
          }),
        },
        contextUser,
      );
    }
  }

  private async loadParentIssue(
    issueId: string,
    contextUser: UserInfo,
  ): Promise<ParentIssueProjection | null> {
    try {
      const rv = new RunView(this.RunViewProviderToUse);
      const result = await rv.RunView<ParentIssueProjection>(
        {
          EntityName: ISSUES_NOTIFICATION_ENTITY_NAME,
          ExtraFilter: `ID='${EscapeSQLString(issueId)}'`,
          Fields: [
            'ID',
            'IssueNumber',
            'Title',
            'ReporterPersonID',
            'ReporterEmail',
            'AssigneeEntityID',
            'AssigneeRecordID',
            'AssigneeEntity',
          ],
          ResultType: 'simple',
        },
        contextUser,
      );
      if (!result.Success) {
        LogError(
          `IssueCommentEntityServer.loadParentIssue: RunView failed for issue ${issueId}: ${result.ErrorMessage ?? 'unknown error'}`,
        );
        return null;
      }
      return result.Results?.[0] ?? null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      LogError(`IssueCommentEntityServer.loadParentIssue: error for issue ${issueId}: ${msg}`);
      return null;
    }
  }

  private buildExcerpt(body: string | null | undefined): string {
    const normalized = (body ?? '').replace(/\s+/g, ' ').trim();
    if (normalized.length <= MAX_COMMENT_EXCERPT_CHARS) {
      return normalized;
    }
    return `${normalized.slice(0, MAX_COMMENT_EXCERPT_CHARS - 1).trimEnd()}…`;
  }

  // ------------------------------------------------------------------
  // User → Person resolution
  // ------------------------------------------------------------------

  /**
   * Resolves the bizapps-common Person for an MJ user: prefers a
   * `LinkedUserID` match, falls back to an Email match (LinkedUserID is
   * deprecated in bizapps-common and may be unpopulated). Returns null when the
   * user has no Person record; failures are logged and treated as "no Person"
   * (AuthorEmail — stamped from the authenticated user — still identifies the author).
   */
  private async resolveContextPersonID(user: UserInfo): Promise<string | null> {
    const escapedUserID = EscapeSQLString(user.ID);
    const trimmedEmail = user.Email?.trim() ?? '';
    const escapedEmail = EscapeSQLString(trimmedEmail);
    const rv = new RunView(this.RunViewProviderToUse);
    const result = await rv.RunView<{ ID: string; LinkedUserID: string | null; Email: string | null }>(
      {
        EntityName: PEOPLE_ENTITY,
        ExtraFilter: escapedEmail
          ? `LinkedUserID='${escapedUserID}' OR Email='${escapedEmail}'`
          : `LinkedUserID='${escapedUserID}'`,
        Fields: ['ID', 'LinkedUserID', 'Email'],
        ResultType: 'simple',
      },
      user,
    );
    if (!result.Success) {
      LogError(`IssueCommentEntityServer: Person lookup failed for user ${user.ID}: ${result.ErrorMessage}`);
      return null;
    }
    const rows = result.Results ?? [];
    const byLink = rows.find((r) => r.LinkedUserID != null && UUIDsEqual(r.LinkedUserID, user.ID));
    if (byLink) {
      return byLink.ID;
    }
    if (!trimmedEmail) {
      return null;
    }
    const targetEmail = trimmedEmail.toLowerCase();
    const byEmail = rows.find(
      (r) => r.Email != null && r.Email.trim().toLowerCase() === targetEmail,
    );
    return byEmail?.ID ?? null;
  }
}
