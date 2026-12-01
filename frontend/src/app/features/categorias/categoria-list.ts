import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Categoria } from '../../core/models';
import { CategoriaService } from '../../core/services/categoria.service';
import { ToastService } from '../../core/services/toast.service';
import { Modal } from '../../shared/ui/modal';
import { Spinner } from '../../shared/ui/spinner';

@Component({
  selector: 'app-categoria-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule, Modal, Spinner],
  template: `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold text-slate-900">Categorías</h1>
        <p class="text-sm text-slate-500">Clasifica las incidencias</p>
      </div>
      <button type="button" class="btn btn-primary" (click)="openForm()">Nueva categoría</button>
    </div>

    <div class="card overflow-hidden">
      @if (loading()) {
        <app-spinner />
      } @else if (items().length === 0) {
        <p class="py-12 text-center text-sm text-slate-500">Aún no hay categorías.</p>
      } @else {
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th class="px-4 py-3">Nombre</th>
                <th class="px-4 py-3">Descripción</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3">Creada</th>
                <th class="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (c of items(); track c.id) {
                <tr class="hover:bg-slate-50">
                  <td class="px-4 py-3 font-medium text-slate-900">{{ c.nombre }}</td>
                  <td class="px-4 py-3 text-slate-600">{{ c.descripcion || '—' }}</td>
                  <td class="px-4 py-3">
                    <span class="rounded-full px-2 py-0.5 text-xs font-medium"
                      [class]="c.activo ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'">
                      {{ c.activo ? 'Activa' : 'Inactiva' }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-slate-500">{{ c.fechaCreacion | date: 'dd/MM/yyyy' }}</td>
                  <td class="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                    <button type="button" class="btn btn-secondary" (click)="openForm(c)">Editar</button>
                    <button type="button" class="btn btn-secondary text-red-600" (click)="toDelete.set(c)">Eliminar</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (formOpen()) {
      <app-modal [title]="editing() ? 'Editar categoría' : 'Nueva categoría'" (closed)="formOpen.set(false)">
        <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4">
          <div>
            <label class="field-label" for="nombre">Nombre</label>
            <input id="nombre" class="field-input" formControlName="nombre" />
            @if (form.controls.nombre.touched && form.controls.nombre.invalid) {
              <p class="field-error">Entre 2 y 100 caracteres</p>
            }
          </div>
          <div>
            <label class="field-label" for="descripcion">Descripción</label>
            <textarea id="descripcion" rows="3" class="field-input" formControlName="descripcion"></textarea>
            @if (form.controls.descripcion.invalid) {
              <p class="field-error">Máximo 255 caracteres</p>
            }
          </div>
          <label class="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" formControlName="activo" class="size-4 rounded border-slate-300" /> Categoría activa
          </label>
          <div class="flex justify-end gap-3 pt-2">
            <button type="button" class="btn btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving()">Guardar</button>
          </div>
        </form>
      </app-modal>
    }

    @if (toDelete(); as cat) {
      <app-modal title="Eliminar categoría" (closed)="toDelete.set(null)">
        <p class="text-sm text-slate-600">
          ¿Seguro que deseas eliminar <strong>{{ cat.nombre }}</strong>? Esta acción no se puede deshacer.
        </p>
        <div class="mt-6 flex justify-end gap-3">
          <button type="button" class="btn btn-secondary" (click)="toDelete.set(null)">Cancelar</button>
          <button type="button" class="btn btn-danger" [disabled]="saving()" (click)="confirmDelete(cat)">Eliminar</button>
        </div>
      </app-modal>
    }
  `,
})
export class CategoriaList {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CategoriaService);
  private readonly toast = inject(ToastService);

  protected readonly items = signal<Categoria[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Categoria | null>(null);
  protected readonly toDelete = signal<Categoria | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    descripcion: ['', Validators.maxLength(255)],
    activo: [true],
  });

  constructor() {
    this.load();
  }

  private load() {
    this.service.listar().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected openForm(categoria?: Categoria) {
    this.editing.set(categoria ?? null);
    this.form.reset({
      nombre: categoria?.nombre ?? '',
      descripcion: categoria?.descripcion ?? '',
      activo: categoria?.activo ?? true,
    });
    this.formOpen.set(true);
  }

  protected save() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const { nombre, descripcion, activo } = this.form.getRawValue();
    const body = { nombre: nombre.trim(), descripcion: descripcion.trim() || null, activo };
    const current = this.editing();

    this.saving.set(true);
    const request$ = current ? this.service.actualizar(current.id, body) : this.service.crear(body);
    request$.subscribe({
      next: () => {
        this.toast.success(current ? 'Categoría actualizada' : 'Categoría creada');
        this.saving.set(false);
        this.formOpen.set(false);
        this.load();
      },
      error: () => this.saving.set(false),
    });
  }

  protected confirmDelete(categoria: Categoria) {
    this.saving.set(true);
    this.service.eliminar(categoria.id).subscribe({
      next: () => {
        this.toast.success('Categoría eliminada');
        this.saving.set(false);
        this.toDelete.set(null);
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.toDelete.set(null);
      },
    });
  }
}
