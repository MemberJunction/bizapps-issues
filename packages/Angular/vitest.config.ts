import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));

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
            if (!code.includes('templateUrl') && !code.includes('styleUrls') && !code.includes('styleUrl')) {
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
                    let m: RegExpExecArray | null;
                    while ((m = pathRegex.exec(inner)) !== null) {
                        styles.push(readFileSync(resolve(dir, m[2]), 'utf8'));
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
        alias: {
            '@mj-biz-apps/issues-entities': resolve(CURRENT_DIR, '../Entities/src/index.ts'),
        },
    },
    test: {
        environment: 'jsdom',
        include: ['src/**/*.spec.ts'],
        pool: 'forks',
    },
});
