import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Notificacion, Page, normalizePage } from '../models';

@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  listarPorIncidencia(incidenciaId: number) {
    return this.http.get<Notificacion[]>(`${this.api}/incidencias/${incidenciaId}/notificaciones`);
  }

  listarRecientes(page = 0, size = 20) {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http
      .get<Page<Notificacion>>(`${this.api}/notificaciones`, { params })
      .pipe(map((raw) => normalizePage<Notificacion>(raw)));
  }

  contarNoLeidas() {
    return this.http.get<{ total: number }>(`${this.api}/notificaciones/no-leidas`);
  }

  marcarLeida(id: number) {
    return this.http.patch<Notificacion>(`${this.api}/notificaciones/${id}/leida`, null);
  }

  marcarTodasLeidas() {
    return this.http.patch<{ actualizadas: number }>(`${this.api}/notificaciones/leidas`, null);
  }
}
