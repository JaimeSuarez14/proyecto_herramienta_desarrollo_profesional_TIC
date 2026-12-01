import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Iniciar sesión',
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'registro',
    canActivate: [guestGuard],
    title: 'Crear cuenta',
    loadComponent: () => import('./features/auth/register').then((m) => m.Register),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'incidencias' },
      {
        path: 'dashboard',
        title: 'Tablero de control',
        canActivate: [roleGuard('TECNICO', 'ADMIN')],
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'incidencias',
        title: 'Incidencias',
        loadComponent: () =>
          import('./features/incidencias/incidencia-list').then((m) => m.IncidenciaList),
      },
      {
        path: 'incidencias/nueva',
        title: 'Nueva incidencia',
        canActivate: [roleGuard('EMPLEADO', 'ADMIN')],
        loadComponent: () =>
          import('./features/incidencias/incidencia-form').then((m) => m.IncidenciaForm),
      },
      {
        path: 'incidencias/:id',
        title: 'Detalle de incidencia',
        loadComponent: () =>
          import('./features/incidencias/incidencia-detail').then((m) => m.IncidenciaDetail),
      },
      {
        path: 'categorias',
        title: 'Categorías',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/categorias/categoria-list').then((m) => m.CategoriaList),
      },
      {
        path: 'usuarios',
        title: 'Usuarios',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./features/usuarios/usuario-list').then((m) => m.UsuarioList),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
