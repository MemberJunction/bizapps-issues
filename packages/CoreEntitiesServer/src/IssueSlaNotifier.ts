import { IRunViewProvider, LogError, RunView, UserInfo } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';

import {
  ISSUES_APPLICATION_ID,
  ISSUES_NOTIFICATION_ENTITY_NAME,
  ISSUE_NOTIFICATION_TYPES,
  USER_NOTIFICATIONS_ENTITY_NAME,
  dedupeUserIds,
  formatIssueLabel,
  resolveAssigneeUserIDs,
  resolveQueueLeadUserIDs,
  sendIssueNotification,
} from './IssueNotificationHelper.js';

/** Default warning window (24h) before an SLA due timestamp, matching IssuesSlaHealthWidget & Record Digests. */
export const DEFAULT_SLA_WARNING_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Tracked SLA milestone kinds on an Issue. */
export type IssueSlaMilestone = 'FirstResponse' | 'Resolution';

/** Alert severity stages for `Issues: SLA Breaching / Breached`. */
export type IssueSlaAlertStage = 'Breaching' | 'Breached';

/** Minimal issue projection required to evaluate SLA status and resolve recipients. */
export interface IssueSlaRecord {
  ID: string;
  IssueNumber?: string | null;
  Title?: string | null;
  Priority?: string | null;
  Severity?: string | null;
  AssigneeEntityID?: string | null;
  AssigneeRecordID?: string | null;
  AssigneeEntity?: string | null;
  FirstResponseDueAt?: Date | string | null;
  FirstRespondedAt?: Date | string | null;
  ResolutionDueAt?: Date | string | null;
  ResolvedAt?: Date | string | null;
  ClosedAt?: Date | string | null;
}

/** A single active SLA threshold finding on an open issue. */
export interface IssueSlaBreachCandidate {
  Milestone: IssueSlaMilestone;
  Stage: IssueSlaAlertStage;
  DueAt: Date;
}

/** Options controlling an {@link IssueSlaNotifier.RunSweep} execution. */
export interface IssueSlaSweepOptions {
  /** Reference clock (defaults to `new Date()`). */
  Now?: Date;
  /** Pre-breach warning window in milliseconds (defaults to 24 hours). */
  WarningWindowMs?: number;
  /** Optional explicit Queue Lead MJ User IDs; when omitted, resolved from Issues admin application roles. */
  QueueLeadUserIDs?: readonly string[];
  /** Optional RunView provider override. */
  Provider?: IRunViewProvider;
  /** Optional pre-loaded issues to evaluate instead of querying open SLA-configured issues from DB. */
  Issues?: readonly IssueSlaRecord[];
}

/** Summary returned by {@link IssueSlaNotifier.RunSweep}. */
export interface IssueSlaSweepResult {
  IssuesEvaluated: number;
  AlertsSent: number;
  AlertsSkippedDuplicate: number;
  Errors: string[];
}

const SLA_ISSUE_FIELDS = [
  'ID',
  'IssueNumber',
  'Title',
  'Priority',
  'Severity',
  'AssigneeEntityID',
  'AssigneeRecordID',
  'AssigneeEntity',
  'FirstResponseDueAt',
  'FirstRespondedAt',
  'ResolutionDueAt',
  'ResolvedAt',
  'ClosedAt',
];

function parseDateValue(value: Date | string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function stageRank(stage: IssueSlaAlertStage): number {
  return stage === 'Breached' ? 2 : 1;
}

/**
 * Pure deterministic evaluator that identifies any active SLA milestones on an open issue
 * that are either approaching breach (within `warningWindowMs`) or already breached (`<= now`).
 *
 * Mirrors the milestone semantics of `EvaluateIssueSlaStatus` and `IssuesSlaHealthWidget`.
 */
export function evaluateIssueSlaAlerts(
  issue: IssueSlaRecord,
  now: Date = new Date(),
  warningWindowMs: number = DEFAULT_SLA_WARNING_WINDOW_MS,
): IssueSlaBreachCandidate[] {
  // Resolved or closed issues never emit SLA alerts.
  if (parseDateValue(issue.ResolvedAt) || parseDateValue(issue.ClosedAt)) {
    return [];
  }

  const nowMs = now.getTime();
  const windowMs = Math.max(0, warningWindowMs);
  const candidates: IssueSlaBreachCandidate[] = [];

  const checkMilestone = (
    milestone: IssueSlaMilestone,
    dueRaw: Date | string | null | undefined,
    completedRaw: Date | string | null | undefined,
  ): void => {
    if (parseDateValue(completedRaw)) {
      return;
    }
    const dueAt = parseDateValue(dueRaw);
    if (!dueAt) {
      return;
    }
    const dueMs = dueAt.getTime();
    if (dueMs <= nowMs) {
      candidates.push({ Milestone: milestone, Stage: 'Breached', DueAt: dueAt });
    } else if (dueMs <= nowMs + windowMs) {
      candidates.push({ Milestone: milestone, Stage: 'Breaching', DueAt: dueAt });
    }
  };

  checkMilestone('FirstResponse', issue.FirstResponseDueAt, issue.FirstRespondedAt);
  checkMilestone('Resolution', issue.ResolutionDueAt, issue.ResolvedAt);

  return candidates;
}

interface ExistingSlaNotificationRow {
  UserID: string | null;
  Title: string | null;
  ResourceConfiguration: string | null;
}

/**
 * Server-side SLA threshold evaluator and Unified Inbox notifier (`Issues: SLA Breaching / Breached`).
 *
 * Designed to be invoked from scheduled jobs, SLA monitoring sweeps, or on-demand server checks.
 * Emits `High`-priority actionable notifications (`needsAction: true`) to the issue's assignee(s)
 * and Queue Lead(s) with two-layer idempotent deduplication:
 *   1. Persistent database check against open (`ActionCompletedAt IS NULL`) `MJ: User Notifications`
 *      rows so repeated sweeps across restarts or multi-node deployments never spam.
 *   2. In-memory dedup set guarding repeated in-process sweeps and pre-Edge-10 schemas.
 *
 * Allows a single escalation alert when a milestone transitions from `Breaching` → `Breached`.
 */
export class IssueSlaNotifier {
  private static _instance: IssueSlaNotifier | null = null;

  public static get Instance(): IssueSlaNotifier {
    if (!IssueSlaNotifier._instance) {
      IssueSlaNotifier._instance = new IssueSlaNotifier();
    }
    return IssueSlaNotifier._instance;
  }

  /** In-memory highest-sent stage rank keyed by `issueId:userId:milestone` (lowercased). */
  private readonly sentStageRankByKey = new Map<string, number>();

  /** Clears the in-memory dedup cache (primarily for tests or manual resets). */
  public ResetInMemoryCache(): void {
    this.sentStageRankByKey.clear();
  }

  /**
   * Evaluates open issues with configured SLA deadlines and dispatches deduplicated
   * `Issues: SLA Breaching / Breached` notifications to assignees and queue leads.
   */
  public async RunSweep(
    contextUser: UserInfo,
    options: IssueSlaSweepOptions = {},
  ): Promise<IssueSlaSweepResult> {
    const now = options.Now ?? new Date();
    const warningWindowMs = options.WarningWindowMs ?? DEFAULT_SLA_WARNING_WINDOW_MS;
    const provider = options.Provider;
    const errors: string[] = [];

    let issues: readonly IssueSlaRecord[];
    if (options.Issues) {
      issues = options.Issues;
    } else {
      const loaded = await this.loadOpenSlaIssues(contextUser, provider, errors);
      issues = loaded;
    }

    const queueLeadUserIDs =
      options.QueueLeadUserIDs !== undefined
        ? dedupeUserIds(options.QueueLeadUserIDs)
        : await resolveQueueLeadUserIDs(contextUser, provider);

    let alertsSent = 0;
    let alertsSkippedDuplicate = 0;

    for (const issue of issues) {
      try {
        const outcome = await this.EvaluateAndNotifyIssue(issue, contextUser, {
          Now: now,
          WarningWindowMs: warningWindowMs,
          QueueLeadUserIDs: queueLeadUserIDs,
          Provider: provider,
        });
        alertsSent += outcome.AlertsSent;
        alertsSkippedDuplicate += outcome.AlertsSkippedDuplicate;
        errors.push(...outcome.Errors);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        LogError(`IssueSlaNotifier.RunSweep: failed evaluating issue ${issue.ID}: ${msg}`);
        errors.push(`Issue ${issue.ID}: ${msg}`);
      }
    }

    return {
      IssuesEvaluated: issues.length,
      AlertsSent: alertsSent,
      AlertsSkippedDuplicate: alertsSkippedDuplicate,
      Errors: errors,
    };
  }

  /**
   * Evaluates a single issue's SLA milestones and emits any non-duplicate alerts.
   */
  public async EvaluateAndNotifyIssue(
    issue: IssueSlaRecord,
    contextUser: UserInfo,
    options: Omit<IssueSlaSweepOptions, 'Issues'> = {},
  ): Promise<Omit<IssueSlaSweepResult, 'IssuesEvaluated'>> {
    const now = options.Now ?? new Date();
    const warningWindowMs = options.WarningWindowMs ?? DEFAULT_SLA_WARNING_WINDOW_MS;
    const provider = options.Provider;
    const errors: string[] = [];

    const candidates = evaluateIssueSlaAlerts(issue, now, warningWindowMs);
    if (candidates.length === 0) {
      return { AlertsSent: 0, AlertsSkippedDuplicate: 0, Errors: errors };
    }

    const assigneeUserIDs = await resolveAssigneeUserIDs(
      issue.AssigneeEntityID,
      issue.AssigneeRecordID,
      contextUser,
      provider,
      issue.AssigneeEntity,
    );
    const queueLeadUserIDs =
      options.QueueLeadUserIDs !== undefined
        ? dedupeUserIds(options.QueueLeadUserIDs)
        : await resolveQueueLeadUserIDs(contextUser, provider);

    const recipients = dedupeUserIds([...assigneeUserIDs, ...queueLeadUserIDs]);
    if (recipients.length === 0) {
      return { AlertsSent: 0, AlertsSkippedDuplicate: 0, Errors: errors };
    }

    const existingRankMap = await this.loadExistingOpenAlertRanks(issue.ID, contextUser, provider);
    const issueLabel = formatIssueLabel(issue.IssueNumber, issue.Title);

    let alertsSent = 0;
    let alertsSkippedDuplicate = 0;

    for (const candidate of candidates) {
      const targetRank = stageRank(candidate.Stage);
      const milestoneLabel =
        candidate.Milestone === 'FirstResponse' ? 'First Response' : 'Resolution';

      for (const userId of recipients) {
        const key = this.buildDedupKey(issue.ID, userId, candidate.Milestone);
        const persistedRank = existingRankMap.get(key) ?? 0;
        const inMemoryRank = this.sentStageRankByKey.get(key) ?? 0;

        if (Math.max(persistedRank, inMemoryRank) >= targetRank) {
          alertsSkippedDuplicate++;
          continue;
        }

        const title = `SLA ${candidate.Stage}: ${issueLabel} (${milestoneLabel})`;
        const verb = candidate.Stage === 'Breached' ? 'has breached' : 'is approaching breach';
        const message = `${milestoneLabel} SLA for ${issueLabel} ${verb} (due ${candidate.DueAt.toISOString()}).`;

        const result = await sendIssueNotification(
          {
            userId,
            typeNameOrId: ISSUE_NOTIFICATION_TYPES.SLA_BREACHING_OR_BREACHED.Name,
            title,
            message,
            priority: 'High',
            needsAction: true,
            resourceEntityName: ISSUES_NOTIFICATION_ENTITY_NAME,
            resourceRecordId: issue.ID,
            sourceApplicationId: ISSUES_APPLICATION_ID,
            resourceConfiguration: JSON.stringify({
              issueId: issue.ID,
              issueNumber: issue.IssueNumber ?? null,
              entityName: ISSUES_NOTIFICATION_ENTITY_NAME,
              milestone: candidate.Milestone,
              slaState: candidate.Stage,
              dueAt: candidate.DueAt.toISOString(),
            }),
          },
          contextUser,
        );

        if (result?.success !== false && result !== null) {
          this.sentStageRankByKey.set(key, targetRank);
          existingRankMap.set(key, targetRank);
          alertsSent++;
        } else {
          errors.push(`Failed sending SLA alert to user ${userId} for issue ${issue.ID}`);
        }
      }
    }

    return {
      AlertsSent: alertsSent,
      AlertsSkippedDuplicate: alertsSkippedDuplicate,
      Errors: errors,
    };
  }

  private buildDedupKey(issueId: string, userId: string, milestone: IssueSlaMilestone): string {
    return `${issueId.trim().toLowerCase()}:${userId.trim().toLowerCase()}:${milestone}`;
  }

  private async loadOpenSlaIssues(
    contextUser: UserInfo,
    provider: IRunViewProvider | undefined,
    errors: string[],
  ): Promise<IssueSlaRecord[]> {
    try {
      const rv = new RunView(provider);
      const result = await rv.RunView<IssueSlaRecord>(
        {
          EntityName: ISSUES_NOTIFICATION_ENTITY_NAME,
          ExtraFilter:
            'ResolvedAt IS NULL AND ClosedAt IS NULL AND (FirstResponseDueAt IS NOT NULL OR ResolutionDueAt IS NOT NULL)',
          Fields: SLA_ISSUE_FIELDS,
          ResultType: 'simple',
        },
        contextUser,
      );
      if (!result.Success) {
        const errMsg = result.ErrorMessage ?? 'unknown error';
        LogError(`IssueSlaNotifier.loadOpenSlaIssues: RunView failed: ${errMsg}`);
        errors.push(`Load open SLA issues failed: ${errMsg}`);
        return [];
      }
      return result.Results ?? [];
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      LogError(`IssueSlaNotifier.loadOpenSlaIssues: error: ${msg}`);
      errors.push(`Load open SLA issues error: ${msg}`);
      return [];
    }
  }

  /**
   * Loads open (`ActionCompletedAt IS NULL`) `Issues: SLA Breaching / Breached` notifications
   * for `issueId` and maps `(issueId:userId:milestone)` → highest already-sent stage rank.
   */
  private async loadExistingOpenAlertRanks(
    issueId: string,
    contextUser: UserInfo,
    provider?: IRunViewProvider,
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    try {
      const rv = new RunView(provider);
      const result = await rv.RunView<ExistingSlaNotificationRow>(
        {
          EntityName: USER_NOTIFICATIONS_ENTITY_NAME,
          ExtraFilter: `ResourceRecordID='${EscapeSQLString(issueId)}' AND NotificationTypeID='${EscapeSQLString(ISSUE_NOTIFICATION_TYPES.SLA_BREACHING_OR_BREACHED.ID)}' AND ActionCompletedAt IS NULL`,
          Fields: ['UserID', 'Title', 'ResourceConfiguration'],
          ResultType: 'simple',
        },
        contextUser,
      );
      if (!result.Success) {
        // Pre-Edge-10 schema or transient failure — fall back to in-memory dedup gracefully.
        return map;
      }

      for (const row of result.Results ?? []) {
        const userId = row.UserID?.trim();
        if (!userId) {
          continue;
        }
        const parsed = this.extractMilestoneAndStage(row);
        if (!parsed) {
          continue;
        }
        const key = this.buildDedupKey(issueId, userId, parsed.milestone);
        const rank = stageRank(parsed.stage);
        const prev = map.get(key) ?? 0;
        if (rank > prev) {
          map.set(key, rank);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      LogError(`IssueSlaNotifier.loadExistingOpenAlertRanks: error for issue ${issueId}: ${msg}`);
    }
    return map;
  }

  private extractMilestoneAndStage(
    row: ExistingSlaNotificationRow,
  ): { milestone: IssueSlaMilestone; stage: IssueSlaAlertStage } | null {
    if (row.ResourceConfiguration) {
      try {
        const cfg = JSON.parse(row.ResourceConfiguration) as {
          milestone?: string;
          slaState?: string;
        };
        if (
          (cfg.milestone === 'FirstResponse' || cfg.milestone === 'Resolution') &&
          (cfg.slaState === 'Breaching' || cfg.slaState === 'Breached')
        ) {
          return { milestone: cfg.milestone, stage: cfg.slaState };
        }
      } catch {
        // Fall through to title heuristic.
      }
    }

    const title = row.Title ?? '';
    const stage: IssueSlaAlertStage | null = title.includes('SLA Breached')
      ? 'Breached'
      : title.includes('SLA Breaching')
        ? 'Breaching'
        : null;
    if (!stage) {
      return null;
    }
    const milestone: IssueSlaMilestone = title.includes('First Response')
      ? 'FirstResponse'
      : 'Resolution';
    return { milestone, stage };
  }
}
