import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AppConfig, DailyHistory, Trade, UploadResult, ValidationIssue } from '../models/trade.model';
import {
  AuditEvent, Finding, InvestigationDetail, InvestigationSummary, Report, Resolution, TradeDetail,
} from '../models/investigation.model';

/** Typed wrapper around every backend endpoint. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  // Trades
  trades(): Observable<Trade[]> { return this.http.get<Trade[]>(`${this.base}/trades`); }
  trade(id: string): Observable<TradeDetail> { return this.http.get<TradeDetail>(`${this.base}/trades/${encodeURIComponent(id)}`); }
  upload(file: File): Observable<UploadResult> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<UploadResult>(`${this.base}/trades/upload`, form);
  }
  resetDemo(): Observable<UploadResult> { return this.http.post<UploadResult>(`${this.base}/trades/reset-demo`, {}); }

  // Dashboard / config
  history(): Observable<DailyHistory[]> { return this.http.get<DailyHistory[]>(`${this.base}/dashboard/history`); }
  config(): Observable<AppConfig> { return this.http.get<AppConfig>(`${this.base}/config`); }

  // Investigations
  runInvestigation(): Observable<InvestigationDetail> { return this.http.post<InvestigationDetail>(`${this.base}/investigations`, {}); }
  latestInvestigation(): Observable<InvestigationDetail | null> { return this.http.get<InvestigationDetail | null>(`${this.base}/investigations/latest`); }
  investigations(): Observable<InvestigationSummary[]> { return this.http.get<InvestigationSummary[]>(`${this.base}/investigations`); }
  findings(invId: number): Observable<Finding[]> { return this.http.get<Finding[]>(`${this.base}/investigations/${invId}/findings`); }

  // Resolutions
  resolutions(status?: string): Observable<Resolution[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<Resolution[]>(`${this.base}/resolutions`, { params });
  }
  decide(id: number, action: 'approve' | 'reject' | 'resolve', reviewer: string, comment?: string): Observable<Resolution> {
    return this.http.post<Resolution>(`${this.base}/resolutions/${id}/decision`, { action, reviewer, comment: comment || null });
  }

  // Audit and reports
  audit(limit = 200): Observable<AuditEvent[]> { return this.http.get<AuditEvent[]>(`${this.base}/audit`, { params: { limit } }); }
  latestReport(): Observable<Report> { return this.http.get<Report>(`${this.base}/reports/latest`); }
}

/** Turn any HTTP error into a sentence a user can act on. */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Cannot reach the backend. Start it with: cd backend, then .venv\\Scripts\\python -m uvicorn app.main:app --port 8000';
    const d = err.error?.detail;
    if (typeof d === 'string') return d;
    if (d?.message) return d.message;
    return `The server returned an error (${err.status}).`;
  }
  return 'Something went wrong. Try again.';
}

export function validationIssues(err: unknown): ValidationIssue[] {
  return err instanceof HttpErrorResponse && Array.isArray(err.error?.detail?.issues) ? err.error.detail.issues : [];
}
