import { Routes } from '@angular/router';

/** Each module is lazy-loaded: its code downloads only when the page is opened. */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Executive dashboard | TradeResolve AI',
    loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'exceptions',
    title: 'Trade exceptions | TradeResolve AI',
    loadComponent: () => import('./features/exceptions/exceptions.component').then((m) => m.ExceptionsComponent),
  },
  {
    path: 'workflow',
    title: 'Agent workflow | TradeResolve AI',
    loadComponent: () => import('./features/workflow/workflow.component').then((m) => m.WorkflowComponent),
  },
  {
    path: 'investigation',
    title: 'Investigation center | TradeResolve AI',
    loadComponent: () => import('./features/investigation/investigation.component').then((m) => m.InvestigationComponent),
  },
  {
    path: 'resolution',
    title: 'Resolution queue | TradeResolve AI',
    loadComponent: () => import('./features/resolution/resolution.component').then((m) => m.ResolutionComponent),
  },
  {
    path: 'reports',
    title: 'Executive report | TradeResolve AI',
    loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];
