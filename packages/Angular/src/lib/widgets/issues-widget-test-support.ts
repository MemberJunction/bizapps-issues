import { vi } from 'vitest';
import {
    EntityInfo,
    EntityUserPermissionInfo,
    UserInfo,
    type IMetadataProvider,
    type RunViewResult,
} from '@memberjunction/core';
import { GraphQLDataProvider } from '@memberjunction/graphql-dataprovider';
import type {
    JsonObject,
    WidgetHostProps,
    WidgetSurface,
} from '@memberjunction/interactive-component-types';
import { NavigationService } from '@memberjunction/ng-shared';
import { ISSUES_ENTITY_NAME, PEOPLE_ENTITY_NAME } from './issues-widget-shared';

export interface TestProviderOptions {
    userId?: string;
    userEmail?: string;
    userName?: string;
    canReadIssues?: boolean;
    includePeopleEntity?: boolean;
    canReadPeople?: boolean;
}

export function CreateWidgetTestUser(options: {
    id?: string;
    email?: string;
    name?: string;
} = {}): UserInfo {
    return new UserInfo(undefined, {
        ID: options.id ?? '11111111-1111-4111-8111-111111111111',
        Email: options.email ?? 'bianca.fonseca@morecheese.org',
        Name: options.name ?? 'Bianca Fonseca',
    });
}

function buildEntityPermission(
    entity: EntityInfo,
    user: UserInfo,
    canRead: boolean,
): EntityUserPermissionInfo {
    const perms = new EntityUserPermissionInfo();
    perms.ID = `${entity.ID}-perm`;
    perms.Entity = entity;
    perms.User = user;
    perms.CanRead = canRead;
    perms.CanCreate = false;
    perms.CanUpdate = false;
    perms.CanDelete = false;
    return perms;
}

export function CreateWidgetTestProvider(options: TestProviderOptions = {}): IMetadataProvider {
    const provider = new GraphQLDataProvider(true);
    const user = CreateWidgetTestUser({
        id: options.userId,
        email: options.userEmail,
        name: options.userName,
    });

    const issuesEntity = new EntityInfo({
        ID: 'E0000001-0000-4000-8000-000000000001',
        Name: ISSUES_ENTITY_NAME,
    });
    const issuesPerms = buildEntityPermission(issuesEntity, user, options.canReadIssues ?? true);
    vi.spyOn(issuesEntity, 'GetUserPermisions').mockReturnValue(issuesPerms);

    const catalog: EntityInfo[] = [issuesEntity];

    if (options.includePeopleEntity) {
        const peopleEntity = new EntityInfo({
            ID: 'E0000002-0000-4000-8000-000000000002',
            Name: PEOPLE_ENTITY_NAME,
        });
        const peoplePerms = buildEntityPermission(peopleEntity, user, options.canReadPeople ?? true);
        vi.spyOn(peopleEntity, 'GetUserPermisions').mockReturnValue(peoplePerms);
        catalog.push(peopleEntity);
    }

    vi.spyOn(provider, 'CurrentUser', 'get').mockReturnValue(user);
    vi.spyOn(provider, 'Entities', 'get').mockReturnValue(catalog);
    vi.spyOn(provider, 'EntityByName').mockImplementation((name: string) =>
        catalog.find((entity) => entity.Name === name),
    );

    return provider;
}

export function CreateSimpleRunViewResult<T>(rows: T[]): RunViewResult<T> {
    return {
        Success: true,
        Results: rows,
        RowCount: rows.length,
        TotalRowCount: rows.length,
        ExecutionTime: 1,
        ErrorMessage: '',
    };
}

export function CreateErrorRunViewResult<T>(errorMessage: string): RunViewResult<T> {
    return {
        Success: false,
        Results: [],
        RowCount: 0,
        TotalRowCount: 0,
        ExecutionTime: 1,
        ErrorMessage: errorMessage,
    };
}

export function CreateTestWidgetHostProps(options: {
    surface?: WidgetSurface;
    placementId?: string;
    sizeClass?: WidgetHostProps['sizeClass'];
    userId?: string;
    isCompact?: boolean;
    userSettings?: JsonObject;
    onOpenRecord?: WidgetHostProps['onOpenRecord'];
    onSaveUserSettings?: WidgetHostProps['onSaveUserSettings'];
} = {}): WidgetHostProps {
    return {
        componentRole: 'widget',
        surface: options.surface ?? 'dashboard',
        placementId: options.placementId ?? 'placement-test-1',
        sizeClass: options.sizeClass ?? 'md',
        hostContext: {
            applicationName: 'MJExplorer',
            userId: options.userId ?? '11111111-1111-4111-8111-111111111111',
            isCompact: options.isCompact ?? false,
        },
        userSettings: options.userSettings ?? {},
        onOpenRecord: options.onOpenRecord ?? vi.fn(async () => undefined),
        onInvokeAction: vi.fn(async () => ({ success: true })),
        onNotify: vi.fn(),
        onSaveUserSettings: options.onSaveUserSettings ?? vi.fn(async () => undefined),
    };
}

export function CreateNavigationServiceSpy(): Pick<
    NavigationService,
    'OpenEntityRecord' | 'OpenNavItemByName'
> {
    return {
        OpenEntityRecord: vi.fn(() => 'tab-issue-1'),
        OpenNavItemByName: vi.fn(async () => 'tab-nav-1'),
    };
}
