import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { ROLES, Rol, Usuario } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { UsuarioAdminService } from '../../core/services/usuario-admin.service';
import { Modal } from '../../shared/ui/modal';
import { Pagination } from '../../shared/ui/pagination';
import { Spinner } from '../../shared/ui/spinner';

@Component({
  selector: 'app-usuario-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Modal, Pagination, Spinner],
  template: `
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold text-slate-900">Usuarios</h1>
        <p class="text-sm text-slate-500">Administración de cuentas y roles</p>
      </div>
      <input type="search" class="field-input max-w-xs" placeholder="Buscar por nombre, usuario o correo…"
        [formControl]="search" aria-label="Buscar usuarios" />
    </div>

    <div class="card overflow-hidden">
      @if (loading()) {
        <app-spinner />
      } @else if (items().length === 0) {
        <p class="py-12 text-center text-sm text-slate-500">No se encontraron usuarios.</p>
      } @else {
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th class="px-4 py-3">Nombre</th>
                <th class="px-4 py-3">Usuario</th>
                <th class="px-4 py-3">Correo</th>
                <th class="px-4 py-3">Rol</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (u of items(); track u.id) {
                <tr class="hover:bg-slate-50">
                  <td class="px-4 py-3 font-medium text-slate-900">{{ u.nombre }}</td>
                  <td class="px-4 py-3">{{ u.username }}</td>
                  <td class="px-4 py-3 text-slate-600">{{ u.correo }}</td>
                  <td class="px-4 py-3">
                    <select class="field-input py-1" [value]="u.rol" [disabled]="isSelf(u)"
                      [attr.aria-label]="'Rol de ' + u.nombre" (change)="changeRole(u, $any($event.target).value)">
                      @for (r of roles; track r) {
                        <option [value]="r" [selected]="r === u.rol">{{ r }}</option>
                      }
                    </select>
                  </td>
                  <td class="px-4 py-3">
                    <span class="rounded-full px-2 py-0.5 text-xs font-medium"
                      [class]="u.activo ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'">
                      {{ u.activo ? 'Activo' : 'Inactivo' }}
                    </span>
                  </td>
                  <td class="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                    <button type="button" class="btn btn-secondary" (click)="openEdit(u)">Editar</button>
                    <button type="button" class="btn btn-secondary" [disabled]="isSelf(u)" (click)="toggleActive(u)">
                      {{ u.activo ? 'Desactivar' : 'Activar' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [page]="page()" [totalPages]="totalPages()" [totalElements]="total()" (pageChange)="load($event)" />
      }
    </div>

    @if (editing(); as user) {
      <app-modal title="Editar usuario" (closed)="editing.set(null)">
        <form [formGroup]="form" (ngSubmit)="saveEdit(user)" class="space-y-4">
          <div>
            <label class="field-label" for="nombre">Nombre</label>
            <input id="nombre" class="field-input" formControlName="nombre" />
          </div>
          <div>
            <label class="field-label" for="username">Usuario</label>
            <input id="username" class="field-input" formControlName="username" />
          </div>
          <div>
            <label class="field-label" for="correo">Correo</label>
            <input id="correo" type="email" class="field-input" formControlName="correo" />
            @if (form.controls.correo.touched && form.controls.correo.invalid) {
              <p class="field-error">Ingresa un correo válido</p>
            }
          </div>
          <div class="flex justify-end gap-3 pt-2">
            <button type="button" class="btn btn-secondary" (click)="editing.set(null)">Cancelar</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving()">Guardar</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class UsuarioList {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly service = inject(UsuarioAdminService);
  private readonly toast = inject(ToastService);
  private readonly currentUser = inject(AuthService).user;
  private readonly destroyRef = inject(DestroyRef);

  protected readonly roles = ROLES;
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly items = signal<Usuario[]>([]);
  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly editing = signal<Usuario | null>(null);

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    username: ['', [Validators.required, Validators.maxLength(100)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
  });

  constructor() {
    this.load(0);
    this.search.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load(0));
  }

  protected isSelf(u: Usuario) {
    return u.id === this.currentUser()?.id;
  }

  protected load(page: number) {
    this.loading.set(true);
    this.service.listar(this.search.value, page).subscribe({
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

  protected changeRole(user: Usuario, rol: Rol) {
    if (rol === user.rol) return;
    this.service.cambiarRol(user.id, rol).subscribe({
      next: (updated) => {
        this.replace(updated);
        this.toast.success(`Rol de ${updated.nombre} actualizado`);
      },
      error: () => this.load(this.page()), // revierte el select a su valor real
    });
  }

  protected toggleActive(user: Usuario) {
    this.service.cambiarEstado(user.id, !user.activo).subscribe((updated) => {
      this.replace(updated);
      this.toast.success(updated.activo ? 'Usuario activado' : 'Usuario desactivado');
    });
  }

  protected openEdit(user: Usuario) {
    this.form.reset({ nombre: user.nombre, username: user.username, correo: user.correo });
    this.editing.set(user);
  }

  protected saveEdit(user: Usuario) {
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.saving.set(true);
    this.service.actualizar(user.id, this.form.getRawValue()).subscribe({
      next: (updated) => {
        this.replace(updated);
        this.toast.success('Usuario actualizado');
        this.saving.set(false);
        this.editing.set(null);
      },
      error: () => this.saving.set(false),
    });
  }

  private replace(updated: Usuario) {
    this.items.update((list) => list.map((u) => (u.id === updated.id ? updated : u)));
  }
}
