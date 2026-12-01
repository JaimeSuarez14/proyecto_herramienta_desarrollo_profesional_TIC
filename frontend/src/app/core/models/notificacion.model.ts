export const TIPOS_NOTIFICACION = [
  'VENCIMIENTO',
  'POR_VENCER',
  'PENDIENTE',
  'RECORDATORIO',
  'REPORTE',
] as const;
export type TipoNotificacion = (typeof TIPOS_NOTIFICACION)[number];

export type CanalNotificacion = 'SISTEMA' | 'EMAIL';

export const NOTIFICACION_LABELS: Record<TipoNotificacion, string> = {
  VENCIMIENTO: 'Vencida',
  POR_VENCER: 'Por vencer',
  PENDIENTE: 'Sin técnico',
  RECORDATORIO: 'Recordatorio',
  REPORTE: 'Reporte',
};

export const NOTIFICACION_TONES: Record<TipoNotificacion, string> = {
  VENCIMIENTO: 'bg-red-50 text-red-700 ring-red-600/20',
  POR_VENCER: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  PENDIENTE: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  RECORDATORIO: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  REPORTE: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

/** Alerta generada por el bot RPA o por el sistema. */
export interface Notificacion {
  id: number;
  incidenciaId: number;
  incidenciaCodigo: string;
  destinatarioId: number | null;
  destinatarioNombre: string | null;
  tipo: TipoNotificacion;
  canal: CanalNotificacion;
  mensaje: string;
  leida: boolean;
  fechaCreacion: string;
}
