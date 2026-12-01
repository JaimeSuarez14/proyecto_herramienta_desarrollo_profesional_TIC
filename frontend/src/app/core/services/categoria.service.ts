import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Categoria, CategoriaRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class CategoriaService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/categorias`;

  listar(soloActivas = false) {
    const params = new HttpParams().set('soloActivas', soloActivas);
    return this.http.get<Categoria[]>(this.api, { params });
  }

  crear(request: CategoriaRequest) {
    return this.http.post<Categoria>(this.api, request);
  }

  actualizar(id: number, request: CategoriaRequest) {
    return this.http.put<Categoria>(`${this.api}/${id}`, request);
  }

  eliminar(id: number) {
    return this.http.delete<void>(`${this.api}/${id}`);
  }
}
