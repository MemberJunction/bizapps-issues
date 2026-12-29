import { LogError } from '@memberjunction/core';

/**
 * The part of a BaseEntity that a save needs. Structural, so callers pass their generated entity
 * class directly and tests can pass a plain object.
 */
export interface SavableRecord {
    Save(): Promise<boolean>;
    LatestResult?: { CompleteMessage?: string } | null;
}

export type SaveOutcome = { Success: true } | { Success: false; ErrorMessage: string };

/**
 * Saves a record and turns every failure into a message the UI can show.
 *
 * `BaseEntity.Save()` fails in two ways: it returns `false` (validation, permissions, SQL errors —
 * details in `LatestResult.CompleteMessage`), or it throws (network or GraphQL errors, such as a
 * query for a field the server schema does not have). Issue #130 showed both being swallowed: the
 * Report Issue modal stayed open with no message. Every failure here is logged with `context` and
 * returned, never dropped.
 *
 * @param record the entity to save
 * @param context who is saving, for the log line (e.g. `IssueEditPanel.SaveIssue`)
 * @param fallbackMessage shown when a failed save carries no message of its own
 */
export async function SaveWithFeedback(record: SavableRecord, context: string, fallbackMessage: string): Promise<SaveOutcome> {
    let errorMessage: string;
    try {
        if (await record.Save()) {
            return { Success: true };
        }
        errorMessage = record.LatestResult?.CompleteMessage?.trim() || fallbackMessage;
    } catch (e) {
        errorMessage = (e instanceof Error ? e.message : String(e)).trim() || fallbackMessage;
    }
    LogError(`${context}: ${errorMessage}`);
    return { Success: false, ErrorMessage: errorMessage };
}
