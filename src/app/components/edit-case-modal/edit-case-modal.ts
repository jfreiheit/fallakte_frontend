import { Component, effect, inject, signal } from '@angular/core';
import { CaseService } from '../../services/case.service';
import { INTERESSENVERTRETUNG_OPTIONS } from '../../models/case.model';

@Component({
  selector: 'app-edit-case-modal',
  templateUrl: './edit-case-modal.html',
  styleUrl: './edit-case-modal.css',
})
export class EditCaseModal {
  protected readonly svc = inject(CaseService);

  protected readonly interessenvertretungOptions = INTERESSENVERTRETUNG_OPTIONS;

  protected readonly firma = signal('');
  protected readonly sektor = signal('');
  protected readonly vorname = signal('');
  protected readonly nachname = signal('');
  protected readonly abteilung = signal('');
  protected readonly email = signal('');
  protected readonly interessenvertretung = signal<string[]>([]);
  protected readonly saving = signal(false);

  constructor() {
    // Beim Öffnen mit den aktuellen Daten des ausgewählten Falls vorbefüllen
    effect(() => {
      if (!this.svc.editModalOpen()) return;
      const c = this.svc.selectedCase();
      if (!c) return;
      this.vorname.set(c.v);
      this.nachname.set(c.n);
      this.abteilung.set(c.ab);
      this.firma.set(c.firma);
      this.sektor.set(c.sektor);
      this.email.set(c.email);
      this.interessenvertretung.set(c.interessenvertretung);
    });
  }

  protected toggleInteressenvertretung(key: string): void {
    this.interessenvertretung.update((list) =>
      list.includes(key) ? list.filter((k) => k !== key) : [...list, key],
    );
  }

  protected async save(): Promise<void> {
    const c = this.svc.selectedCase();
    if (!c) return;
    const v = this.vorname().trim();
    const n = this.nachname().trim();
    if (!v || !n) {
      alert('Bitte Vorname und Nachname angeben.');
      return;
    }
    this.saving.set(true);
    try {
      await this.svc.updateCaseProfile(c.id, {
        vorname: v,
        nachname: n,
        abteilung: this.abteilung().trim(),
        firma: this.firma().trim(),
        sektor: this.sektor(),
        email: this.email().trim(),
        interessenvertretung: this.interessenvertretung(),
      });
      this.svc.closeEditModal();
    } catch {
      alert('Die Änderungen konnten nicht gespeichert werden. Läuft der API-Server?');
    } finally {
      this.saving.set(false);
    }
  }
}
