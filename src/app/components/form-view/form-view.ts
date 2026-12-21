import { ChangeDetectorRef, Component, computed, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CaseService, fehlerText, istAbgeschlossen } from '../../services/case.service';
import { ATTACHMENT_DOC_TYPES, DocType } from '../../models/document.model';
import { KfzaForm } from '../kfza-form/kfza-form';
import { Attachments } from '../attachments/attachments';

@Component({
  selector: 'app-form-view',
  imports: [KfzaForm, Attachments, FormsModule],
  templateUrl: './form-view.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './form-view.css',
})
export class FormView {
  protected readonly svc = inject(CaseService);
  private readonly cdr = inject(ChangeDetectorRef);

  /** Ob für den aktuellen Formulartyp Dokumente hochgeladen werden können */
  protected readonly showAttachments = computed(() =>
    ATTACHMENT_DOC_TYPES.includes(this.svc.formType() as DocType),
  );

  /** Abgeschlossener Fall: Formulare nur lesen (#36) */
  protected readonly nurLesen = computed(() => istAbgeschlossen(this.svc.formCase()));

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
    // Bei Wechsel des Formulartyps Eingaben zurücksetzen und zuletzt gespeicherten Stand laden
    effect(() => {
      const caseId = this.svc.formCaseId();
      const type = this.svc.formType();
      this.payload = {};
      this.selectedOption.set(null);
      if (caseId === 0 || !type) return;
      this.svc.loadLatestDocument(caseId, type).then((saved) => {
        if (!saved) return;
        // Zuweisung in einem eigenen Makrotask: Die App läuft zoneless, und die
        // HTTP-Antwort selbst löst bereits einen Change-Detection-Durchlauf aus
        // (Angulars PendingTasks-Tracking für HttpClient). Eine synchrone
        // Zuweisung hier würde Angulars checkNoChanges-Prüfung genau dieses
        // Durchlaufs stören (NG0100). setTimeout verschiebt sie in einen neuen
        // Durchlauf, den markForCheck() anschließend explizit anstößt – nötig,
        // weil `payload` (anders als selectedOption) kein Signal ist.
        setTimeout(() => {
          // Nur übernehmen, wenn Formular in der Zwischenzeit nicht gewechselt wurde
          if (this.svc.formCaseId() !== caseId || this.svc.formType() !== type) return;
          this.payload = { ...saved };
          if (type === 'anschreiben' && (saved['teilnahmeoption'] === 'a' || saved['teilnahmeoption'] === 'b')) {
            this.selectedOption.set(saved['teilnahmeoption']);
          }
          this.cdr.markForCheck();
        });
      });
    });
  }

  protected selectOption(o: 'a' | 'b'): void {
    if (this.nurLesen()) return;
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
    } catch (e) {
      alert(fehlerText(e, 'Speichern fehlgeschlagen. Läuft der API-Server?'));
    }
  }
}
