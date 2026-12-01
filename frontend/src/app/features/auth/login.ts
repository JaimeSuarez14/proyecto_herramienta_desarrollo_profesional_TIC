import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { errorMessage } from '../../core/utils/http-error';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div class="card w-full max-w-sm p-8">
        <h1 class="text-xl text-blue-800 text-center mb-4 font-bold ">Sistema de Incidencia Inteligente</h1>
        <h1 class="text-xl font-semibold text-slate-900">Iniciar sesión</h1>
        <p class="mt-1 text-sm text-slate-500">Accede al sistema de incidencias</p>

        <form class="mt-6 space-y-4" [formGroup]="form" (ngSubmit)="submit()">
          <div>
            <label class="field-label" for="username">Usuario</label>
            <input id="username" class="field-input" formControlName="username" autocomplete="username" />
            @if (form.controls.username.touched && form.controls.username.invalid) {
              <p class="field-error">El usuario es obligatorio</p>
            }
          </div>
          <div>
            <label class="field-label" for="password">Contraseña</label>
            <input id="password" type="password" class="field-input" formControlName="password" autocomplete="current-password" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="field-error">La contraseña es obligatoria</p>
            }
          </div>

          @if (error()) {
            <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() }}</p>
          }

          <button type="submit" class="btn btn-primary w-full" [disabled]="loading()">
            {{ loading() ? 'Ingresando…' : 'Ingresar' }}
          </button>
        </form>

        <p class="mt-6 text-center text-sm text-slate-500">
          ¿No tienes cuenta?
          <a routerLink="/registro" class="font-medium text-brand-600 hover:underline">Regístrate</a>
        </p>
      </div>
    </div>
  `,
})
export class Login {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Se enlaza desde ?returnUrl= gracias a withComponentInputBinding(). */
  readonly returnUrl = input<string>();

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    username: ['', Validators.required],
    password: ['', [Validators.required, Validators.maxLength(72)]],
  });

  protected submit() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.returnUrl() || '/incidencias'),
      error: (err) => {
        this.error.set(errorMessage(err, 'No se pudo iniciar sesión'));
        this.loading.set(false);
      },
    });
  }
}
