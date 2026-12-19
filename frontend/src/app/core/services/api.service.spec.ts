import { describe, expect, it } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { errorMessage, validationIssues } from './api.service';

describe('API error helpers', () => {
  it('explains how to start the backend when it cannot be reached', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 0 }))).toContain('Cannot reach the backend');
  });

  it('uses the server message when there is one', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 409, error: { detail: 'Cannot approve' } }))).toBe('Cannot approve');
  });

  it('extracts row-level CSV problems', () => {
    const err = new HttpErrorResponse({ status: 422, error: { detail: { message: 'x', issues: [{ row: 2, column: 'price', message: 'bad' }] } } });
    expect(validationIssues(err)).toEqual([{ row: 2, column: 'price', message: 'bad' }]);
    expect(errorMessage(err)).toBe('x');
  });
});
