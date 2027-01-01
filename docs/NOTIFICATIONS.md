# BizApps Issues — Unified Inbox Notifications

BizApps Issues integrates natively with the **MemberJunction Unified Inbox** via `NotificationEngine` (`@memberjunction/notifications`). All notifications are dispatched server-side through `NotificationEngine.Instance.SendNotification(...)` — never by directly creating `MJ: User Notifications` entity rows — and participate in per-user delivery preferences, brand-kit email wrapping, and automatic `ActionCompletedAt` inbox resolution.

---

## Notification Types

Metadata records live in [`metadata/notification-types/.issues-notification-types.json`](../metadata/notification-types/.issues-notification-types.json) (synced via [`metadata/notification-types/.mj-sync.json`](../metadata/notification-types/.mj-sync.json) and ordered in [`metadata/.mj-sync.json`](../metadata/.mj-sync.json)).

| Notification Type | Record ID | Trigger Event | Recipients | Default Priority (Legacy Sort) | Runtime Priority Override | Needs Action | Default Channels | Icon & Color | Card Driver |
|---|---|---|---|---|---|---|---|---|---|
| **`Issues: Issue Assigned`** | `4B6E1D90-3A74-4F2C-9E51-82C4A01F6B11` | Issue created with an assignee or reassigned to a new user/role (`IssueEntityServer`) | Newly assigned MJ user(s) or role holders (excluding actor) | `Normal` (`10`) | `High` when issue `Priority` or `Severity` is `Critical` or `High` | `true` | In-App: `true`, Email: `true`, SMS: `false` | `fa-circle-exclamation` · `#7B1FA2` | Standard |
| **`Issues: SLA Breaching / Breached`** | `7C92E4A1-6D18-4B3F-A742-95E8D12C7A22` | Open issue first-response or resolution SLA enters warning window (`Breaching`) or passes due timestamp (`Breached`) (`IssueSlaNotifier`) | Assigned user(s) / role holders + Queue leads (deduplicated) | `High` (`5`) | Always `High` | `true` | In-App: `true`, Email: `true`, SMS: `false` | `fa-stopwatch` · `#C62828` | Standard |
| **`Issues: Comment & Mention`** | `2D4F8B63-9E25-4C1A-8B64-31A7F54E9C33` | New comment posted on an issue (`IssueCommentEntityServer`) | Issue Reporter + Assignee user(s)/role holders + `@mentioned` MJ users (deduplicated, excluding author) | `Normal` (`10`) | `Normal` | `false` | In-App: `true`, Email: `false`, SMS: `false` | `fa-comment` · `#264FAF` | Standard |
| **`Issues: Status Changed`** | `9E1A5C74-2B86-4D9E-B375-64F2C83A1D44` | Issue transitions into a `Resolved` or `Closed`/terminal status, or reopens from `Resolved`/`Closed` (`IssueEntityServer`) | Reporter (and Assignee user(s)/role holders on reopen), excluding actor | `Low` (`20`) | `Normal` on reopen | `false` | In-App: `true`, Email: `false`, SMS: `false` | `fa-circle-check` · `#2E7D32` | Standard |

All four types set `AllowUserPreference: true`, `AutoExpireDays: 30`, and `WrapInBrandKit: true`, and attach `resourceEntityName: 'MJ_BizApps_Issues: Issues'`, `resourceRecordId: issue.ID`, and `sourceApplicationId: '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E'` (`Issues` application ID).

---

## `ActionCompletedAt` Auto-Completion Hooks

Every actionable notification (`DefaultNeedsAction: true`) is automatically resolved in the Unified Inbox when the underlying issue state changes, via [`stampNotificationsActionCompleted`](../packages/CoreEntitiesServer/src/IssueNotificationHelper.ts):

| Domain Event | Trigger Location | Notification Types Stamped | Recipient Scope |
|---|---|---|---|
| **Issue Reassigned** (assignee changes or is cleared) | [`IssueEntityServer`](../packages/CoreEntitiesServer/src/IssueEntityServer.ts) post-save | `Issues: Issue Assigned` | Previous assignee user(s) / role holders (excluding users who remain assigned) |
| **Issue Resolved or Closed** (status enters `IsResolved = true` or `IsTerminal = true`) | [`IssueEntityServer`](../packages/CoreEntitiesServer/src/IssueEntityServer.ts) post-save | `Issues: Issue Assigned` **and** `Issues: SLA Breaching / Breached` | **All** users with open (`ActionCompletedAt IS NULL`) notifications for that `Issue.ID` |

Auto-completion runs via `RunView` (`ResultType: 'entity_object'`) with SQL-escaped filters (`EscapeSQLString`), sets `ActionCompletedAt` via `row.Set('ActionCompletedAt', now)` and `row.Save()`, and fails gracefully on pre-Edge-10 schemas or transient errors so the primary domain save is never disrupted.

---

## Deduplication & Boundary Rules

1. **Separation from `bizapps-tasks` Child Work Items (`IssueWorkService`):**
   - Spawning child Tasks via [`IssueWorkService.SpawnTask`](../packages/Core/src/services/IssueWorkService.ts) creates a `MJ_BizApps_Tasks: Tasks` record linked to the Issue via `TaskLink`.
   - `bizapps-issues` notifications strictly reflect **Issue-level** assignment, SLA, comment, and status events (`ResourceRecordID = issue.ID`). Task-level assignment or completion notifications belong exclusively to `bizapps-tasks` (`ResourceRecordID = task.ID`), preventing cross-app duplicate notifications.
2. **Per-App Comment & Mention Deduplication:**
   - BizApps Issues uses its own dedicated `Issues: Comment & Mention` notification type rather than emitting separate comment + mention notifications.
   - When a comment is inserted, `IssueCommentEntityServer` merges the Reporter, Assignee user(s)/role holders, and `@mentioned` MJ users into a single case-insensitive UUID set, removes the comment author, and dispatches **at most one** notification per user per comment.
3. **Idempotent SLA Alert Deduplication (`IssueSlaNotifier`):**
   - [`IssueSlaNotifier`](../packages/CoreEntitiesServer/src/IssueSlaNotifier.ts) evaluates open issues' active `FirstResponseDueAt` (when `FirstRespondedAt` is null) and `ResolutionDueAt` (when `ResolvedAt` is null) milestones using the same thresholds as [`IssuesSlaHealthWidgetComponent`](../packages/Angular/src/lib/widgets/issues-sla-health-widget.component.ts) and [`EvaluateIssueSlaStatus`](../packages/Core/src/services/IssueService.ts) (default warning window: 24 hours).
   - Two-layer idempotency prevents sweep spam:
     1. **Persistent database check:** queries open (`ActionCompletedAt IS NULL`) `Issues: SLA Breaching / Breached` rows for `(ResourceRecordID, UserID)` and inspects the stored `ResourceConfiguration` (`{ milestone, slaState }`). If an alert for that milestone at the same or higher severity (`Breached >= Breaching`) already exists, the sweep skips it.
     2. **In-memory dedup key cache:** guards repeated in-process sweeps and pre-Edge-10 databases where `ActionCompletedAt` is unavailable.
   - Escalation from `Breaching` → `Breached` emits **once** per recipient and milestone, and resolving/closing the issue automatically stamps `ActionCompletedAt` on all open SLA alerts.
4. **Polymorphic Assignee & External Communication Boundary:**
   - `Issue.AssigneeEntityID` / `Issue.AssigneeRecordID` can reference `MJ_BizApps_Common: People`, `MJ: Users`, `MJ: Roles`, or `MJ: AI Agents`. Human users (`People` via `LinkedUserID` or `Email`, `Users` directly, and `Roles` via `MJ: User Roles`) receive Unified Inbox notifications; AI Agents do not receive human inbox rows.
   - External reporters who do not correspond to an `MJ: Users` account (`ReporterEmail` only) are skipped by Unified Inbox delivery; external customer communication remains the responsibility of `CommunicationEngine` / outbound email hooks.
5. **No Direct Writes to `MJ: User Notifications`:**
   - Production code never calls `GetEntityObject('MJ: User Notifications')` or `NewEntity('MJ: User Notifications')`. All creation flows exclusively through `NotificationEngine.Instance.SendNotification(...)`.

---

## Source Map

| Component | Path |
|---|---|
| Notification type metadata | [`metadata/notification-types/.issues-notification-types.json`](../metadata/notification-types/.issues-notification-types.json) |
| Metadata sync config | [`metadata/notification-types/.mj-sync.json`](../metadata/notification-types/.mj-sync.json) |
| Metadata push order | [`metadata/.mj-sync.json`](../metadata/.mj-sync.json) |
| Typed `NotificationEngine` wrapper, recipient resolution & `ActionCompletedAt` helper | [`packages/CoreEntitiesServer/src/IssueNotificationHelper.ts`](../packages/CoreEntitiesServer/src/IssueNotificationHelper.ts) |
| Assignment & Status Changed triggers + `ActionCompletedAt` hooks | [`packages/CoreEntitiesServer/src/IssueEntityServer.ts`](../packages/CoreEntitiesServer/src/IssueEntityServer.ts) |
| Comment & `@mention` trigger | [`packages/CoreEntitiesServer/src/IssueCommentEntityServer.ts`](../packages/CoreEntitiesServer/src/IssueCommentEntityServer.ts) |
| Server-side SLA threshold evaluator & idempotent alert sweep (`IssueSlaNotifier`) | [`packages/CoreEntitiesServer/src/IssueSlaNotifier.ts`](../packages/CoreEntitiesServer/src/IssueSlaNotifier.ts) |
| Server bootstrap exports | [`packages/Server/src/index.ts`](../packages/Server/src/index.ts) |
| Issue-to-Task bridge (`bizapps-tasks` boundary) | [`packages/Core/src/services/IssueWorkService.ts`](../packages/Core/src/services/IssueWorkService.ts) |
| Pure SLA evaluator (`EvaluateIssueSlaStatus`) | [`packages/Core/src/services/IssueService.ts`](../packages/Core/src/services/IssueService.ts) |
| SLA Health widget (UI threshold parity) | [`packages/Angular/src/lib/widgets/issues-sla-health-widget.component.ts`](../packages/Angular/src/lib/widgets/issues-sla-health-widget.component.ts) |
