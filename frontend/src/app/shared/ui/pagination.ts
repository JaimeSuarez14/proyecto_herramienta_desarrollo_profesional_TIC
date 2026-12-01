import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalPages() > 1) {
      <nav class="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm" aria-label="Paginación">
        <p class="text-slate-500">
          Página <span class="font-medium text-slate-700">{{ page() + 1 }}</span> de
          {{ totalPages() }} · {{ totalElements() }} registros
        </p>
        <div class="flex gap-2">
          <button type="button" class="btn btn-secondary" [disabled]="page() === 0" (click)="pageChange.emit(page() - 1)">
            Anterior
          </button>
          <button type="button" class="btn btn-secondary" [disabled]="isLast()" (click)="pageChange.emit(page() + 1)">
            Siguiente
          </button>
        </div>
      </nav>
    }
  `,
})
export class Pagination {
  /** Página actual (base 0, como Spring). */
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly totalElements = input(0);
  readonly pageChange = output<number>();

  protected readonly isLast = computed(() => this.page() >= this.totalPages() - 1);
}
