import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Rol } from '../core/models';
import { AuthService } from '../core/services/auth.service';
import { NotificacionBell } from './notificacion-bell';

interface NavItem {
  label: string;
  path: string;
  roles?: Rol[];
}

const NAV: NavItem[] = [
  { label: 'Tablero', path: '/dashboard', roles: ['TECNICO', 'ADMIN'] },
  { label: 'Incidencias', path: '/incidencias' },
  { label: 'Categorías', path: '/categorias', roles: ['ADMIN'] },
  { label: 'Usuarios', path: '/usuarios', roles: ['ADMIN'] },
];

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificacionBell],
  template: `
    <div class="min-h-screen bg-slate-50 lg:flex">
      <!-- Barra superior móvil -->
      <header class="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <span class="font-semibold text-brand-700">Sistema de Incidencias</span>
        <button type="button" class="btn btn-secondary" aria-label="Abrir menú" (click)="menuOpen.set(!menuOpen())">☰</button>
      </header>

      <aside
        class="w-full shrink-0 border-r border-slate-200 bg-white lg:block lg:w-64"
        [class.hidden]="!menuOpen()"
      >
        <div class="hidden px-6 py-5 text-lg font-semibold text-brand-700 lg:block">Sistema de Incidencias</div>
        <nav class="flex flex-col gap-1 px-3 py-2" aria-label="Principal">
          @for (item of items(); track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="bg-brand-50 text-brand-700"
              class="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              (click)="menuOpen.set(false)"
              >{{ item.label }}</a
            >
          }
        </nav>
        <div class="mt-4 border-t border-slate-200 px-6 py-4 text-sm">
          <p class="font-medium text-slate-800">{{ auth.user()?.nombre }}</p>
          <p class="text-slate-500">{{ auth.user()?.rol }}</p>
          <button type="button" class="btn bg-gray-200 hover:bg-red-600 hover:text-white mt-3 w-full" (click)="auth.logout()">Cerrar sesión</button>
        </div>
      </aside>

      <main class="min-w-0 flex-1 p-4 sm:p-8">
        <div class="mb-4 flex justify-end">
          <app-notificacion-bell />
        </div>
        <router-outlet />
      </main>
    </div>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly menuOpen = signal(false);
  protected readonly items = computed(() =>
    NAV.filter((i) => !i.roles || this.auth.hasRole(...i.roles)),
  );
}
