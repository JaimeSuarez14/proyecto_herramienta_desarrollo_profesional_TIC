import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

const PUBLIC_PATHS = ['/auth/login', '/auth/registro'];

/** Agrega el JWT a las peticiones hacia la API (excepto login/registro). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  const isApi = req.url.startsWith(environment.apiUrl);
  const isPublic = PUBLIC_PATHS.some((p) => req.url.includes(p));

  if (!token || !isApi || isPublic) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
