import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { BemCase, BemStatus } from '../models/case.model';
import { Attachment, DocType } from '../models/document.model';
import { Termin, TerminStatus } from '../models/termin.model';
import { ApiService, KfzaAssessment, KfzaMassnahme, KfzaPayload, NewCaseInput } from './api.service';
import { AuthService } from './auth.service';

export type ViewName = 'list' | 'form' | 'templates';

/** Platzhalter-Fall für ein neu anzulegendes Dokument (kein realer Fall gewählt) */
const PLACEHOLDER_CASE: BemCase = {
  id: 0, v: '[Vorname]', n: '[Nachname]', ab: '[Abteilung]',
  firma: '[Unternehmen]', d: '[Datum]', la: '', s: 'offen', sektor: '', email: '',
  interessenvertretung: [],
};

@Injectable({ providedIn: 'root' })
export class CaseService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly cases = signal<BemCase[]>([]);
  readonly loading = signal(false);

  constructor() {
    // Fälle laden sobald ein Fallmanager eingeloggt ist; bei Logout leeren
    effect(() => {
      if (this.auth.isFallmanager()) {
        this.reloadCases();
      } else {
        this.cases.set([]);
        this.selectedId.set(null);
      }
    });

    // Browser-Zurück-Taste innerhalb der App abfangen
    history.replaceState({ bemView: 'list' }, '');
    window.addEventListener('popstate', (e: PopStateEvent) => {
      const s = (e.state ?? {}) as { bemView?: string; caseId?: number };
      if (s.bemView === 'form') {
        this.view.set('form');
      } else if (s.bemView === 'templates') {
        this.view.set('templates');
      } else if (s.bemView === 'panel') {
        this.view.set('list');
        this.formType.set(null);
        if (s.caseId != null) this.selectedId.set(s.caseId);
      } else {
        // bemView === 'list' oder kein App-State → zur Liste zurückkehren
        this.view.set('list');
        this.formType.set(null);
        this.selectedId.set(null);
      }
    });
  }

  /** Fälle des eingeloggten Fallmanagers aus der Datenbank laden */
  reloadCases(): void {
    this.loading.set(true);
    this.api.getCases().subscribe({
      next: (list) => {
        this.cases.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  // Listen-/Filterzustand
  readonly filter = signal<BemStatus | null>(null);
  readonly companyFilter = signal<string | null>(null);
  readonly search = signal('');
  readonly selectedId = signal<number | null>(null);

  // Sichten und Formular
  readonly view = signal<ViewName>('list');
  readonly formType = signal<DocType | null>(null);
  readonly formCaseId = signal<number>(0);

  // Overlays
  readonly modalOpen = signal(false);
  readonly editModalOpen = signal(false);
  readonly deleteModalOpen = signal(false);
  readonly bannerVisible = signal(true);

  /** Nach Filter und Suche eingeschränkte Fälle */
  readonly filteredCases = computed(() => {
    const q = this.search().toLowerCase().trim();
    const f = this.filter();
    const c = this.companyFilter();
    return this.cases().filter((p) => {
      if (f && p.s !== f) return false;
      if (c && p.firma !== c) return false;
      if (q && !`${p.v} ${p.n}`.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  /** Anzahl der eigenen Fälle gesamt und je Status (unabhängig von Suche und Filtern) */
  readonly statusAnzahl = computed(() => zaehleFaelle(this.cases()));

  /** Unternehmen aller geladenen Fälle, alphabetisch sortiert (für Filter-Dropdown) */
  readonly companies = computed(() => {
    const set = new Set(this.cases().map((p) => p.firma).filter((f) => f));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'de'));
  });

  readonly selectedCase = computed(() =>
    this.cases().find((c) => c.id === this.selectedId()) ?? null,
  );

  /** Der Fall, für den gerade ein Formular geöffnet ist (oder Platzhalter) */
  readonly formCase = computed<BemCase>(() => {
    const id = this.formCaseId();
    if (id === 0) return PLACEHOLDER_CASE;
    return this.cases().find((c) => c.id === id) ?? PLACEHOLDER_CASE;
  });

  setFilter(s: BemStatus | null): void {
    this.filter.set(s);
  }

  setCompanyFilter(firma: string | null): void {
    this.companyFilter.set(firma);
  }

  selectCase(id: number): void {
    this.selectedId.set(id);
    history.replaceState({ bemView: 'panel', caseId: id }, '');
  }

  closePanel(): void {
    this.selectedId.set(null);
    history.replaceState({ bemView: 'list' }, '');
  }

  openForm(type: DocType, caseId: number): void {
    this.formType.set(type);
    this.formCaseId.set(caseId);
    this.view.set('form');
    history.pushState({ bemView: 'form' }, '');
  }

  showList(): void {
    this.view.set('list');
    this.formType.set(null);
    history.replaceState({ bemView: 'list' }, '');
  }

  showTemplates(): void {
    this.view.set('templates');
    history.pushState({ bemView: 'templates' }, '');
  }

  openModal(): void {
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  openEditModal(): void {
    this.editModalOpen.set(true);
  }

  closeEditModal(): void {
    this.editModalOpen.set(false);
  }

  openDeleteModal(): void {
    this.deleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    this.deleteModalOpen.set(false);
  }

  dismissBanner(): void {
    this.bannerVisible.set(false);
  }

  // --- Persistenz ---

  /** Neuen Fall in der DB anlegen und Liste aktualisieren */
  createCase(input: NewCaseInput): Promise<BemCase> {
    return new Promise((resolve, reject) => {
      this.api.createCase(input).subscribe({
        next: (created) => {
          this.cases.update((list) => [...list, created]);
          resolve(created);
        },
        error: reject,
      });
    });
  }

  /**
   * Fall endgültig löschen (samt Formularen, KFZA, Dokumenten und Terminen – erledigt das Backend) und aus der Liste
   * entfernen; die Fallakte schließt sich.
   */
  deleteCase(id: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.deleteCase(id).subscribe({
        next: () => {
          this.cases.update((list) => list.filter((c) => c.id !== id));
          if (this.selectedId() === id) this.closePanel();
          resolve();
        },
        error: reject,
      });
    });
  }

  /** Abgeschlossenen Fall wieder öffnen: Status „Aktiv“, danach wieder bearbeitbar (#36) */
  reopenCase(id: number): Promise<BemCase> {
    return this.updateCaseProfile(id, { status: 'aktiv' });
  }

  /** Profildaten eines bestehenden Falls aktualisieren */
  updateCaseProfile(id: number, patch: Partial<NewCaseInput>): Promise<BemCase> {
    return new Promise((resolve, reject) => {
      this.api.updateCase(id, patch).subscribe({
        next: (updated) => {
          this.cases.update((list) => list.map((c) => (c.id === id ? updated : c)));
          resolve(updated);
        },
        error: reject,
      });
    });
  }

  /** Ein Formular/Dokument speichern */
  saveDocument(caseId: number, type: DocType, payload: Record<string, unknown>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.saveDocument(caseId, type, payload).subscribe({
        next: () => resolve(),
        error: reject,
      });
    });
  }

  /** Zuletzt gespeicherten Stand eines Formulars laden (oder null, falls noch keiner existiert) */
  loadLatestDocument(caseId: number, type: DocType): Promise<Record<string, unknown> | null> {
    return new Promise((resolve, reject) => {
      this.api.getDocuments(caseId).subscribe({
        // Backend liefert bereits nach updatedAt absteigend sortiert
        next: (docs) => resolve(docs.find((d) => d.type === type)?.payload ?? null),
        error: reject,
      });
    });
  }

  /** Eine KFZA-Auswertung speichern */
  saveKfza(caseId: number, data: KfzaPayload): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.saveKfza(caseId, data).subscribe({
        next: () => resolve(),
        error: reject,
      });
    });
  }

  /** Alle KFZA-Auswertungen eines Falls laden (neueste zuerst) */
  loadKfza(caseId: number): Promise<KfzaAssessment[]> {
    return new Promise((resolve, reject) => {
      this.api.getKfza(caseId).subscribe({ next: resolve, error: reject });
    });
  }

  /** KFZA-Entwurf laden (null, wenn es keinen gibt) */
  loadKfzaEntwurf(caseId: number): Promise<KfzaAssessment | null> {
    return new Promise((resolve, reject) => {
      this.api.getKfzaEntwurf(caseId).subscribe({ next: (e) => resolve(e ?? null), error: reject });
    });
  }

  /** KFZA-Entwurf speichern (anlegen oder ersetzen) */
  saveKfzaEntwurf(caseId: number, data: KfzaPayload): Promise<KfzaAssessment> {
    return new Promise((resolve, reject) => {
      this.api.putKfzaEntwurf(caseId, data).subscribe({ next: resolve, error: reject });
    });
  }

  /** KFZA-Entwurf verwerfen */
  discardKfzaEntwurf(caseId: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.deleteKfzaEntwurf(caseId).subscribe({ next: () => resolve(), error: reject });
    });
  }

  /** Vereinbarte Maßnahmen einer gespeicherten KFZA-Auswertung ersetzen */
  saveKfzaMassnahmen(caseId: number, id: number, massnahmen: Record<string, KfzaMassnahme>): Promise<KfzaAssessment> {
    return new Promise((resolve, reject) => {
      this.api.patchKfzaMassnahmen(caseId, id, massnahmen).subscribe({ next: resolve, error: reject });
    });
  }

  /** Hochgeladene Dokumente eines BEM-Schritts abrufen */
  listAttachments(caseId: number, docType: DocType): Promise<Attachment[]> {
    return new Promise((resolve, reject) => {
      this.api.getAttachments(caseId, docType).subscribe({
        next: resolve,
        error: reject,
      });
    });
  }

  /** Ein Dokument (Word/PDF) zu einem BEM-Schritt hochladen */
  uploadAttachment(caseId: number, docType: DocType, file: File): Promise<Attachment> {
    return new Promise((resolve, reject) => {
      this.api.uploadAttachment(caseId, docType, file).subscribe({
        next: resolve,
        error: reject,
      });
    });
  }

  /** Ein hochgeladenes Dokument herunterladen (liefert Blob zum Speichern im Browser) */
  downloadAttachment(caseId: number, id: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
      this.api.downloadAttachment(caseId, id).subscribe({
        next: resolve,
        error: reject,
      });
    });
  }

  /** Ein hochgeladenes Dokument löschen */
  deleteAttachment(caseId: number, id: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.deleteAttachment(caseId, id).subscribe({
        next: () => resolve(),
        error: reject,
      });
    });
  }

  /** Alle Termine eines Falls abrufen (Bereich "Status und Planung") */
  listTermine(caseId: number): Promise<Termin[]> {
    return new Promise((resolve, reject) => {
      this.api.getTermine(caseId).subscribe({
        next: resolve,
        error: reject,
      });
    });
  }

  /** Einen neuen Termin zu einem BEM-Schritt anlegen */
  createTermin(
    caseId: number,
    input: { docType: DocType; datum: string; status: TerminStatus; notiz: string },
  ): Promise<Termin> {
    return new Promise((resolve, reject) => {
      this.api.createTermin(caseId, input).subscribe({
        next: resolve,
        error: reject,
      });
    });
  }

  /** Einen bestehenden Termin aktualisieren */
  updateTermin(
    caseId: number,
    id: number,
    patch: Partial<{ datum: string; status: TerminStatus; notiz: string }>,
  ): Promise<Termin> {
    return new Promise((resolve, reject) => {
      this.api.updateTermin(caseId, id, patch).subscribe({
        next: resolve,
        error: reject,
      });
    });
  }

  /** Einen Termin löschen */
  deleteTermin(caseId: number, id: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.deleteTermin(caseId, id).subscribe({
        next: () => resolve(),
        error: reject,
      });
    });
  }
}

/** Fälle gesamt und je Status zählen (Kacheln über der Liste, Status-Filter der Seitenleiste). */
export function zaehleFaelle(faelle: readonly BemCase[]): { gesamt: number } & Record<BemStatus, number> {
  const anzahl = { gesamt: faelle.length, aktiv: 0, offen: 0, ausstehend: 0, abgeschlossen: 0 };
  for (const f of faelle) {
    if (f.s in anzahl) anzahl[f.s] += 1;
  }
  return anzahl;
}

/** Ein abgeschlossener Fall ist nur lesbar (#36, Backend ADR 0008). */
export function istAbgeschlossen(c: Pick<BemCase, 's'> | null | undefined): boolean {
  return c?.s === 'abgeschlossen';
}

/** Meldung, wenn der Server das Schreiben ablehnt, weil der Fall abgeschlossen ist (409). */
export const NUR_LESEN_MELDUNG = 'Der Fall ist abgeschlossen und kann nur gelesen werden.';

/** Fehlertext für eine fehlgeschlagene Änderung: bei 409 der Hinweis auf den abgeschlossenen Fall, sonst `sonst`. */
export function fehlerText(fehler: unknown, sonst: string): string {
  return (fehler as { status?: number } | null)?.status === 409 ? NUR_LESEN_MELDUNG : sonst;
}
