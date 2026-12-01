import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CambioEstadoRequest,
  ClasificacionRequest,
  Historial,
  Incidencia,
  IncidenciaRequest,
  Page,
  normalizePage,
} from '../models';

@Injectable({ providedIn: 'root' })
export class IncidenciaService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/incidencias`;

  listar(page = 0, size = 10) {
    const params = new HttpParams()
      .set('page', page)
      .set('size', size)
      .set('sort', 'fechaCreacion,desc');
    return this.http
      .get<Page<Incidencia>>(this.api, { params })
      .pipe(map((raw) => normalizePage<Incidencia>(raw)));
  }

  obtener(id: number) {
    return this.http.get<Incidencia>(`${this.api}/${id}`);
  }

  crear(request: IncidenciaRequest) {
    return this.http.post<unknown>(this.api, request);
  }

  asignarTecnico(id: number, tecnicoId: number) {
    return this.http.patch<void>(`${this.api}/${id}/asignar/${tecnicoId}`, null);
  }

  cambiarEstado(id: number, request: CambioEstadoRequest) {
    return this.http.patch<Incidencia>(`${this.api}/${id}/estado`, request);
  }

  actualizarClasificacion(id: number, request: ClasificacionRequest) {
    return this.http.patch<Incidencia>(`${this.api}/${id}/clasificacion`, request);
  }

  historial(id: number) {
    return this.http.get<Historial[]>(`${this.api}/${id}/historial`);
  }
}
