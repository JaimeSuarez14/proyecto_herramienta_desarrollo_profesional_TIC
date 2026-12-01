import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  NOTIFICACION_LABELS,
  NOTIFICACION_TONES,
  Notificacion,
} from '../core/models';
import { AuthService } from '../core/services/auth.service';
import { NotificacionService } from '../core/services/notificacion.service';
import { ToastService } from '../core/services/toast.service';

/**
 * Campana de alertas del bot. Consulta periódicamente las notificaciones
 * recientes y avisa al técnico o administrador cuando aparece una nueva.
 */
@Component({
  selector: 'app-notificacion-bell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    @if (puedeVer) {
      <div class="relative">
        <button
        type="button"
        class="relative flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        [attr.aria-expanded]="abierto()"
        aria-haspopup="true"
        aria-label="Alertas del bot"
        (click)="toggle()"
      >
        <span aria-hidden="true">🔔</span>
        <span class="hidden sm:inline">Alertas</span>
        @if (noLeidas() > 0) {
          <span
            class="absolute -right-1.5 -top-1.5 flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-5 text-white"
          >
            {{ noLeidas() > 99 ? '99+' : noLeidas() }}
          </span>
        }
      </button>

      @if (abierto()) {
        <div
          class="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
          role="dialog"
          aria-label="Notificaciones recientes"
        >
          <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <p class="text-sm font-semibold text-slate-900">Alertas del bot</p>
              <p class="text-xs text-slate-500">
                {{ noLeidas() }} sin leer · actualización automática
              </p>
            </div>
            @if (noLeidas() > 0) {
              <button
                type="button"
                class="text-xs font-medium text-brand-600 hover:underline"
                (click)="marcarTodas()"
              >
                Marcar todas
              </button>
            }
          </div>

          <div class="max-h-96 overflow-y-auto">
            @if (notificaciones().length === 0) {
              <p class="px-4 py-8 text-center text-sm text-slate-500">
                No hay alertas del bot por ahora.
              </p>
            }

            @for (n of notificaciones(); track n.id) {
              <button
                type="button"
                class="flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50"
                [class.bg-brand-50]="!n.leida"
                (click)="abrirIncidencia(n)"
              >
                <span
                  class="mt-1.5 size-2 shrink-0 rounded-full"
                  [class.bg-brand-500]="!n.leida"
                  [class.bg-slate-200]="n.leida"
                  aria-hidden="true"
                ></span>
                <span class="min-w-0 flex-1">
                  <span class="flex flex-wrap items-center gap-2">
                    <span
                      class="rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset"
                      [class]="tone(n.tipo)"
                    >
                      {{ label(n.tipo) }}
                    </span>
                    <span class="text-xs font-medium text-slate-500">{{ n.incidenciaCodigo }}</span>
                    <span class="ml-auto text-[11px] text-slate-400">
                      {{ n.fechaCreacion | date: 'dd/MM HH:mm' }}
                    </span>
                  </span>
                  <span class="mt-1 block text-sm text-slate-700">{{ n.mensaje }}</span>
                </span>
              </button>
            }
          </div>

          <div class="border-t border-slate-100 px-4 py-2 text-center">
            <button
              type="button"
              class="text-xs font-medium text-brand-600 hover:underline"
              (click)="verIncidencias()"
            >
              Ver incidencias
            </button>
          </div>
        </div>
      }
      </div>
    }
  `,
})
export class NotificacionBell implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly notificacionService = inject(NotificacionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly puedeVer = this.auth.hasRole('TECNICO', 'ADMIN');
  protected readonly abierto = signal(false);
  protected readonly noLeidas = signal(0);
  protected readonly notificaciones = signal<Notificacion[]>([]);

  private readonly conocidas = new Set<number>();
  private primeraCarga = true;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.timer) clearInterval(this.timer);
    });
  }

  ngOnInit() {
    if (!this.puedeVer) return;
    this.cargar();
    this.timer = setInterval(() => this.cargar(), 15_000);
  }

  protected toggle() {
    this.abierto.update((abierto) => !abierto);
    if (this.abierto()) this.cargar();
  }

  protected abrirIncidencia(notificacion: Notificacion) {
    if (!notificacion.leida) {
      this.notificacionService.marcarLeida(notificacion.id).subscribe({
        next: (actualizada) => {
          this.notificaciones.update((lista) =>
            lista.map((n) => (n.id === actualizada.id ? actualizada : n)),
          );
          this.noLeidas.update((total) => Math.max(0, total - 1));
        },
      });
    }
    this.abierto.set(false);
    this.router.navigate(['/incidencias', notificacion.incidenciaId]);
  }

  protected marcarTodas() {
    const pendientes = this.notificaciones().filter((n) => !n.leida);
    if (pendientes.length === 0) return;

    forkJoin(pendientes.map((n) => this.notificacionService.marcarLeida(n.id))).subscribe({
      next: (actualizadas) => {
        const porId = new Map(actualizadas.map((n) => [n.id, n]));
        this.notificaciones.update((lista) => lista.map((n) => porId.get(n.id) ?? n));
        this.noLeidas.update((total) => Math.max(0, total - actualizadas.length));
      },
    });
  }

  protected verIncidencias() {
    this.abierto.set(false);
    this.router.navigate(['/incidencias']);
  }

  protected label(tipo: Notificacion['tipo']): string {
    return NOTIFICACION_LABELS[tipo] ?? tipo;
  }

  protected tone(tipo: Notificacion['tipo']): string {
    return NOTIFICACION_TONES[tipo] ?? 'bg-slate-100 text-slate-600 ring-slate-500/20';
  }

  private cargar() {
    if (!this.puedeVer) return;

    forkJoin({
      total: this.notificacionService.contarNoLeidas(),
      recientes: this.notificacionService.listarRecientes(0, 12),
    }).subscribe({
      next: ({ total, recientes }) => {
        const lista = recientes.content;
        this.noLeidas.set(total.total);
        this.notificaciones.set(lista);

        const nuevas = lista.filter((n) => !this.conocidas.has(n.id));
        for (const notificacion of lista) this.conocidas.add(notificacion.id);

        if (!this.primeraCarga && nuevas.length > 0) {
          const urgente = nuevas.some(
            (n) => n.tipo === 'VENCIMIENTO' || n.tipo === 'POR_VENCER',
          );
          const mensaje =
            nuevas.length === 1
              ? `${NOTIFICACION_LABELS[nuevas[0].tipo]}: ${nuevas[0].mensaje}`
              : `${nuevas.length} alertas nuevas del bot. Revisa la campana de notificaciones.`;
          if (urgente) this.toast.error(mensaje);
          else this.toast.info(mensaje);
        }

        this.primeraCarga = false;
      },
    });
  }
}
