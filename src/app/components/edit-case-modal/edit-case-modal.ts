import { Component, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CaseService, fehlerText } from '../../services/case.service';
import { BemStatus, INTERESSENVERTRETUNG_OPTIONS, STATUS_LABELS } from '../../models/case.model';

@Component({
  selector: 'app-edit-case-modal',
  templateUrl: './edit-case-modal.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './edit-case-modal.css',
})
export class EditCaseModal {
  protected readonly svc = inject(CaseService);

  protected readonly interessenvertretungOptions = INTERESSENVERTRETUNG_OPTIONS;
  protected readonly statusOptionen = (Object.keys(STATUS_LABELS) as BemStatus[]).map((s) => ({ s, label: STATUS_LABELS[s] }));

  protected readonly status = signal<BemStatus>('offen');
  /** Datum der BEM-Berechtigung als yyyy-mm-dd (für <input type="date">); leer, wenn unbekannt */
  protected readonly berechtigtSeit = signal('');
  /** Stand beim Öffnen: Das Datum wird nur gesendet, wenn es geändert wurde (Anzeige-String bleibt sonst unberührt) */
  private berechtigtSeitVorher = '';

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
      this.status.set(c.s);
      this.berechtigtSeitVorher = alsIsoDatum(c.d);
      this.berechtigtSeit.set(this.berechtigtSeitVorher);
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
        status: this.status(),
        ...(this.berechtigtSeit() !== this.berechtigtSeitVorher && this.berechtigtSeit()
          ? { berechtigtSeit: alsAnzeigeDatum(this.berechtigtSeit()) }
          : {}),
      });
      this.svc.closeEditModal();
    } catch (e) {
      alert(fehlerText(e, 'Die Änderungen konnten nicht gespeichert werden. Läuft der API-Server?'));
    } finally {
      this.saving.set(false);
    }
  }
}

/** „3.12.2026“ oder „03.12.2026“ → „2026-12-03“; unlesbar → '' */
export function alsIsoDatum(anzeige: string): string {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(anzeige.trim());
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}

/** „2026-12-03“ → „03.12.2026“ (wie beim Anlegen eines Falls) */
export function alsAnzeigeDatum(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}.${m}.${y}` : '';
}
