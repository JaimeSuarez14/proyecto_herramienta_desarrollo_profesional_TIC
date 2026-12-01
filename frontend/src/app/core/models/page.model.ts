export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

/** Spring puede serializar Page directo o con metadatos anidados en `page` (VIA_DTO). Soportamos ambos. */
interface RawPage<T> {
  content?: T[];
  totalElements?: number;
  totalPages?: number;
  number?: number;
  size?: number;
  page?: { totalElements?: number; totalPages?: number; number?: number; size?: number };
}

export function normalizePage<T>(raw: RawPage<T>): Page<T> {
  const meta = raw.page ?? raw;
  return {
    content: raw.content ?? [],
    totalElements: meta.totalElements ?? 0,
    totalPages: meta.totalPages ?? 0,
    number: meta.number ?? 0,
    size: meta.size ?? 0,
  };
}
