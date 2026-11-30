import '@angular/compiler';
import { ErrorHandler, provideZonelessChangeDetection } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { afterEach, beforeEach, expect } from 'vitest';

getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), {
  errorOnUnknownElements: true,
  errorOnUnknownProperties: true,
});

let errors: string[] = [];

function describeError(channel: string, detail: unknown): string {
  return `[${channel}] ${detail instanceof Error ? (detail.stack ?? detail.message) : String(detail)}`;
}

const originalConsoleError = console.error.bind(console);
console.error = (...args: unknown[]): void => {
  errors.push(
    describeError(
      'console.error',
      args.map((arg) => (arg instanceof Error ? (arg.stack ?? arg.message) : String(arg))).join(' '),
    ),
  );
  originalConsoleError(...args);
};

process.on('unhandledRejection', (reason: unknown) => {
  errors.push(describeError('unhandledRejection', reason));
});

class GuardErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    errors.push(describeError('ErrorHandler', error));
  }
}

beforeEach(() => {
  errors = [];
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      { provide: ErrorHandler, useClass: GuardErrorHandler },
    ],
  });
});

afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  const seen = errors;
  errors = [];
  expect(seen, `error(s) surfaced during the test:\n${seen.join('\n')}`).toHaveLength(0);
});
