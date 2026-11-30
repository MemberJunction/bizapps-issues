import '@angular/compiler';
import {
    ErrorHandler,
    provideZonelessChangeDetection,
    ɵresolveComponentResources as resolveComponentResources,
} from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, beforeEach } from 'vitest';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const RESOURCE_SEARCH_DIRS = [
    resolve(CURRENT_DIR, 'src/lib/widgets'),
    resolve(CURRENT_DIR, 'src/lib/components'),
    resolve(CURRENT_DIR, 'src/lib/pages'),
    resolve(CURRENT_DIR, 'src/lib/sections'),
    resolve(CURRENT_DIR, 'src/lib'),
];

function loadComponentResource(url: string): Promise<string> {
    const cleanUrl = url.replace(/^\.\//, '');
    for (const dir of RESOURCE_SEARCH_DIRS) {
        const candidate = resolve(dir, cleanUrl);
        if (existsSync(candidate)) {
            return Promise.resolve(readFileSync(candidate, 'utf8'));
        }
    }
    return Promise.resolve('');
}

getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), {
    errorOnUnknownElements: true,
    errorOnUnknownProperties: true,
});

class StrictTestErrorHandler implements ErrorHandler {
    public handleError(error: Error | string | object): void {
        throw error;
    }
}

beforeAll(async () => {
    await resolveComponentResources(loadComponentResource);
});

beforeEach(() => {
    TestBed.configureTestingModule({
        providers: [
            provideZonelessChangeDetection(),
            { provide: ErrorHandler, useClass: StrictTestErrorHandler },
        ],
    });
});
