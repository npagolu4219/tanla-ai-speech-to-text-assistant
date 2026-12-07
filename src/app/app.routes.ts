import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'dashboard', title: 'Dashboard · Call Assistant', loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard) },
  { path: 'calls', title: 'Calls · Call Assistant', loadComponent: () => import('./pages/calls/calls').then((m) => m.Calls) },
  { path: 'calls/:id', title: 'Call details · Call Assistant', loadComponent: () => import('./pages/call-detail/call-detail').then((m) => m.CallDetail) },
  { path: 'live', title: 'Live call · Call Assistant', loadComponent: () => import('./pages/live-call/live-call').then((m) => m.LiveCall) },
  { path: 'search', title: 'Smart search · Call Assistant', loadComponent: () => import('./pages/search/search').then((m) => m.Search) },
  { path: 'assistant', title: 'AI assistant · Call Assistant', loadComponent: () => import('./pages/assistant/assistant').then((m) => m.Assistant) },
  { path: 'actions', title: 'Action items · Call Assistant', loadComponent: () => import('./pages/actions/actions').then((m) => m.Actions) },
  { path: 'settings', title: 'Settings · Call Assistant', loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings) },
  { path: '**', redirectTo: 'dashboard' },
];
