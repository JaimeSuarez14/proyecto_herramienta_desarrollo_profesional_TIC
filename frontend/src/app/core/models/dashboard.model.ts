export interface Conteo {
  clave: string;
  total: number;
}

export interface IncidenciaVencida {
  id: number;
  codigo: string;
  titulo: string;
  estado: string;
  prioridad: string;
  categoria: string;
  tecnico: string;
  fechaLimite: string;
  horasVencidas: number;
}

export interface DashboardResumen {
  totalIncidencias: number;
  abiertas: number;
  resueltas: number;
  vencidas: number;
  sinAsignar: number;
  tiempoMedioResolucionHoras: number;
  tasaResolucion: number;
  analisisIa: number;
  analisisOpenAi: number;
  analisisHeuristicos: number;
  notificaciones: number;
  notificacionesNoLeidas: number;
  porEstado: Conteo[];
  porPrioridad: Conteo[];
  porCategoria: Conteo[];
  vencidasRecientes: IncidenciaVencida[];
}
