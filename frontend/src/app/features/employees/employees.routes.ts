import type { Routes } from '@angular/router';

export const EMPLOYEES_ROUTES: Routes = [
  {
    path: '',
    title: 'Funcionários · AutoParts',
    loadComponent: () => import('./employee-list-page/employee-list-page').then((m) => m.EmployeeListPage),
  },
  {
    path: 'new',
    title: 'Novo funcionário · AutoParts',
    loadComponent: () => import('./employee-form-page/employee-form-page').then((m) => m.EmployeeFormPage),
  },
  {
    path: ':id/edit',
    title: 'Editar funcionário · AutoParts',
    loadComponent: () => import('./employee-form-page/employee-form-page').then((m) => m.EmployeeFormPage),
  },
];
