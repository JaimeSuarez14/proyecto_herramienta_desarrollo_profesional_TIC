import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="fixed inset-0 z-40 flex items-center justify-center p-4" role="dialog" aria-modal="true" [attr.aria-label]="title()">
      <div class="absolute inset-0 bg-slate-900/50" (click)="closed.emit()"></div>
      <div class="card relative z-10 w-full max-w-lg p-6 shadow-xl">
        <div class="mb-4 flex items-start justify-between gap-4">
          <h2 class="text-lg font-semibold text-slate-900">{{ title() }}</h2>
          <button type="button" class="text-slate-400 hover:text-slate-600" aria-label="Cerrar" (click)="closed.emit()">✕</button>
        </div>
        <ng-content />
      </div>
    </div>
  `,
})
export class Modal {
  readonly title = input.required<string>();
  readonly closed = output<void>();
}
