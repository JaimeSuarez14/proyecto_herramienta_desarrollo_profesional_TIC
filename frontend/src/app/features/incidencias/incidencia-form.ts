import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Categoria, AnalisisIa, PRIORIDADES, PrioridadIncidencia } from '../../core/models';
import { CategoriaService } from '../../core/services/categoria.service';
import { IaService } from '../../core/services/ia.service';
import { IncidenciaService } from '../../core/services/incidencia.service';
import { ToastService } from '../../core/services/toast.service';
import { IaAnalysis } from '../../shared/ui/ia-analysis';

@Component({
  selector: 'app-incidencia-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IaAnalysis],
  template: `
    <div class="mx-auto max-w-2xl">
      <a routerLink="/incidencias" class="text-sm text-slate-500 hover:text-slate-700">← Volver</a>
      <h1 class="mb-6 mt-2 text-2xl font-semibold text-slate-900">Nueva incidencia</h1>

      <form class="card space-y-5 p-6" [formGroup]="form" (ngSubmit)="submit()">
        <div>
          <label class="field-label" for="titulo">Título</label>
          <input id="titulo" class="field-input" formControlName="titulo" maxlength="150" />
          @if (form.controls.titulo.touched && form.controls.titulo.invalid) {
            <p class="field-error">El título es obligatorio</p>
          }
        </div>

        <div>
          <label class="field-label" for="descripcion">Descripción</label>
          <textarea id="descripcion" rows="5" class="field-input" formControlName="descripcion"></textarea>
          @if (form.controls.descripcion.touched && form.controls.descripcion.invalid) {
            <p class="field-error">La descripción es obligatoria</p>
          }
        </div>

        <div class="rounded-xl border border-brand-100 bg-brand-50/50 p-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="text-sm font-medium text-slate-800">Clasificación asistida por IA</p>
              <p class="text-xs text-slate-500">
                Analiza el título y la descripción para sugerir categoría, prioridad y pasos de solución.
              </p>
            </div>
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="analizando()"
              (click)="analizarConIa()"
            >
              {{ analizando() ? 'Analizando…' : '✦ Analizar con IA' }}
            </button>
          </div>
        </div>

        @if (analisis(); as a) {
          <app-ia-analysis [analisis]="a" />
        }

        <div class="grid gap-5 sm:grid-cols-2">
          <div>
            <label class="field-label" for="categoria">Categoría</label>
            <select id="categoria" class="field-input" formControlName="categoriaId">
              <option [ngValue]="null" disabled>Selecciona…</option>
              @for (c of categorias(); track c.id) {
                <option [ngValue]="c.id">{{ c.nombre }}</option>
              }
            </select>
            @if (form.controls.categoriaId.touched && form.controls.categoriaId.invalid) {
              <p class="field-error">Selecciona una categoría</p>
            }
          </div>
          <div>
            <label class="field-label" for="prioridad">Prioridad</label>
            <select id="prioridad" class="field-input" formControlName="prioridad">
              @for (p of prioridades; track p) {
                <option [value]="p">{{ p }}</option>
              }
            </select>
          </div>
        </div>

        <div class="flex justify-end gap-3">
          <a routerLink="/incidencias" class="btn btn-secondary">Cancelar</a>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : 'Crear incidencia' }}
          </button>
        </div>
      </form>
    </div>
  `,
})
export class IncidenciaForm {
  private readonly fb = inject(FormBuilder);
  private readonly incidencias = inject(IncidenciaService);
  private readonly ia = inject(IaService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly prioridades = PRIORIDADES;
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly saving = signal(false);
  protected readonly analizando = signal(false);
  protected readonly analisis = signal<AnalisisIa | null>(null);

  protected readonly form = this.fb.group({
    titulo: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(150)]),
    descripcion: this.fb.nonNullable.control('', Validators.required),
    categoriaId: this.fb.control<number | null>(null, Validators.required),
    prioridad: this.fb.nonNullable.control<PrioridadIncidencia>('MEDIA'),
  });

  constructor() {
    inject(CategoriaService)
      .listar(true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((list) => this.categorias.set(list));
  }

  protected submit() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const { titulo, descripcion, categoriaId, prioridad } = this.form.getRawValue();
    this.saving.set(true);

    this.incidencias
      .crear({ titulo, descripcion, categoriaId: categoriaId!, prioridad })
      .subscribe({
        next: () => {
          this.toast.success('Incidencia creada correctamente');
          this.router.navigate(['/incidencias']);
        },
        error: () => this.saving.set(false),
      });
  }

  protected analizarConIa() {
    const { titulo, descripcion, categoriaId } = this.form.getRawValue();
    if (!titulo.trim() || descripcion.trim().length < 15) {
      this.toast.info('Escribe un título y una descripción más detallada (mínimo 15 caracteres).');
      return;
    }

    this.analizando.set(true);
    this.ia.analizar({ titulo, descripcion, categoriaId }).subscribe({
      next: (analisis) => {
        this.analisis.set(analisis);
        this.form.patchValue({
          categoriaId: analisis.categoriaId ?? categoriaId,
          prioridad: analisis.prioridadSugerida,
        });
        this.analizando.set(false);
        this.toast.success('Sugerencia aplicada. Puedes ajustarla antes de guardar.');
      },
      error: () => this.analizando.set(false),
    });
  }
}
