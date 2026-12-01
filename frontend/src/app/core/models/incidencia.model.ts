export const ESTADOS = ['PENDIENTE', 'ASIGNADA', 'EN_PROCESO', 'RESUELTA', 'CERRADA'] as const;
export type EstadoIncidencia = (typeof ESTADOS)[number];

export const PRIORIDADES = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;
export type PrioridadIncidencia = (typeof PRIORIDADES)[number];

export interface Incidencia {
  id: number;
  codigo: string;
  titulo: string;
  descripcion: string;
  estado: EstadoIncidencia;
  prioridad: PrioridadIncidencia;
  categoria: string;
  creador: string;
  fechaCreacion: string;
  fechaLimite: string | null;
  tecnicoAsignado: string;
}

export interface IncidenciaRequest {
  titulo: string;
  descripcion: string;
  categoriaId: number;
  prioridad: PrioridadIncidencia;
}

export interface CambioEstadoRequest {
  nuevoEstado: EstadoIncidencia;
  comentario?: string;
}

export interface ClasificacionRequest {
  categoriaId: number;
  prioridad: PrioridadIncidencia;
}

export interface Historial {
  fecha: string;
  estadoAnterior: EstadoIncidencia | null;
  estadoNuevo: EstadoIncidencia | null;
  actorTipo: 'USUARIO' | 'BOT' | 'SISTEMA';
  usuarioNombre: string;
  comentario: string | null;
}
