import type { PrioridadIncidencia } from './incidencia.model';

export type OrigenAnalisis = 'OPENAI' | 'HEURISTICO';

/** Resultado del módulo de IA (OpenAI o clasificador local de respaldo). */
export interface AnalisisIa {
  id: number | null;
  incidenciaId: number | null;
  categoriaSugerida: string;
  categoriaId: number | null;
  prioridadSugerida: PrioridadIncidencia;
  resumen: string;
  causaProbable: string | null;
  recomendacion: string;
  pasosRecomendados: string[];
  confianza: number;
  modelo: string;
  origen: OrigenAnalisis;
  tokensEntrada: number | null;
  tokensSalida: number | null;
  latenciaMs: number | null;
  advertencia: string | null;
  fechaCreacion: string | null;
}

export interface AnalisisIaRequest {
  titulo: string;
  descripcion: string;
  categoriaId?: number | null;
}

export interface IaEstado {
  disponible: boolean;
  modelo: string;
  modo: 'OPENAI' | 'HEURISTICO';
  fallbackHabilitado: boolean;
}
