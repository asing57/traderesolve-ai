import { Routes } from '@angular/router';

/**
 * Each module is lazy-loaded (downloaded only when opened).
 * Modules not built yet show a "planned" page that says which phase delivers them.
 */
const planned = (title: string, phase: number, summary: string) => ({
  loadComponent: () => import('./features/coming-soon/coming-soon.component').then((m) => m.ComingSoonComponent),
  data: { title, phase, summary },
  title: `${title} | TradeResolve AI`,
});

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Executive dashboard | TradeResolve AI',
    loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  { path: 'exceptions', ...planned('Trade exceptions', 4, 'Upload a trade file, search by trade ID, filter by exception type, severity and status, and open the full record for any trade.') },
  { path: 'investigation', ...planned('Investigation center', 7, 'Five simulated specialist agents examine each exception: surveillance, root cause, settlement risk, resolution and executive reporting.') },
  { path: 'workflow', ...planned('Agent workflow', 8, 'Watch the investigation run step by step, with each agent’s input, progress, output and execution time.') },
  { path: 'resolution', ...planned('Resolution queue', 9, 'Review recommended corrective actions in risk order, approve or reject them, and keep a full audit trail. Approvals only update this prototype.') },
  { path: 'reports', ...planned('Executive reports', 10, 'Generate a stakeholder report covering exceptions, settlement risk, root causes, recommendations and resolution status, with export.') },
  { path: '**', redirectTo: 'dashboard' },
];
