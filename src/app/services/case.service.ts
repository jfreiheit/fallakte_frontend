import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { BemCase, BemStatus } from '../models/case.model';
import { DocType } from '../models/document.model';
import { ApiService, KfzaPayload, NewCaseInput } from './api.service';
import { AuthService } from './auth.service';

export type ViewName = 'list' | 'form' | 'templates';

/** Platzhalter-Fall für ein neu anzulegendes Dokument (kein realer Fall gewählt) */
const PLACEHOLDER_CASE: BemCase = {
  id: 0, v: '[Vorname]', n: '[Nachname]', ab: '[Abteilung]',
  firma: '[Unternehmen]', d: '[Datum]', la: '', s: 'offen', sektor: '',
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
  readonly search = signal('');
  readonly selectedId = signal<number | null>(null);

  // Sichten und Formular
  readonly view = signal<ViewName>('list');
  readonly formType = signal<DocType | null>(null);
  readonly formCaseId = signal<number>(0);

  // Overlays
  readonly modalOpen = signal(false);
  readonly bannerVisible = signal(true);

  /** Nach Filter und Suche eingeschränkte Fälle */
  readonly filteredCases = computed(() => {
    const q = this.search().toLowerCase().trim();
    const f = this.filter();
    return this.cases().filter((p) => {
      if (f && p.s !== f) return false;
      if (q && !`${p.v} ${p.n}`.toLowerCase().includes(q)) return false;
      return true;
    });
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

  /** Ein Formular/Dokument speichern */
  saveDocument(caseId: number, type: DocType, payload: Record<string, unknown>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.saveDocument(caseId, type, payload).subscribe({
        next: () => resolve(),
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
}
