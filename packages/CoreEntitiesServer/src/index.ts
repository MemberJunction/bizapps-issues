/**
 * @mj-biz-apps/issues-core-entities-server
 *
 * Server-side entity subclasses and notification services for BizApps Issues entities.
 * These hold side-effects that must run server-only and authoritatively (not in the browser):
 *   - Issue.IssueNumber assignment via DocumentNumberingEngine + atomic DB sequence routine
 *   - Lifecycle timestamp stamping and IssueType action hooks
 *   - Server-enforced comment authorship & author-only edits
 *   - Unified Inbox notifications (`NotificationEngine`) + `ActionCompletedAt` sync
 *   - Server-side SLA threshold alerting (`IssueSlaNotifier`)
 *
 * Import this package (or call LoadBizAppsIssuesEntitiesServer) from the server
 * bootstrap so the @RegisterClass decorators and numbering policies fire at startup.
 */

import { IssueEntityServer } from './IssueEntityServer.js';
import { IssueCommentEntityServer } from './IssueCommentEntityServer.js';
import { registerIssueNumberingPolicy } from './SequenceService.js';

export { IssueEntityServer } from './IssueEntityServer.js';
export { IssueCommentEntityServer } from './IssueCommentEntityServer.js';
export {
  CustomRoutineDocumentSequenceStore,
  ISSUES_ENTITY_NAME,
  ISSUE_NUMBERING_POLICY,
  SequenceService,
  registerIssueNumberingPolicy,
  type SequenceSQL,
} from './SequenceService.js';
export {
  ISSUES_APPLICATION_ID,
  ISSUES_NOTIFICATION_ENTITY_NAME,
  ISSUE_NOTIFICATION_TYPES,
  USER_NOTIFICATIONS_ENTITY_NAME,
  dedupeUserIds,
  extractMentionTokens,
  formatIssueLabel,
  isHighOrCriticalIssue,
  resolveAssigneeUserIDs,
  resolveEntityNameByID,
  resolveMentionedUserIDs,
  resolveQueueLeadUserIDs,
  resolveReporterUserID,
  resolveRoleHolderUserIDs,
  resolveUserIDFromEmail,
  resolveUserIDFromPersonID,
  sendIssueNotification,
  stampNotificationsActionCompleted,
  type NotificationPriorityLevel,
  type ParsedMentionTokens,
  type StampActionCompletedOptions,
  type UnifiedInboxNotificationParams,
} from './IssueNotificationHelper.js';
export {
  DEFAULT_SLA_WARNING_WINDOW_MS,
  IssueSlaNotifier,
  evaluateIssueSlaAlerts,
  type IssueSlaAlertStage,
  type IssueSlaBreachCandidate,
  type IssueSlaMilestone,
  type IssueSlaRecord,
  type IssueSlaSweepOptions,
  type IssueSlaSweepResult,
} from './IssueSlaNotifier.js';

/**
 * Forces the server-side entity subclasses to load so their @RegisterClass
 * decorators register (priority 2, overriding the client-shared entities) and
 * ensures the Issues `DocumentNumberingEngine` policy is registered.
 */
export function LoadBizAppsIssuesEntitiesServer(): void {
  // Reference the classes so the imports are retained and their decorators run.
  void IssueEntityServer;
  void IssueCommentEntityServer;
  registerIssueNumberingPolicy();
}
