import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Conteo, DashboardResumen } from '../../core/models';
import { DashboardService } from '../../core/services/dashboard.service';
import { Badge } from '../../shared/ui/badge';
import { Spinner } from '../../shared/ui/spinner';

const COLOR_ESTADO: Record<string, string> = {
  PENDIENTE: 'bg-amber-500',
  ASIGNADA: 'bg-sky-500',
  EN_PROCESO: 'bg-indigo-500',
  RESUELTA: 'bg-emerald-500',
  CERRADA: 'bg-slate-400',
};

const COLOR_PRIORIDAD: Record<string, string> = {
  BAJA: 'bg-slate-400',
  MEDIA: 'bg-sky-500',
  ALTA: 'bg-orange-500',
  CRITICA: 'bg-red-500',
};

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, RouterLink, Badge, Spinner],
  template: `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold text-slate-900">Tablero de control</h1>
        <p class="text-sm text-slate-500">Indicadores de incidencias, SLA, IA y automatización</p>
      </div>
      <button type="button" class="btn btn-secondary" (click)="load()" [disabled]="loading()">
        Actualizar
      </button>
    </div>

    @if (loading()) {
      <div class="card"><app-spinner /></div>
    } @else if (error()) {
      <div class="card border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {{ error() }}
      </div>
    } @else if (resumen(); as r) {
      <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores principales">
        <article class="card p-5">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Total incidencias</p>
          <p class="mt-2 text-3xl font-semibold text-slate-900">{{ r.totalIncidencias }}</p>
          <p class="mt-1 text-xs text-slate-500">{{ r.abiertas }} abiertas · {{ r.resueltas }} resueltas</p>
        </article>

        <article class="card p-5">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Vencidas (SLA)</p>
          <p class="mt-2 text-3xl font-semibold text-red-600">{{ r.vencidas }}</p>
          <p class="mt-1 text-xs text-slate-500">{{ r.sinAsignar }} sin técnico asignado</p>
        </article>

        <article class="card p-5">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Tasa de resolución</p>
          <p class="mt-2 text-3xl font-semibold text-emerald-600">
            {{ r.tasaResolucion | number: '1.0-1' }}%
          </p>
          <p class="mt-1 text-xs text-slate-500">Resueltas o cerradas sobre el total</p>
        </article>

        <article class="card p-5">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Tiempo medio</p>
          <p class="mt-2 text-3xl font-semibold text-slate-900">
            {{ r.tiempoMedioResolucionHoras | number: '1.0-1' }} h
          </p>
          <p class="mt-1 text-xs text-slate-500">Desde la creación hasta la resolución</p>
        </article>

        <article class="card p-5">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Análisis de IA</p>
          <p class="mt-2 text-3xl font-semibold text-brand-700">{{ r.analisisIa }}</p>
          <p class="mt-1 text-xs text-slate-500">
            {{ r.analisisOpenAi }} con OpenAI · {{ r.analisisHeuristicos }} heurísticos
          </p>
        </article>

        <article class="card p-5">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Alertas del bot</p>
          <p class="mt-2 text-3xl font-semibold text-slate-900">{{ r.notificaciones }}</p>
          <p class="mt-1 text-xs text-slate-500">{{ r.notificacionesNoLeidas }} sin leer</p>
        </article>

        <article class="card p-5 sm:col-span-2 xl:col-span-2">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Cumplimiento operativo</p>
          <div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div class="h-full rounded-full bg-emerald-500" [style.width.%]="r.tasaResolucion"></div>
          </div>
          <p class="mt-2 text-xs text-slate-500">
            {{ r.abiertas }} casos abiertos requieren seguimiento
          </p>
        </article>
      </section>

      <section class="mt-6 grid gap-4 lg:grid-cols-2" aria-label="Distribuciones">
        <article class="card p-5">
          <h2 class="text-sm font-semibold text-slate-800">Incidencias por estado</h2>
          <ul class="mt-4 space-y-3">
            @for (item of r.porEstado; track item.clave) {
              <li>
                <div class="flex items-center justify-between text-sm">
                  <span class="text-slate-600">{{ item.clave.replace('_', ' ') }}</span>
                  <span class="font-medium text-slate-900">{{ item.total }}</span>
                </div>
                <div class="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    [class]="'h-full rounded-full ' + colorEstado(item.clave)"
                    [style.width.%]="ancho(item, maxEstado())"
                  ></div>
                </div>
              </li>
            }
          </ul>
        </article>

        <article class="card p-5">
          <h2 class="text-sm font-semibold text-slate-800">Incidencias por prioridad</h2>
          <ul class="mt-4 space-y-3">
            @for (item of r.porPrioridad; track item.clave) {
              <li>
                <div class="flex items-center justify-between text-sm">
                  <span class="text-slate-600">{{ item.clave }}</span>
                  <span class="font-medium text-slate-900">{{ item.total }}</span>
                </div>
                <div class="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    [class]="'h-full rounded-full ' + colorPrioridad(item.clave)"
                    [style.width.%]="ancho(item, maxPrioridad())"
                  ></div>
                </div>
              </li>
            }
          </ul>
        </article>
      </section>

      <section class="mt-6 grid gap-4 lg:grid-cols-5" aria-label="Categorías y vencidas">
        <article class="card p-5 lg:col-span-2">
          <h2 class="text-sm font-semibold text-slate-800">Incidencias por categoría</h2>
          @if (r.porCategoria.length === 0) {
            <p class="mt-4 text-sm text-slate-500">Sin datos.</p>
          } @else {
            <ul class="mt-4 space-y-3">
              @for (item of r.porCategoria; track item.clave) {
                <li>
                  <div class="flex items-center justify-between text-sm">
                    <span class="truncate pr-2 text-slate-600">{{ item.clave }}</span>
                    <span class="font-medium text-slate-900">{{ item.total }}</span>
                  </div>
                  <div class="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      class="h-full rounded-full bg-brand-500"
                      [style.width.%]="ancho(item, maxCategoria())"
                    ></div>
                  </div>
                </li>
              }
            </ul>
          }
        </article>

        <article class="card overflow-hidden lg:col-span-3">
          <div class="border-b border-slate-100 px-5 py-4">
            <h2 class="text-sm font-semibold text-slate-800">Incidencias vencidas prioritarias</h2>
            <p class="text-xs text-slate-500">Ordenadas por fecha límite más antigua</p>
          </div>
          @if (r.vencidasRecientes.length === 0) {
            <p class="py-10 text-center text-sm text-slate-500">No hay incidencias vencidas.</p>
          } @else {
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th class="px-4 py-3">Código</th>
                    <th class="px-4 py-3">Título</th>
                    <th class="px-4 py-3">Prioridad</th>
                    <th class="px-4 py-3">Límite</th>
                    <th class="px-4 py-3">Vencida</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (i of r.vencidasRecientes; track i.id) {
                    <tr class="hover:bg-slate-50">
                      <td class="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                        {{ i.codigo }}
                      </td>
                      <td class="px-4 py-3">
                        <a [routerLink]="['/incidencias', i.id]" class="font-medium text-brand-700 hover:underline">
                          {{ i.titulo }}
                        </a>
                        <p class="text-xs text-slate-500">{{ i.categoria }} · {{ i.tecnico }}</p>
                      </td>
                      <td class="px-4 py-3"><app-badge [value]="i.prioridad" kind="prioridad" /></td>
                      <td class="whitespace-nowrap px-4 py-3 text-slate-500">
                        {{ i.fechaLimite | date: 'dd/MM/yyyy HH:mm' }}
                      </td>
                      <td class="whitespace-nowrap px-4 py-3 font-medium text-red-600">
                        {{ i.horasVencidas }} h
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </article>
      </section>
    }
  `,
})
export class Dashboard {
  private readonly service = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly resumen = signal<DashboardResumen | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly maxEstado = computed(() => this.maximo(this.resumen()?.porEstado ?? []));
  protected readonly maxPrioridad = computed(() => this.maximo(this.resumen()?.porPrioridad ?? []));
  protected readonly maxCategoria = computed(() => this.maximo(this.resumen()?.porCategoria ?? []));

  constructor() {
    this.load();
  }

  protected load() {
    this.loading.set(true);
    this.error.set(null);
    this.service
      .resumen()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.resumen.set(data);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar los indicadores. Verifique la conexión con el backend.');
          this.loading.set(false);
        },
      });
  }

  protected colorEstado(clave: string): string {
    return COLOR_ESTADO[clave] ?? 'bg-slate-400';
  }

  protected colorPrioridad(clave: string): string {
    return COLOR_PRIORIDAD[clave] ?? 'bg-slate-400';
  }

  protected ancho(item: Conteo, maximo: number): number {
    return maximo <= 0 ? 0 : Math.round((item.total * 100) / maximo);
  }

  private maximo(items: Conteo[]): number {
    return Math.max(1, ...items.map((item) => item.total));
  }
}
