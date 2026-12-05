import { ErrorHandler, inject, Injectable, signal } from '@angular/core';

export type KAppErrorReport = {
  error: unknown;
  message: string;
  time: number;
};

/**
 * Collects uncaught errors thrown by KApp code (event handlers, templates,
 * promises), so the KApp host can show them on the page instead of only in the
 * browser console.
 */
@Injectable({ providedIn: 'root' })
export class KAppErrors {
  readonly last = signal<KAppErrorReport | null>(null);

  report(error: unknown): void {
    this.last.set({ error, message: errorMessage(error), time: Date.now() });
  }
}

const errorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return String(error);
};

/**
 * KApp code is either a controller module loaded from a blob: URL, or a
 * template compiled by the JIT compiler (whose functions have "ng:///" source
 * URLs). The rest of the app is compiled ahead of time, so a stack frame from
 * either of those places means the error came from a KApp.
 */
const isKAppError = (error: unknown): boolean => {
  const stack =
    error instanceof Error
      ? (error.stack ?? '')
      : typeof error === 'object' && error && 'stack' in error
        ? String((error as { stack: unknown }).stack)
        : '';
  return /blob:|ng:\/\/\/|kapp:\/\/\//.test(stack);
};

/** Angular's ErrorHandler, plus reporting of KApp errors to KAppErrors. */
@Injectable()
export class KrogothErrorHandler extends ErrorHandler {
  private kappErrors = inject(KAppErrors);

  override handleError(error: unknown): void {
    super.handleError(error);
    // Errors from inside promises are wrapped by zone.js.
    const original =
      typeof error === 'object' && error && 'rejection' in error
        ? (error as { rejection: unknown }).rejection
        : error;
    if (isKAppError(original)) {
      this.kappErrors.report(original);
    }
  }
}
