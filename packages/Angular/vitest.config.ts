import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT_PKG = resolve(CURRENT_DIR, '../../package.json');
const JOINED_ROOT_PKG = resolve(CURRENT_DIR, '../../../package.json');
const WORKTREE_JOINED_ROOT_PKG = resolve(CURRENT_DIR, '../../../../../package.json');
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
    '@angular/platform-browser/animations',
    '@angular/router',
    '@memberjunction/core',
    '@memberjunction/core-entities',
    '@memberjunction/global',
    '@memberjunction/ng-base-types',
    '@memberjunction/ng-dashboard-viewer',
    '@memberjunction/ng-shared',
    '@memberjunction/ui-primitives-core',
    '@memberjunction/ui-primitives-core/angular',
] as const;

function tryResolveCanonical(pkg: string): string | null {
    for (const resolver of RESOLVERS) {
        try {
            return realpathSync(resolver.resolve(pkg));
        } catch {
            // Package may only be resolvable from the joined workspace root.
        }
    }
    return null;
}

function buildExactAliases(
    packages: readonly string[],
): Array<{ find: RegExp; replacement: string }> {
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

/**
 * Inlines Angular `templateUrl` and `styleUrls`/`styleUrl` references during Vitest
 * JIT execution so components using external HTML/CSS files compile cleanly in jsdom.
 */
function inlineAngularComponentResources(): Plugin {
    return {
        name: 'inline-angular-component-resources',
        enforce: 'pre',
        transform(code: string, id: string): { code: string; map: null } | null {
            if (!id.endsWith('.ts') || id.includes('node_modules')) {
                return null;
            }
            if (
                !code.includes('templateUrl') &&
                !code.includes('styleUrls') &&
                !code.includes('styleUrl')
            ) {
                return null;
            }
            const dir = dirname(id);
            let transformed = code.replace(
                /templateUrl\s*:\s*(['"`])([^'"`]+)\1/g,
                (_match, _quote: string, relPath: string) => {
                    const html = readFileSync(resolve(dir, relPath), 'utf8');
                    return `template: ${JSON.stringify(html)}`;
                },
            );
            transformed = transformed.replace(
                /styleUrls\s*:\s*\[([^\]]*)\]/g,
                (_match, inner: string) => {
                    const styles: string[] = [];
                    const pathRegex = /(['"`])([^'"`]+)\1/g;
                    let match: RegExpExecArray | null;
                    while ((match = pathRegex.exec(inner)) !== null) {
                        styles.push(readFileSync(resolve(dir, match[2]), 'utf8'));
                    }
                    return `styles: ${JSON.stringify(styles)}`;
                },
            );
            transformed = transformed.replace(
                /styleUrl\s*:\s*(['"`])([^'"`]+)\1/g,
                (_match, _quote: string, relPath: string) => {
                    const css = readFileSync(resolve(dir, relPath), 'utf8');
                    return `styles: [${JSON.stringify(css)}]`;
                },
            );
            return transformed === code ? null : { code: transformed, map: null };
        },
    };
}

export default defineConfig({
    plugins: [inlineAngularComponentResources()],
    resolve: {
        alias: [
            ...buildExactAliases(SINGLETON_PACKAGES),
            {
                find: /^@mj-biz-apps\/issues-entities$/,
                replacement: resolve(CURRENT_DIR, '../Entities/src/index.ts'),
            },
        ],
        dedupe: [
            '@angular/core',
            '@angular/common',
            '@angular/compiler',
            '@angular/forms',
            '@angular/platform-browser',
            '@angular/router',
            '@memberjunction/core',
            '@memberjunction/global',
        ],
    },
    test: {
        environment: 'jsdom',
        include: ['src/**/*.spec.ts'],
        pool: 'forks',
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
