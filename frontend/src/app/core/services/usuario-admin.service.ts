import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ActualizarUsuarioRequest, Page, Rol, Usuario, normalizePage } from '../models';

@Injectable({ providedIn: 'root' })
export class UsuarioAdminService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/admin/usuarios`;

  listar(q = '', page = 0, size = 10) {
    const params = new HttpParams().set('q', q).set('page', page).set('size', size);
    return this.http
      .get<Page<Usuario>>(this.api, { params })
      .pipe(map((raw) => normalizePage<Usuario>(raw)));
  }

  actualizar(id: number, request: ActualizarUsuarioRequest) {
    return this.http.put<Usuario>(`${this.api}/${id}`, request);
  }

  cambiarEstado(id: number, activo: boolean) {
    return this.http.patch<Usuario>(`${this.api}/${id}/estado`, { activo });
  }

  cambiarRol(id: number, rol: Rol) {
    return this.http.patch<Usuario>(`${this.api}/${id}/rol`, { rol });
  }
}
