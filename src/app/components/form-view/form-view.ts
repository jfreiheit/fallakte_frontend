import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CaseService } from '../../services/case.service';
import { ATTACHMENT_DOC_TYPES, DocType } from '../../models/document.model';
import { KfzaForm } from '../kfza-form/kfza-form';
import { Attachments } from '../attachments/attachments';

@Component({
  selector: 'app-form-view',
  imports: [KfzaForm, Attachments, FormsModule],
  templateUrl: './form-view.html',
  styleUrl: './form-view.css',
})
export class FormView {
  protected readonly svc = inject(CaseService);

  /** Ob für den aktuellen Formulartyp Dokumente hochgeladen werden können */
  protected readonly showAttachments = computed(() =>
    ATTACHMENT_DOC_TYPES.includes(this.svc.formType() as DocType),
  );

  /** Auswahl der Teilnahmeoption im Anschreiben ('a' | 'b' | null) */
  protected readonly selectedOption = signal<'a' | 'b' | null>(null);

  /** Erfasste Formularfelder (werden beim Speichern persistiert) */
  protected payload: Record<string, unknown> = {};

  protected readonly today = new Date().toLocaleDateString('de-DE');

  /** Titel für die generischen Formulare */
  private readonly genericTitles: Record<string, string> = {
    massnahmen: 'Dokumentation Maßnahmen',
    beendigung: 'Beendigungsprotokoll',
    vereinbarung: 'Vereinbarung',
    datenschutz: 'Datenschutzerklärung',
  };

  protected readonly genericTitle = computed(
    () => this.genericTitles[this.svc.formType() ?? ''] ?? '',
  );

  constructor() {
    // Bei Wechsel des Formulartyps Eingaben zurücksetzen
    effect(() => {
      this.svc.formType();
      this.payload = {};
      this.selectedOption.set(null);
    });
  }

  protected selectOption(o: 'a' | 'b'): void {
    this.selectedOption.set(o);
  }

  protected async saved(): Promise<void> {
    const caseId = this.svc.formCaseId();
    const type = this.svc.formType();
    if (caseId === 0 || !type) {
      alert('Dies ist eine Vorlagen-Vorschau. Bitte öffnen Sie das Dokument aus einer konkreten Fallakte, um zu speichern.');
      return;
    }
    const data: Record<string, unknown> = { ...this.payload };
    if (type === 'anschreiben') data['teilnahmeoption'] = this.selectedOption();
    try {
      await this.svc.saveDocument(caseId, type as DocType, data);
      alert('Gespeichert.');
      this.svc.showList();
    } catch {
      alert('Speichern fehlgeschlagen. Läuft der API-Server?');
    }
  }
}
