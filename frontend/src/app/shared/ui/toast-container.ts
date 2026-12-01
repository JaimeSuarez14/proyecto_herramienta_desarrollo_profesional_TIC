import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pointer-events-none fixed right-4 top-4 z-50 flex w-80 flex-col gap-2" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div
          class="pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg"
          [class]="
            t.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : t.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-sky-200 bg-sky-50 text-sky-800'
          "
          role="status"
        >
          <span class="flex-1">{{ t.message }}</span>
          <button type="button" class="opacity-60 hover:opacity-100" aria-label="Cerrar" (click)="toast.dismiss(t.id)">✕</button>
        </div>
      }
    </div>
  `,
})
export class ToastContainer {
  protected readonly toast = inject(ToastService);
}
