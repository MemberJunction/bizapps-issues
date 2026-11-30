import { existsSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT_PKG = resolve(CURRENT_DIR, '../../package.json');
const JOINED_ROOT_PKG = resolve(CURRENT_DIR, '../../../package.json');
const WORKTREE_JOINED_ROOT_PKG = resolve(CURRENT_DIR, '../../../../package.json');
const MAIN_REPO_ANGULAR_PKG = resolve(CURRENT_DIR, '../../../../bizapps-issues/packages/Angular/package.json');
const requireFromPkg = createRequire(import.meta.url);

const BASE_RESOLVERS = [
    requireFromPkg,
    ...(existsSync(REPO_ROOT_PKG) ? [createRequire(REPO_ROOT_PKG)] : []),
    ...(existsSync(JOINED_ROOT_PKG) ? [createRequire(JOINED_ROOT_PKG)] : []),
    ...(existsSync(WORKTREE_JOINED_ROOT_PKG) ? [createRequire(WORKTREE_JOINED_ROOT_PKG)] : []),
    ...(existsSync(MAIN_REPO_ANGULAR_PKG) ? [createRequire(MAIN_REPO_ANGULAR_PKG)] : []),
];

const ANCHOR_PACKAGES = [
    '@angular/core',
    '@angular/common',
    '@angular/forms',
    '@angular/platform-browser',
    '@memberjunction/ng-shared',
    '@memberjunction/ng-dashboard-viewer',
    '@memberjunction/ui-primitives-core',
] as const;

function buildResolvers(): NodeRequire[] {
    const all: NodeRequire[] = [...BASE_RESOLVERS];
    for (const anchor of ANCHOR_PACKAGES) {
        for (const base of BASE_RESOLVERS) {
            try {
                const entry = realpathSync(base.resolve(anchor));
                all.push(createRequire(entry));
                break;
            } catch {
                // Anchor not resolvable from this base resolver.
            }
        }
    }
    return all;
}

const RESOLVERS = buildResolvers();

const SINGLETON_PACKAGES = [
    '@angular/core',
    '@angular/core/testing',
    '@angular/core/primitives/signals',
    '@angular/core/primitives/di',
    '@angular/core/rxjs-interop',
    '@angular/common',
    '@angular/common/testing',
    '@angular/common/http',
    '@angular/compiler',
    '@angular/forms',
    '@angular/platform-browser',
    '@angular/platform-browser/testing',
    '@memberjunction/core',
    '@memberjunction/core-entities',
    '@memberjunction/global',
    '@memberjunction/interactive-component-types',
    '@memberjunction/ng-base-types',
    '@memberjunction/ng-dashboard-viewer',
    '@memberjunction/ng-shared',
    '@memberjunction/ng-shared-generic',
    '@memberjunction/ng-ui-components',
    '@memberjunction/ui-primitives-core',
    '@memberjunction/ui-primitives-core/core',
    '@memberjunction/ui-primitives-core/angular',
    'rxjs',
] as const;

function tryResolveCanonical(pkg: string): string | null {
    for (const resolver of RESOLVERS) {
        try {
            return realpathSync(resolver.resolve(pkg));
        } catch {
            // Try fallback resolver if package is hoisted to workspace root.
        }
    }
    return null;
}

function buildExactAliases(packages: readonly string[]): Array<{ find: RegExp; replacement: string }> {
    const aliases: Array<{ find: RegExp; replacement: string }> = [];
    for (const pkg of packages) {
        const resolved = tryResolveCanonical(pkg);
        if (resolved) {
            aliases.push({
                find: new RegExp(`^${pkg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`),
                replacement: resolved,
            });
        }
    }
    return aliases;
}

const LOCAL_ENTITIES_DIST = resolve(CURRENT_DIR, '../Entities/dist/index.js');
const DOM_SETUP_FILE = resolve(CURRENT_DIR, 'vitest.dom.setup.ts');

export default defineConfig({
    resolve: {
        alias: [
            ...buildExactAliases(SINGLETON_PACKAGES),
            ...(existsSync(LOCAL_ENTITIES_DIST)
                ? [{ find: /^@mj-biz-apps\/issues-entities$/, replacement: LOCAL_ENTITIES_DIST }]
                : []),
        ],
        dedupe: [
            '@angular/core',
            '@angular/common',
            '@angular/compiler',
            '@angular/forms',
            '@angular/platform-browser',
            '@memberjunction/core',
            '@memberjunction/global',
            '@memberjunction/ng-dashboard-viewer',
            '@memberjunction/ui-primitives-core',
            'rxjs',
        ],
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: [DOM_SETUP_FILE],
        include: ['src/**/*.spec.ts'],
        exclude: ['**/node_modules/**', '**/dist/**'],
        testTimeout: 30000,
        hookTimeout: 30000,
        restoreMocks: true,
        server: {
            deps: {
                inline: [
                    /@angular\/cdk/,
                    /@memberjunction\/ng-/,
                    /@memberjunction\/ui-primitives-core/,
                    /\/MJ\/packages\/Angular\//,
                    /\/MJ\/packages\/UI\//,
                ],
            },
        },
    },
});
