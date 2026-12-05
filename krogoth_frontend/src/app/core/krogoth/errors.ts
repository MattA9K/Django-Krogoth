import { HttpErrorResponse } from '@angular/common/http';

/**
 * Turns an error (usually an HttpErrorResponse from Django REST Framework)
 * into a short message that can be shown to the user.
 */
export const describeError = (error: unknown): string => {
  if (error instanceof HttpErrorResponse) {
    const body: unknown = error.error;

    if (body && typeof body === 'object') {
      const messages: string[] = [];
      for (const [field, value] of Object.entries(body)) {
        const text = Array.isArray(value)
          ? value.join(' ')
          : typeof value === 'string'
            ? value
            : '';
        if (!text) {
          continue;
        }
        const isGeneral = ['detail', 'non_field_errors', 'result', 'error'].includes(field);
        messages.push(isGeneral ? text : `${field}: ${text}`);
      }
      if (messages.length) {
        return messages.join(' ');
      }
    }

    if (typeof body === 'string' && body.length < 300 && !body.includes('<')) {
      return body;
    }
    if (error.status === 0) {
      return 'The server could not be reached.';
    }
    return `${error.status} ${error.statusText || 'error'}`.trim();
  }

  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
};
