---
"@mj-biz-apps/issues-core-entities-server": minor
"@mj-biz-apps/issues-server": minor
---

Add MemberJunction Unified Inbox notification support for BizApps Issues:
- Seed 4 `MJ: User Notification Types` metadata records (`Issues: Issue Assigned`, `Issues: SLA Breaching / Breached`, `Issues: Comment & Mention`, `Issues: Status Changed`) in `metadata/notification-types/` and register `"notification-types"` in `metadata/.mj-sync.json` `directoryOrder`.
- Wire server-side `NotificationEngine` dispatch and `ActionCompletedAt` auto-completion hooks in `IssueEntityServer` (assignment with High runtime priority for Critical/High issues, reassignment completion stamping, status resolution/closure completion stamping across assignment + SLA alerts, and reopen Normal priority notifications) and `IssueCommentEntityServer` (deduplicated comment & `@mention` notifications).
- Add idempotent server-side `IssueSlaNotifier` for `Issues: SLA Breaching / Breached` alerts to assignees and queue leads, and document all notification contracts in `docs/NOTIFICATIONS.md`.
