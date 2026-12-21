import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CaseService } from '../../services/case.service';
import { INTERESSENVERTRETUNG_OPTIONS } from '../../models/case.model';

@Component({
  selector: 'app-new-case-modal',
  templateUrl: './new-case-modal.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './new-case-modal.css',
})
export class NewCaseModal {
  protected readonly svc = inject(CaseService);

  protected readonly interessenvertretungOptions = INTERESSENVERTRETUNG_OPTIONS;

  protected readonly firma = signal('');
  protected readonly sektor = signal('');
  protected readonly vorname = signal('');
  protected readonly nachname = signal('');
  protected readonly abteilung = signal('');
  protected readonly datum = signal('');
  protected readonly email = signal('');
  protected readonly interessenvertretung = signal<string[]>([]);
  protected readonly saving = signal(false);

  protected toggleInteressenvertretung(key: string): void {
    this.interessenvertretung.update((list) =>
      list.includes(key) ? list.filter((k) => k !== key) : [...list, key],
    );
  }

  /** ISO-Datum (yyyy-mm-tt) in Anzeigeformat tt.mm.jjjj umwandeln */
  private formatDate(iso: string): string {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return y && m && d ? `${d}.${m}.${y}` : '';
  }

  protected async createCase(): Promise<void> {
    const v = this.vorname().trim();
    const n = this.nachname().trim();
    if (!v || !n) {
      alert('Bitte Vorname und Nachname angeben.');
      return;
    }
    this.saving.set(true);
    try {
      await this.svc.createCase({
        vorname: v,
        nachname: n,
        abteilung: this.abteilung().trim(),
        firma: this.firma().trim(),
        sektor: this.sektor(),
        email: this.email().trim(),
        berechtigtSeit: this.formatDate(this.datum()),
        interessenvertretung: this.interessenvertretung(),
      });
      this.reset();
      this.svc.closeModal();
      this.svc.dismissBanner();
    } catch {
      alert('Der Fall konnte nicht angelegt werden. Läuft der API-Server?');
    } finally {
      this.saving.set(false);
    }
  }

  private reset(): void {
    this.firma.set('');
    this.sektor.set('');
    this.vorname.set('');
    this.nachname.set('');
    this.abteilung.set('');
    this.datum.set('');
    this.email.set('');
    this.interessenvertretung.set([]);
  }
}
