import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Incidencia } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { IncidenciaService } from '../../core/services/incidencia.service';
import { Badge } from '../../shared/ui/badge';
import { Pagination } from '../../shared/ui/pagination';
import { Spinner } from '../../shared/ui/spinner';

@Component({
  selector: 'app-incidencia-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, Badge, Pagination, Spinner],
  template: `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold text-slate-900">Incidencias</h1>
        <p class="text-sm text-slate-500">Seguimiento y gestión de incidencias</p>
      </div>
      @if (canCreate) {
        <a routerLink="/incidencias/nueva" class="btn btn-primary">Nueva incidencia</a>
      }
    </div>

    <div class="card overflow-hidden">
      @if (loading()) {
        <app-spinner />
      } @else if (items().length === 0) {
        <p class="py-12 text-center text-sm text-slate-500">No hay incidencias registradas.</p>
      } @else {
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th class="px-4 py-3">Código</th>
                <th class="px-4 py-3">Título</th>
                <th class="px-4 py-3">Categoría</th>
                <th class="px-4 py-3">Prioridad</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3">Técnico</th>
                <th class="px-4 py-3">Creada</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (i of items(); track i.id) {
                <tr class="hover:bg-slate-50">
                  <td class="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">{{ i.codigo }}</td>
                  <td class="px-4 py-3">
                    <a [routerLink]="['/incidencias', i.id]" class="font-medium text-brand-700 hover:underline">{{ i.titulo }}</a>
                    <p class="text-xs text-slate-500">por {{ i.creador }}</p>
                  </td>
                  <td class="px-4 py-3">{{ i.categoria }}</td>
                  <td class="px-4 py-3"><app-badge [value]="i.prioridad" kind="prioridad" /></td>
                  <td class="px-4 py-3"><app-badge [value]="i.estado" /></td>
                  <td class="px-4 py-3">{{ i.tecnicoAsignado }}</td>
                  <td class="whitespace-nowrap px-4 py-3 text-slate-500">{{ i.fechaCreacion | date: 'dd/MM/yyyy HH:mm' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [page]="page()" [totalPages]="totalPages()" [totalElements]="total()" (pageChange)="load($event)" />
      }
    </div>
  `,
})
export class IncidenciaList {
  private readonly service = inject(IncidenciaService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canCreate = inject(AuthService).hasRole('EMPLEADO', 'ADMIN');
  protected readonly items = signal<Incidencia[]>([]);
  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);

  constructor() {
    this.load(0);
  }

  protected load(page: number) {
    this.loading.set(true);
    this.service
      .listar(page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.items.set(res.content);
          this.page.set(res.number);
          this.totalPages.set(res.totalPages);
          this.total.set(res.totalElements);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }
}
