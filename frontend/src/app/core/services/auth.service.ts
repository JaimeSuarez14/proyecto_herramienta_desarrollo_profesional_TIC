import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginRequest, LoginResponse, RegistroRequest, Rol, Usuario } from '../models';

interface Session {
  token: string;
  usuario: Usuario;
  /** Expiración en ms (epoch), leída del propio JWT. */
  expiresAt: number;
}

const STORAGE_KEY = 'incidencias.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = `${environment.apiUrl}/auth`;

  private readonly session = signal<Session | null>(this.restore());

  readonly user = computed(() => this.session()?.usuario ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);

  login(request: LoginRequest) {
    return this.http
      .post<LoginResponse>(`${this.api}/login`, request)
      .pipe(tap((res) => this.start(res)));
  }

  register(request: RegistroRequest) {
    return this.http.post<Usuario>(`${this.api}/registro`, request);
  }

  logout(redirect = true) {
    this.session.set(null);
    localStorage.removeItem(STORAGE_KEY);
    if (redirect) this.router.navigate(['/login']);
  }

  hasRole(...roles: Rol[]): boolean {
    const rol = this.user()?.rol;
    return !!rol && roles.includes(rol);
  }

  isExpired(): boolean {
    const s = this.session();
    return !s || s.expiresAt <= Date.now();
  }

  private start(res: LoginResponse) {
    const session: Session = {
      token: res.token,
      usuario: res.usuario,
      expiresAt: this.readExpiration(res.token) ?? Date.now() + res.expiracion,
    };
    this.session.set(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as Session;
      if (session.expiresAt <= Date.now()) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }

  private readExpiration(token: string): number | null {
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const { exp } = JSON.parse(atob(payload)) as { exp?: number };
      return exp ? exp * 1000 : null;
    } catch {
      return null;
    }
  }
}
