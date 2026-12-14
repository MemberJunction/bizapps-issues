import { UUIDsEqual } from '@memberjunction/global';

/**
 * Returns the Issue Type the Report Issue modal should hold: the current choice if it is still one
 * of `types`, otherwise the first type, otherwise empty.
 *
 * Called every time the type list changes, not only on init: the dashboard opens the modal before
 * its Issue Types finish loading, and a default chosen once in `ngOnInit` left the select blank and
 * the save refused with "Issue Type ID cannot be null".
 */
export function ResolveIssueTypeID(currentID: string, types: ReadonlyArray<{ ID: string }>): string {
    if (currentID && types.some((t) => UUIDsEqual(t.ID, currentID))) {
        return currentID;
    }
    return types[0]?.ID ?? '';
}
