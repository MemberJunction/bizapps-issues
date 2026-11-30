import { existsSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const requireFromPkg = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const repoRootPkg = resolve(here, '../../package.json');
const parentRootPkg = resolve(here, '../../../package.json');
const joinedRootPkg = resolve(here, '../../../../package.json');
const resolvers = [
    requireFromPkg,
    ...(existsSync(repoRootPkg) ? [createRequire(repoRootPkg)] : []),
    ...(existsSync(parentRootPkg) ? [createRequire(parentRootPkg)] : []),
    ...(existsSync(joinedRootPkg) ? [createRequire(joinedRootPkg)] : []),
];

const SINGLETON_PACKAGES = [
    '@angular/core',
    '@angular/core/primitives/signals',
    '@angular/core/primitives/di',
    '@angular/core/rxjs-interop',
    '@angular/common',
    '@angular/common/http',
    '@angular/compiler',
    '@angular/forms',
    '@angular/platform-browser',
    '@memberjunction/core',
    '@memberjunction/global',
] as const;

function tryResolveCanonical(pkg: string): string | null {
    for (const resolver of resolvers) {
        try {
            return realpathSync(resolver.resolve(pkg));
        } catch {
            // Try next resolver if not reachable from this manifest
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

export default defineConfig({
    resolve: {
        alias: buildExactAliases(SINGLETON_PACKAGES),
        dedupe: [
            '@angular/core',
            '@angular/common',
            '@angular/compiler',
            '@angular/forms',
            '@angular/platform-browser',
            '@memberjunction/core',
            '@memberjunction/global',
        ],
    },
    test: {
        environment: 'jsdom',
        include: ['src/lib/pages/**/*.spec.ts', 'src/lib/sections/**/*.spec.ts'],
        passWithNoTests: false,
        server: {
            deps: {
                inline: [
                    /@memberjunction\/ng-/,
                    /@memberjunction\/ui-primitives-core/,
                    /@angular\//,
                ],
            },
        },
        coverage: {
            provider: 'v8',
            include: ['src/lib/pages/**/*.ts', 'src/lib/sections/**/*.ts'],
            exclude: ['src/**/*.spec.ts'],
        },
    },
});
