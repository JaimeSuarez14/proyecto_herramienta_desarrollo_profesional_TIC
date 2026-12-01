import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  AnalisisIa,
  ESTADOS,
  EstadoIncidencia,
  Historial,
  Incidencia,
  NOTIFICACION_TONES,
  Notificacion,
  Usuario,
} from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { IaService } from '../../core/services/ia.service';
import { IncidenciaService } from '../../core/services/incidencia.service';
import { NotificacionService } from '../../core/services/notificacion.service';
import { ToastService } from '../../core/services/toast.service';
import { UsuarioAdminService } from '../../core/services/usuario-admin.service';
import { Badge } from '../../shared/ui/badge';
import { IaAnalysis } from '../../shared/ui/ia-analysis';
import { Spinner } from '../../shared/ui/spinner';

@Component({
  selector: 'app-incidencia-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, ReactiveFormsModule, Badge, IaAnalysis, Spinner],
  template: `
    <a routerLink="/incidencias" class="text-sm text-slate-500 hover:text-slate-700">← Volver</a>

    @if (loading()) {
      <app-spinner />
    } @else if (incidencia(); as inc) {
      <div class="mb-6 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p class="font-mono text-xs text-slate-500">{{ inc.codigo }}</p>
          <h1 class="text-2xl font-semibold text-slate-900">{{ inc.titulo }}</h1>
        </div>
        <div class="flex gap-2">
          <app-badge [value]="inc.prioridad" kind="prioridad" />
          <app-badge [value]="inc.estado" />
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-3">
        <div class="space-y-6 lg:col-span-2">
          <section class="card p-6">
            <h2 class="mb-2 text-sm font-semibold text-slate-900">Descripción</h2>
            <p class="whitespace-pre-line text-sm text-slate-700">{{ inc.descripcion }}</p>
          </section>

          @if (canAnalyze || analisis()) {
            <section class="card p-6">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 class="text-sm font-semibold text-slate-900">Asistencia de IA</h2>
                  <p class="text-xs text-slate-500">
                    Clasificación y recomendaciones generadas a partir de la descripción.
                  </p>
                </div>
                @if (canAnalyze) {
                  <button
                    type="button"
                    class="btn btn-secondary"
                    [disabled]="analizando()"
                    (click)="analizarConIa()"
                  >
                    {{
                      analizando()
                        ? 'Analizando…'
                        : analisis()
                          ? 'Regenerar análisis'
                          : '✦ Analizar con IA'
                    }}
                  </button>
                }
              </div>

              @if (analisis(); as a) {
                <div class="mt-4">
                  <app-ia-analysis [analisis]="a" />
                </div>
                @if (canApply && a.categoriaId != null) {
                  <div class="mt-3 flex justify-end">
                    <button
                      type="button"
                      class="btn btn-primary"
                      [disabled]="aplicando()"
                      (click)="aplicarSugerencia(a)"
                    >
                      {{ aplicando() ? 'Aplicando…' : 'Aplicar categoría y prioridad' }}
                    </button>
                  </div>
                }
              } @else {
                <p class="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-500">
                  @if (canAnalyze) {
                    Aún no se ha generado un análisis para esta incidencia.
                  } @else {
                    El equipo de soporte aún no ha generado un análisis con IA para esta incidencia.
                  }
                </p>
              }
            </section>
          }

          <section class="card p-6">
            <h2 class="mb-4 text-sm font-semibold text-slate-900">Historial</h2>
            <ol class="space-y-4 border-l border-slate-200 pl-5">
              @for (h of historial(); track $index) {
                <li class="relative">
                  <span class="absolute -left-[26px] top-1.5 size-2.5 rounded-full bg-brand-500"></span>
                  <p class="text-sm text-slate-800">
                    @if (h.estadoAnterior && h.estadoNuevo && h.estadoAnterior !== h.estadoNuevo) {
                      {{ h.estadoAnterior }} → <strong>{{ h.estadoNuevo }}</strong>
                    } @else if (h.estadoNuevo && !h.estadoAnterior) {
                      Creada como <strong>{{ h.estadoNuevo }}</strong>
                    } @else if (h.estadoNuevo) {
                      Estado <strong>{{ h.estadoNuevo }}</strong>
                    } @else {
                      Actualización
                    }
                  </p>
                  @if (h.comentario) {
                    <p class="text-sm text-slate-600">{{ h.comentario }}</p>
                  }
                  <p class="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>{{ h.usuarioNombre }}</span>
                    @if (h.actorTipo === 'BOT') {
                      <span class="rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 ring-1 ring-inset ring-violet-600/20">
                        BOT
                      </span>
                    }
                    <span>· {{ h.fecha | date: 'dd/MM/yyyy HH:mm' }}</span>
                  </p>
                </li>
              }
            </ol>
          </section>

          @if (notificaciones().length > 0) {
            <section class="card p-6">
              <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 class="text-sm font-semibold text-slate-900">Alertas automáticas</h2>
                  <p class="text-xs text-slate-500">
                    Generadas por el bot RPA según los tiempos máximos de atención.
                  </p>
                </div>
                <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {{ notificaciones().length }}
                </span>
              </div>
              <ul class="space-y-3">
                @for (n of notificaciones(); track n.id) {
                  <li class="rounded-lg border border-slate-200 px-4 py-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <span
                          class="rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset"
                          [class]="toneNotificacion(n.tipo)"
                        >
                          {{ n.tipo }}
                        </span>
                        <span class="text-xs text-slate-500">{{ n.canal }}</span>
                        @if (!n.leida) {
                          <span class="size-2 rounded-full bg-brand-500" title="No leída"></span>
                        }
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="text-xs text-slate-400">
                          {{ n.fechaCreacion | date: 'dd/MM/yyyy HH:mm' }}
                        </span>
                        @if (!n.leida && canChangeState) {
                          <button
                            type="button"
                            class="text-xs font-medium text-brand-600 hover:underline"
                            (click)="marcarLeida(n)"
                          >
                            Marcar leída
                          </button>
                        }
                      </div>
                    </div>
                    <p class="mt-1 text-sm text-slate-700">{{ n.mensaje }}</p>
                    @if (n.destinatarioNombre) {
                      <p class="text-xs text-slate-400">Para: {{ n.destinatarioNombre }}</p>
                    }
                  </li>
                }
              </ul>
            </section>
          }
        </div>

        <aside class="space-y-6">
          <section class="card space-y-3 p-6 text-sm">
            <div><p class="text-xs text-slate-500">Categoría</p><p>{{ inc.categoria }}</p></div>
            <div><p class="text-xs text-slate-500">Creada por</p><p>{{ inc.creador }}</p></div>
            <div><p class="text-xs text-slate-500">Técnico asignado</p><p>{{ inc.tecnicoAsignado }}</p></div>
            <div><p class="text-xs text-slate-500">Fecha de creación</p><p>{{ inc.fechaCreacion | date: 'dd/MM/yyyy HH:mm' }}</p></div>
            @if (inc.fechaLimite) {
              <div><p class="text-xs text-slate-500">Fecha límite</p><p>{{ inc.fechaLimite | date: 'dd/MM/yyyy HH:mm' }}</p></div>
            }
          </section>

          @if (canAssign) {
            <section class="card p-6">
              <h2 class="mb-3 text-sm font-semibold text-slate-900">Asignar técnico</h2>
              <form [formGroup]="assignForm" (ngSubmit)="assign()" class="space-y-3">
                <select class="field-input" formControlName="tecnicoId" aria-label="Técnico">
                  <option [ngValue]="null" disabled>Selecciona un técnico…</option>
                  @for (t of tecnicos(); track t.id) {
                    <option [ngValue]="t.id">{{ t.nombre }}</option>
                  }
                </select>
                <button type="submit" class="btn btn-primary w-full" [disabled]="assignForm.invalid || busy()">Asignar</button>
              </form>
            </section>
          }

          @if (canChangeState) {
            <section class="card p-6">
              <h2 class="mb-3 text-sm font-semibold text-slate-900">Cambiar estado</h2>
              <form [formGroup]="stateForm" (ngSubmit)="changeState()" class="space-y-3">
                <select class="field-input" formControlName="nuevoEstado" aria-label="Nuevo estado">
                  <option [ngValue]="null" disabled>Nuevo estado…</option>
                  @for (e of availableStates(); track e) {
                    <option [value]="e">{{ e }}</option>
                  }
                </select>
                <textarea rows="3" class="field-input" formControlName="comentario" placeholder="Comentario (opcional)"></textarea>
                <button type="submit" class="btn btn-primary w-full" [disabled]="stateForm.invalid || busy()">Actualizar</button>
              </form>
            </section>
          }
        </aside>
      </div>
    }
  `,
})
export class IncidenciaDetail {
  /** Parámetro de ruta :id (enlazado con withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(IncidenciaService);
  private readonly ia = inject(IaService);
  private readonly notificacionService = inject(NotificacionService);
  private readonly usuarios = inject(UsuarioAdminService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly canAssign = this.auth.hasRole('ADMIN');
  protected readonly canChangeState = this.auth.hasRole('ADMIN', 'TECNICO');
  protected readonly canAnalyze = this.auth.hasRole('ADMIN', 'TECNICO');
  protected readonly canApply = this.auth.hasRole('ADMIN');

  protected readonly incidencia = signal<Incidencia | null>(null);
  protected readonly historial = signal<Historial[]>([]);
  protected readonly notificaciones = signal<Notificacion[]>([]);
  protected readonly analisis = signal<AnalisisIa | null>(null);
  protected readonly tecnicos = signal<Usuario[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly analizando = signal(false);
  protected readonly aplicando = signal(false);

  protected readonly availableStates = computed<EstadoIncidencia[]>(() =>
    ESTADOS.filter((e) => e !== this.incidencia()?.estado),
  );

  protected readonly assignForm = this.fb.group({
    tecnicoId: this.fb.control<number | null>(null, Validators.required),
  });
  protected readonly stateForm = this.fb.group({
    nuevoEstado: this.fb.control<EstadoIncidencia | null>(null, Validators.required),
    comentario: this.fb.nonNullable.control(''),
  });

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => this.load(id));
    });

    if (this.canAssign) {
      this.usuarios.listar('', 0, 100).subscribe((page) =>
        this.tecnicos.set(page.content.filter((u) => u.rol === 'TECNICO' && u.activo)),
      );
    }
  }

  private load(id: number) {
    this.loading.set(true);
    forkJoin({
      incidencia: this.service.obtener(id),
      historial: this.service.historial(id),
      analisis: this.ia.obtenerAnalisis(id).pipe(catchError(() => of(null))),
      notificaciones: this.notificacionService
        .listarPorIncidencia(id)
        .pipe(catchError(() => of([] as Notificacion[]))),
    }).subscribe({
      next: ({ incidencia, historial, analisis, notificaciones }) => {
        this.incidencia.set(incidencia);
        this.historial.set(historial);
        this.analisis.set(analisis);
        this.notificaciones.set(notificaciones);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected assign() {
    const tecnicoId = this.assignForm.value.tecnicoId;
    if (tecnicoId == null) return;
    this.busy.set(true);
    this.service.asignarTecnico(Number(this.id()), tecnicoId).subscribe({
      next: () => {
        this.toast.success('Técnico asignado');
        this.assignForm.reset();
        this.busy.set(false);
        this.load(Number(this.id()));
      },
      error: () => this.busy.set(false),
    });
  }

  protected changeState() {
    const { nuevoEstado, comentario } = this.stateForm.getRawValue();
    if (!nuevoEstado) return;
    this.busy.set(true);
    this.service
      .cambiarEstado(Number(this.id()), { nuevoEstado, comentario: comentario.trim() || undefined })
      .subscribe({
        next: () => {
          this.toast.success('Estado actualizado');
          this.stateForm.reset({ nuevoEstado: null, comentario: '' });
          this.busy.set(false);
          this.load(Number(this.id()));
        },
        error: () => this.busy.set(false),
      });
  }

  protected analizarConIa() {
    const id = Number(this.id());
    this.analizando.set(true);
    this.ia.analizarIncidencia(id).subscribe({
      next: (analisis) => {
        this.analisis.set(analisis);
        this.analizando.set(false);
        this.toast.success('Análisis generado correctamente');
        this.service.historial(id).subscribe((historial) => this.historial.set(historial));
      },
      error: () => this.analizando.set(false),
    });
  }

  protected aplicarSugerencia(analisis: AnalisisIa) {
    if (analisis.categoriaId == null) return;
    const id = Number(this.id());
    this.aplicando.set(true);
    this.service
      .actualizarClasificacion(id, {
        categoriaId: analisis.categoriaId,
        prioridad: analisis.prioridadSugerida,
      })
      .subscribe({
        next: () => {
          this.toast.success('Clasificación actualizada');
          this.aplicando.set(false);
          this.recargar(id);
        },
        error: () => this.aplicando.set(false),
      });
  }

  protected marcarLeida(notificacion: Notificacion) {
    this.notificacionService.marcarLeida(notificacion.id).subscribe({
      next: (actualizada) =>
        this.notificaciones.update((lista) =>
          lista.map((n) => (n.id === actualizada.id ? actualizada : n)),
        ),
    });
  }

  protected toneNotificacion(tipo: Notificacion['tipo']): string {
    return NOTIFICACION_TONES[tipo] ?? 'bg-slate-100 text-slate-600 ring-slate-500/20';
  }

  private recargar(id: number) {
    forkJoin({
      incidencia: this.service.obtener(id),
      historial: this.service.historial(id),
    }).subscribe({
      next: ({ incidencia, historial }) => {
        this.incidencia.set(incidencia);
        this.historial.set(historial);
      },
    });
  }
}
