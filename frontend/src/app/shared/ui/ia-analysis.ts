import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AnalisisIa } from '../../core/models';
import { Badge } from './badge';

/**
 * Tarjeta reutilizable que muestra el resultado del análisis de IA.
 * Se usa tanto en el formulario de creación como en el detalle de la incidencia.
 */
@Component({
  selector: 'app-ia-analysis',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, DatePipe],
  template: `
    <section class="overflow-hidden rounded-xl border border-brand-100 bg-white">
      <header
        class="flex flex-wrap items-center justify-between gap-3 border-b border-brand-100 bg-brand-50/70 px-5 py-3"
      >
        <div class="flex items-center gap-3">
          <span
            class="flex size-9 items-center justify-center rounded-lg bg-brand-600 text-lg text-white"
            aria-hidden="true"
            >✦</span
          >
          <div>
            <h3 class="text-sm font-semibold text-slate-900">Análisis inteligente</h3>
            <p class="text-xs text-slate-500">
              Sugerencia generada por IA. Revísala antes de aplicarla.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <app-badge [value]="analisis().prioridadSugerida" kind="prioridad" />
          <span
            class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset"
            [class]="origenTone()"
            >{{ origenLabel() }}</span
          >
        </div>
      </header>

      <div class="space-y-5 p-5">
        @if (analisis().advertencia) {
          <p class="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-600/20">
            {{ analisis().advertencia }}
          </p>
        }

        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Categoría sugerida</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ analisis().categoriaSugerida }}</p>
          </div>
          <div>
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Prioridad sugerida</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ analisis().prioridadSugerida }}</p>
          </div>
          <div>
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Confianza</p>
            <div class="mt-2 flex items-center gap-2">
              <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div
                  class="h-2 rounded-full bg-brand-600 transition-all"
                  [style.width.%]="confianzaPct()"
                ></div>
              </div>
              <span class="text-xs font-medium text-slate-600">{{ confianzaPct() }}%</span>
            </div>
          </div>
        </div>

        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Resumen</p>
          <p class="mt-1 text-sm text-slate-700">{{ analisis().resumen }}</p>
        </div>

        @if (analisis().causaProbable) {
          <div>
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Causa probable</p>
            <p class="mt-1 text-sm text-slate-700">{{ analisis().causaProbable }}</p>
          </div>
        }

        <div>
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Recomendación inicial</p>
          <p class="mt-1 whitespace-pre-line text-sm text-slate-700">{{ analisis().recomendacion }}</p>
        </div>

        @if (analisis().pasosRecomendados.length > 0) {
          <div>
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Pasos sugeridos</p>
            <ol class="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
              @for (paso of analisis().pasosRecomendados; track $index) {
                <li>{{ paso }}</li>
              }
            </ol>
          </div>
        }

        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-400"
        >
          <span>{{ detalleOrigen() }}</span>
          @if (analisis().fechaCreacion) {
            <span>{{ analisis().fechaCreacion | date: 'dd/MM/yyyy HH:mm' }}</span>
          }
        </div>
      </div>
    </section>
  `,
})
export class IaAnalysis {
  readonly analisis = input.required<AnalisisIa>();

  protected readonly confianzaPct = computed(() =>
    Math.round(Math.max(0, Math.min(1, this.analisis().confianza ?? 0)) * 100),
  );

  protected readonly origenLabel = computed(() =>
    this.analisis().origen === 'OPENAI' ? 'OpenAI' : 'Respaldo local',
  );

  protected readonly origenTone = computed(() =>
    this.analisis().origen === 'OPENAI'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
      : 'bg-slate-100 text-slate-600 ring-slate-500/20',
  );

  protected readonly detalleOrigen = computed(() => {
    const a = this.analisis();
    const partes = [a.modelo, this.origenLabel()];
    if (a.latenciaMs != null) partes.push(`${a.latenciaMs} ms`);
    if (a.tokensEntrada != null && a.tokensSalida != null) {
      partes.push(`${a.tokensEntrada + a.tokensSalida} tokens`);
    }
    return partes.join(' · ');
  });
}
