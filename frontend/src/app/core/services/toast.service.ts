import { Injectable, signal } from '@angular/core';
import { ToastMessage } from '../../models/duffle.models';

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<ToastMessage[]>([]);

  show(message: string, type: 'info' | 'success' | 'error' = 'info'): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, message, type }]);

    setTimeout(() => {
      this.toasts.update((list) => list.filter((t) => t.id !== id));
    }, 4000);
  }
}

