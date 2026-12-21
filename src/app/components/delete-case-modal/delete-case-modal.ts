import { Component, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CaseService } from '../../services/case.service';

/** Sicherheitsabfrage vor dem endgültigen Löschen eines Falls (#26). */
@Component({
  selector: 'app-delete-case-modal',
  templateUrl: './delete-case-modal.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: '../edit-case-modal/edit-case-modal.css',
})
export class DeleteCaseModal {
  protected readonly svc = inject(CaseService);
  protected readonly loescht = signal(false);
  protected readonly fehler = signal(false);

  constructor() {
    // Bei jedem Öffnen den Zustand zurücksetzen
    effect(() => {
      if (this.svc.deleteModalOpen()) {
        this.loescht.set(false);
        this.fehler.set(false);
      }
    });
  }

  protected async loeschen(): Promise<void> {
    const c = this.svc.selectedCase();
    if (!c || this.loescht()) return;
    this.loescht.set(true);
    this.fehler.set(false);
    try {
      await this.svc.deleteCase(c.id);
      this.svc.closeDeleteModal();
    } catch {
      this.fehler.set(true);
    } finally {
      this.loescht.set(false);
    }
  }
}
