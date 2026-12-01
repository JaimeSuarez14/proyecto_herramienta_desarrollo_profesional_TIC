export type Rol = 'ADMIN' | 'TECNICO' | 'EMPLEADO';
export const ROLES: readonly Rol[] = ['EMPLEADO', 'TECNICO', 'ADMIN'];

export interface Usuario {
  id: number;
  nombre: string;
  username: string;
  correo: string;
  rol: Rol;
  activo: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegistroRequest {
  nombre: string;
  username: string;
  correo: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  tipo: string;
  expiracion: number;
  usuario: Usuario;
}

export interface ActualizarUsuarioRequest {
  nombre: string;
  username: string;
  correo: string;
}
