import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { errorMessage } from '../utils/http-error';

/**
 * Manejo global de errores HTTP. Login/registro muestran su error en línea,
 * así que aquí se omiten para no duplicar mensajes.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const toast = inject(ToastService);
  const isAuthCall = req.url.includes('/auth/login') || req.url.includes('/auth/registro');

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (isAuthCall) return throwError(() => err);

      // El backend responde 403 (no 401) cuando el token falta o expiró.
      const sessionLost = err.status === 401 || (err.status === 403 && auth.isExpired());
      if (sessionLost) {
        auth.logout();
        toast.info('Tu sesión expiró. Inicia sesión nuevamente.');
      } else if (err.status === 403) {
        toast.error('No tienes permisos para realizar esta acción');
      } else {
        toast.error(errorMessage(err));
      }
      return throwError(() => err);
    }),
  );
};
