import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

type BadgeKind = 'estado' | 'prioridad';

const TONES: Record<BadgeKind, Record<string, string>> = {
  estado: {
    PENDIENTE: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    ASIGNADA: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    EN_PROCESO: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    RESUELTA: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    CERRADA: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  },
  prioridad: {
    BAJA: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    MEDIA: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    ALTA: 'bg-orange-50 text-orange-700 ring-orange-600/20',
    CRITICA: 'bg-red-50 text-red-700 ring-red-600/20',
  },
};

@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset"
    [class]="tone()"
    >{{ label() }}</span
  >`,
})
export class Badge {
  readonly value = input.required<string>();
  readonly kind = input<BadgeKind>('estado');

  protected readonly label = computed(() => this.value().replace('_', ' '));
  protected readonly tone = computed(
    () => TONES[this.kind()][this.value()] ?? 'bg-slate-100 text-slate-600 ring-slate-500/20',
  );
}
