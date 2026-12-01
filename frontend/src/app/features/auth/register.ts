import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { errorMessage } from '../../core/utils/http-error';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const { password, confirm } = group.value as { password: string; confirm: string };
  return password === confirm ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div class="card w-full max-w-md p-8">
        <h1 class="text-2xl font-semibold text-slate-900">Crear cuenta</h1>
        <p class="mt-1 text-sm text-slate-500">Las cuentas nuevas se crean con rol EMPLEADO</p>

        <form class="mt-6 space-y-4" [formGroup]="form" (ngSubmit)="submit()">
          <div>
            <label class="field-label" for="nombre">Nombre completo</label>
            <input id="nombre" class="field-input" formControlName="nombre" />
            @if (form.controls.nombre.touched && form.controls.nombre.invalid) {
              <p class="field-error">El nombre es obligatorio (máx. 120 caracteres)</p>
            }
          </div>
          <div>
            <label class="field-label" for="username">Usuario</label>
            <input id="username" class="field-input" formControlName="username" autocomplete="username" />
            @if (form.controls.username.touched && form.controls.username.invalid) {
              <p class="field-error">Debe tener entre 4 y 50 caracteres</p>
            }
          </div>
          <div>
            <label class="field-label" for="correo">Correo</label>
            <input id="correo" type="email" class="field-input" formControlName="correo" autocomplete="email" />
            @if (form.controls.correo.touched && form.controls.correo.invalid) {
              <p class="field-error">Ingresa un correo válido</p>
            }
          </div>
          <div>
            <label class="field-label" for="password">Contraseña</label>
            <input id="password" type="password" class="field-input" formControlName="password" autocomplete="new-password" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="field-error">Debe tener entre 8 y 72 caracteres</p>
            }
          </div>
          <div>
            <label class="field-label" for="confirm">Confirmar contraseña</label>
            <input id="confirm" type="password" class="field-input" formControlName="confirm" autocomplete="new-password" />
            @if (form.controls.confirm.touched && form.hasError('mismatch')) {
              <p class="field-error">Las contraseñas no coinciden</p>
            }
          </div>

          @if (error()) {
            <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() }}</p>
          }

          <button type="submit" class="btn btn-primary w-full" [disabled]="loading()">
            {{ loading() ? 'Creando…' : 'Crear cuenta' }}
          </button>
        </form>

        <p class="mt-6 text-center text-sm text-slate-500">
          ¿Ya tienes cuenta?
          <a routerLink="/login" class="font-medium text-brand-600 hover:underline">Inicia sesión</a>
        </p>
      </div>
    </div>
  `,
})
export class Register {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group(
    {
      nombre: ['', [Validators.required, Validators.maxLength(120)]],
      username: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(50)]],
      correo: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  protected submit() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.loading.set(true);
    this.error.set(null);

    const { nombre, username, correo, password } = this.form.getRawValue();
    this.auth.register({ nombre, username, correo, password }).subscribe({
      next: () => {
        this.toast.success('Cuenta creada. Ya puedes iniciar sesión.');
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.error.set(errorMessage(err, 'No se pudo crear la cuenta'));
        this.loading.set(false);
      },
    });
  }
}
