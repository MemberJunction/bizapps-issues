import '@angular/compiler';
import { provideZonelessChangeDetection } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { beforeEach } from 'vitest';

getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), {
  errorOnUnknownElements: true,
  errorOnUnknownProperties: true,
});

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
});

class StubMediaQueryList extends EventTarget implements MediaQueryList {
  public readonly matches = false;
  public readonly media: string;
  public onchange: ((this: MediaQueryList, ev: MediaQueryListEvent) => void) | null = null;

  public constructor(query: string) {
    super();
    this.media = query;
  }

  public addListener(): void {}
  public removeListener(): void {}
}

class StubResizeObserver implements ResizeObserver {
  public observe(_target: Element, _options?: ResizeObserverOptions): void {}
  public unobserve(_target: Element): void {}
  public disconnect(): void {}
}

class StubIntersectionObserver implements IntersectionObserver {
  public readonly root: Element | Document | null = null;
  public readonly rootMargin = '';
  public readonly thresholds: ReadonlyArray<number> = [];

  public observe(_target: Element): void {}
  public unobserve(_target: Element): void {}
  public disconnect(): void {}
  public takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

if (typeof window !== 'undefined') {
  if (!window.matchMedia) {
    window.matchMedia = (query: string): MediaQueryList => new StubMediaQueryList(query);
  }
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = StubResizeObserver;
  }
  if (!globalThis.IntersectionObserver) {
    globalThis.IntersectionObserver = StubIntersectionObserver;
  }
}
