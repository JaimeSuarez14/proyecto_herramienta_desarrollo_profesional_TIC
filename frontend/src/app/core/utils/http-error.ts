import { HttpErrorResponse } from '@angular/common/http';

/** Extrae un mensaje legible de las respuestas de error del backend ({ mensaje }). */
export function errorMessage(err: unknown, fallback = 'Ocurrió un error inesperado'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No se pudo conectar con el servidor';
    const body = err.error as { mensaje?: string; message?: string } | null;
    return body?.mensaje ?? body?.message ?? fallback;
  }
  return fallback;
}
