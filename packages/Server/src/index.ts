/**
 * BizApps Issues Server Bootstrap
 *
 * Server-side bootstrap package for the BizApps Issues Open App. Ensures all
 * entity subclasses, action subclasses, core service registrations, and GraphQL
 * resolvers are registered with the MJ class factory at MJAPI startup.
 */

// Import entity and action packages to trigger @RegisterClass decorators
import '@mj-biz-apps/issues-entities';
import '@mj-biz-apps/issues-actions';

// Core services
import '@mj-biz-apps/issues-core';

// Server-side entity subclasses — must come after issues-entities so the
// priority-2 @RegisterClass registrations win over the priority-1 client entities.
import { LoadBizAppsIssuesEntitiesServer } from '@mj-biz-apps/issues-core-entities-server';
import { LoadIssuesRecordDigestProviders } from './custom/record-digest-providers.js';

// Import generated GraphQL resolvers
import './generated/generated.js';

// Import generated class registrations manifest
import { CLASS_REGISTRATIONS } from './generated/class-registrations-manifest.js';

// Re-export the manifest for consumers
export { CLASS_REGISTRATIONS } from './generated/class-registrations-manifest.js';

import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

/** Absolute paths to the generated resolver files, for use with createMJServer() */
export const RESOLVER_PATHS = [resolve(__dirname, 'generated/generated.{js,ts}')];

/**
 * Bootstrap function called by DynamicPackageLoader during MJAPI startup.
 * The static imports above handle all registration; this function ensures
 * the module is fully evaluated.
 */
export function LoadBizAppsIssuesServer(): void {
  // Static imports above ensure entities/actions/core/resolvers are registered.
  // Explicitly load the server-side entity subclasses so their priority-2
  // @RegisterClass registrations (e.g. IssueEntityServer) fire and win.
  LoadBizAppsIssuesEntitiesServer();
  // Register BizApps Issues Record Digest source providers (`issues.org.recent`,
  // `issues.person.recent`) with startup-order-independent registry wiring.
  LoadIssuesRecordDigestProviders();
  void CLASS_REGISTRATIONS;
}

export {
  ISSUES_APPLICATION_ID,
  ISSUES_NOTIFICATION_ENTITY_NAME,
  ISSUE_NOTIFICATION_TYPES,
  DEFAULT_SLA_WARNING_WINDOW_MS,
  IssueSlaNotifier,
  evaluateIssueSlaAlerts,
  stampNotificationsActionCompleted,
  type IssueSlaAlertStage,
  type IssueSlaBreachCandidate,
  type IssueSlaMilestone,
  type IssueSlaRecord,
  type IssueSlaSweepOptions,
  type IssueSlaSweepResult,
  type NotificationPriorityLevel,
  type StampActionCompletedOptions,
} from '@mj-biz-apps/issues-core-entities-server';

export {
  ISSUES_DIGEST_OWNER_APP,
  ISSUES_DIGEST_TYPE_IDS,
  ISSUES_DIGEST_PROVIDER_KEYS,
  SanitizeDigestEvidenceText,
  ComputeIssueSlaStatus,
  IssuesOrgRecentDigestProvider,
  IssuesPersonRecentDigestProvider,
  CreateIssuesRecordDigestProviders,
  RegisterIssuesRecordDigestProviders,
  LoadIssuesRecordDigestProviders,
  type IssueSlaIndicator,
  type IssueSlaEvaluation,
  type IssueDigestFieldName,
  type IssueDigestRow,
  type RecordDigestSourceKindLike,
  type RecordDigestTrustTierLike,
  type RecordDigestIdentityStatusLike,
  type RecordDigestLimitReasonLike,
  type RecordDigestEpochScopeKindLike,
  type RecordDigestBuildLimitsLike,
  type RecordDigestProfileInputLike,
  type RecordDigestTypeSourceLike,
  type RecordDigestTypeLike,
  type RecordDigestEvidenceItemLike,
  type RecordDigestDisambiguationCandidateLike,
  type RecordDigestRevocationDependencyLike,
  type RecordDigestSourceEstimateLike,
  type RecordDigestSourceValidationResultLike,
  type RecordDigestCollectionContextLike,
  type RecordDigestCollectionResultLike,
  type RecordDigestSourceProviderContract,
  type RecordDigestSourceProviderRegistryLike,
} from './custom/record-digest-providers.js';
