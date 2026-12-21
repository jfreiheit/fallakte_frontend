import { Component, effect, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { CaseService, fehlerText } from '../../services/case.service';
import { DocType } from '../../models/document.model';
import { TERMIN_STATUS_LABELS, TERMIN_STEPS, Termin, TerminStatus } from '../../models/termin.model';

interface Draft {
  /** null = neuer Termin, sonst Id des bearbeiteten Termins */
  id: number | null;
  docType: DocType;
  /** yyyy-mm-dd, passend zu <input type="date"> */
  datum: string;
  status: TerminStatus;
  notiz: string;
}

@Component({
  selector: 'app-status-planung',
  templateUrl: './status-planung.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './status-planung.css',
})
export class StatusPlanung {
  readonly caseId = input.required<number>();
  /** Abgeschlossener Fall: Termine nur anzeigen (#36) */
  readonly nurLesen = input(false);

  private readonly svc = inject(CaseService);

  protected readonly steps = TERMIN_STEPS;
  protected readonly statusLabels = TERMIN_STATUS_LABELS;

  protected readonly termine = signal<Termin[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly draft = signal<Draft | null>(null);

  constructor() {
    // Bei Wechsel des Falls die Terminliste neu laden
    effect(() => {
      const id = this.caseId();
      this.reload(id);
    });
  }

  private reload(caseId: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.draft.set(null);
    this.svc
      .listTermine(caseId)
      .then((list) => this.termine.set(list))
      .catch(() => this.error.set('Termine konnten nicht geladen werden.'))
      .finally(() => this.loading.set(false));
  }

  protected terminesFor(type: DocType): Termin[] {
    return this.termine()
      .filter((t) => t.docType === type)
      .sort((a, b) => a.datum.localeCompare(b.datum));
  }

  protected isDraftFor(type: DocType, id: number | null): boolean {
    const d = this.draft();
    return d !== null && d.docType === type && d.id === id;
  }

  protected startAdd(type: DocType): void {
    this.draft.set({ id: null, docType: type, datum: '', status: 'geplant', notiz: '' });
  }

  protected startEdit(t: Termin): void {
    this.draft.set({
      id: t.id,
      docType: t.docType,
      datum: t.datum.slice(0, 10),
      status: t.status,
      notiz: t.notiz,
    });
  }

  protected cancelDraft(): void {
    this.draft.set(null);
  }

  protected updateDraft(patch: Partial<Draft>): void {
    this.draft.update((d) => (d ? { ...d, ...patch } : d));
  }

  protected async saveDraft(): Promise<void> {
    const d = this.draft();
    if (!d) return;
    if (!d.datum) {
      alert('Bitte ein Datum angeben.');
      return;
    }
    this.saving.set(true);
    try {
      if (d.id === null) {
        const created = await this.svc.createTermin(this.caseId(), {
          docType: d.docType,
          datum: d.datum,
          status: d.status,
          notiz: d.notiz.trim(),
        });
        this.termine.update((list) => [...list, created]);
      } else {
        const updated = await this.svc.updateTermin(this.caseId(), d.id, {
          datum: d.datum,
          status: d.status,
          notiz: d.notiz.trim(),
        });
        this.termine.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
      }
      this.draft.set(null);
    } catch (e) {
      alert(fehlerText(e, 'Termin konnte nicht gespeichert werden. Läuft der API-Server?'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(t: Termin): Promise<void> {
    if (!confirm('Diesen Termin wirklich löschen?')) return;
    try {
      await this.svc.deleteTermin(this.caseId(), t.id);
      this.termine.update((list) => list.filter((x) => x.id !== t.id));
    } catch (e) {
      alert(fehlerText(e, 'Termin konnte nicht gelöscht werden.'));
    }
  }

  protected formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
}
