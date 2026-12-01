import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AnalisisIa, AnalisisIaRequest, IaEstado } from '../models';

@Injectable({ providedIn: 'root' })
export class IaService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/ia`;
  private readonly incidenciasApi = `${environment.apiUrl}/incidencias`;

  /** Analiza una descripción sin persistirla (previsualización del formulario). */
  analizar(request: AnalisisIaRequest) {
    return this.http.post<AnalisisIa>(`${this.api}/analizar`, request);
  }

  estado() {
    return this.http.get<IaEstado>(`${this.api}/estado`);
  }

  /** Genera y guarda un análisis para una incidencia existente. */
  analizarIncidencia(id: number) {
    return this.http.post<AnalisisIa>(`${this.incidenciasApi}/${id}/analisis-ia`, null);
  }

  /** Devuelve el último análisis guardado o null (204) si aún no existe. */
  obtenerAnalisis(id: number) {
    return this.http.get<AnalisisIa | null>(`${this.incidenciasApi}/${id}/analisis-ia`);
  }
}
