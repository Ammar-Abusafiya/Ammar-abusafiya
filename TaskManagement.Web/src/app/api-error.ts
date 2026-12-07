import { HttpErrorResponse } from '@angular/common/http';

export function apiError(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (error.status === 0) {
    return 'The server could not be reached. Please try again.';
  }
  const details = error.error as { title?: unknown; errors?: Record<string, string[]> } | null;
  const validation = Object.values(details?.errors ?? {}).flat().find(message => typeof message === 'string');
  if (validation) {
    return validation;
  }
  return error.status < 500 && typeof details?.title === 'string' ? details.title : fallback;
}
