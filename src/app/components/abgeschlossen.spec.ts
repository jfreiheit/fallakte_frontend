import { TestBed, ComponentFixture } from '@angular/core/testing';
import { Type, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { CaseService, fehlerText, NUR_LESEN_MELDUNG } from '../services/case.service';
import { ApiService, NewCaseInput } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { BemCase, BemStatus } from '../models/case.model';
import { EditCaseModal, alsAnzeigeDatum, alsIsoDatum } from './edit-case-modal/edit-case-modal';
import { DetailPanel } from './detail-panel/detail-panel';
import { FormView } from './form-view/form-view';

const fall = (id: number, s: BemStatus, d = '3.12.2026'): BemCase => ({
  id, v: 'Demo', n: 'Fall' + id, s, d, la: 'gestern', ab: 'Lager', firma: 'Muster GmbH', sektor: '', email: '',
  interessenvertretung: [],
});

describe('Status ändern und abgeschlossene Fälle (#36)', () => {
  let svc: CaseService;
  let updateCase: ReturnType<typeof vi.fn>;
  let faelle: BemCase[];

  beforeEach(async () => {
    faelle = [fall(1, 'aktiv'), fall(2, 'abgeschlossen'), fall(3, 'offen')];
    updateCase = vi.fn((id: number, p: Partial<NewCaseInput>) => {
      const alt = faelle.find((f) => f.id === id)!;
      return of({ ...alt, s: p.status ?? alt.s, d: p.berechtigtSeit ?? alt.d, v: p.vorname ?? alt.v });
    });
    const api = {
      getCases: () => of(faelle),
      updateCase,
      getTermine: () => of([{ id: 5, caseId: 2, docType: 'info', datum: '2026-12-10T09:30:00.000Z', status: 'geplant', notiz: 'Demo' }]),
      getAttachments: () => of([{ id: 8, caseId: 2, docType: 'info', filename: 'a.pdf', mimeType: 'application/pdf', size: 10, uploadedAt: '2026-12-10T09:30:00.000Z' }]),
      getDocuments: () => of([]),
      saveDocument: vi.fn(() => of({})),
    };
    await TestBed.configureTestingModule({
      imports: [EditCaseModal, DetailPanel, FormView],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { isFallmanager: signal(true), currentUser: signal(null) } },
      ],
    }).compileComponents();
    svc = TestBed.inject(CaseService);
  });

  afterEach(() => vi.restoreAllMocks());

  async function erzeugen<T>(typ: Type<T>): Promise<ComponentFixture<T>> {
    const f = TestBed.createComponent(typ);
    await f.whenStable();
    return f;
  }
  const knopf = (el: HTMLElement, text: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.trim() === text);

  it('Datum: Anzeige-String ↔ Datumsfeld', () => {
    expect(alsIsoDatum('3.12.2026')).toBe('2026-12-03');
    expect(alsIsoDatum('12.03.2024')).toBe('2024-03-12');
    expect(alsIsoDatum('gestern')).toBe('');
    expect(alsAnzeigeDatum('2027-01-05')).toBe('05.01.2027');
  });

  it('fehlerText: 409 ergibt den Hinweis auf den abgeschlossenen Fall', () => {
    expect(fehlerText({ status: 409 }, 'sonst')).toBe(NUR_LESEN_MELDUNG);
    expect(fehlerText({ status: 500 }, 'sonst')).toBe('sonst');
    expect(fehlerText(null, 'sonst')).toBe('sonst');
  });

  describe('Profil bearbeiten', () => {
    let dlg: ComponentFixture<EditCaseModal>;
    let el: HTMLElement;

    beforeEach(async () => {
      dlg = await erzeugen(EditCaseModal);
      svc.selectCase(1);
      svc.openEditModal();
      await dlg.whenStable();
      el = dlg.nativeElement as HTMLElement;
    });

    const status = () => el.querySelector<HTMLSelectElement>('#bem-status')!;
    const datum = () => el.querySelector<HTMLInputElement>('#bem-seit')!;

    it('zeigt Status und Datum des Falls', () => {
      expect(status().value).toBe('aktiv');
      expect(datum().value).toBe('2026-12-03');
    });

    it('Status ändern schickt PATCH mit status; unverändertes Datum wird nicht gesendet', async () => {
      status().value = 'ausstehend';
      status().dispatchEvent(new Event('change'));
      await dlg.whenStable();
      knopf(el, 'Änderungen speichern')!.click();
      await dlg.whenStable();
      const patch = updateCase.mock.calls[0][1] as Partial<NewCaseInput>;
      expect(patch.status).toBe('ausstehend');
      expect('berechtigtSeit' in patch).toBe(false);
      expect(svc.editModalOpen()).toBe(false);
      expect(svc.statusAnzahl()).toMatchObject({ aktiv: 0, ausstehend: 1 });
    });

    it('geändertes Datum wird als TT.MM.JJJJ gesendet', async () => {
      datum().value = '2027-01-05';
      datum().dispatchEvent(new Event('input'));
      await dlg.whenStable();
      knopf(el, 'Änderungen speichern')!.click();
      await dlg.whenStable();
      expect(updateCase.mock.calls[0][1]).toMatchObject({ berechtigtSeit: '05.01.2027', status: 'aktiv' });
    });

    it('Abschließen ohne Rückfrage, mit Hinweis im Fenster', async () => {
      const confirmSpy = vi.spyOn(window, 'confirm');
      status().value = 'abgeschlossen';
      status().dispatchEvent(new Event('change'));
      await dlg.whenStable();
      expect(el.querySelector('.status-hinweis')!.textContent).toContain('nur noch gelesen');
      knopf(el, 'Änderungen speichern')!.click();
      await dlg.whenStable();
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(svc.selectedCase()!.s).toBe('abgeschlossen');
    });
  });

  describe('Fallakte', () => {
    let panel: ComponentFixture<DetailPanel>;
    let el: HTMLElement;

    async function oeffnen(id: number) {
      panel = await erzeugen(DetailPanel);
      svc.selectCase(id);
      await panel.whenStable();
      el = panel.nativeElement as HTMLElement;
    }

    it('offener Fall: bearbeitbar, kein „Fall wieder öffnen“', async () => {
      await oeffnen(1);
      expect(el.querySelector('.edit-btn')).not.toBeNull();
      expect(el.querySelector('.wiederoeffnen-link')).toBeNull();
      expect(el.querySelector('.nurlesen-hinweis')).toBeNull();
      expect(knopf(el, 'Termin')).toBeDefined();
    });

    it('abgeschlossener Fall: Hinweis, kein Stift, Termine nur lesen', async () => {
      await oeffnen(2);
      expect(el.querySelector('.nurlesen-hinweis')!.textContent).toContain('nur zum Lesen');
      expect(el.querySelector('.edit-btn')).toBeNull();
      expect(el.querySelector('.sp-notiz')!.textContent).toBe('Demo');
      expect(knopf(el, 'Termin')).toBeUndefined();
      expect(el.querySelectorAll('.sp-icon-btn').length).toBe(0);
      expect(knopf(el, 'Fall löschen …')).toBeDefined();
    });

    it('„Fall wieder öffnen …“ fragt nach und setzt den Status auf Aktiv', async () => {
      await oeffnen(2);
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
      knopf(el, 'Fall wieder öffnen …')!.click();
      await panel.whenStable();
      expect(updateCase).not.toHaveBeenCalled();

      knopf(el, 'Fall wieder öffnen …')!.click();
      await panel.whenStable();
      expect(confirmSpy).toHaveBeenCalledTimes(2);
      expect(updateCase).toHaveBeenCalledWith(2, { status: 'aktiv' });
      expect(svc.selectedCase()!.s).toBe('aktiv');
      expect(el.querySelector('.edit-btn')).not.toBeNull();
      expect(el.querySelector('.wiederoeffnen-link')).toBeNull();
      expect(knopf(el, 'Termin')).toBeDefined();
    });
  });

  describe('Formulare und Dokumente', () => {
    async function formular(id: number) {
      const f = await erzeugen(FormView);
      svc.openForm('info', id);
      await f.whenStable();
      // Dokumentliste lädt in einem eigenen Durchlauf
      await new Promise((r) => setTimeout(r));
      await f.whenStable();
      return f.nativeElement as HTMLElement;
    }

    it('abgeschlossen: Eingaben gesperrt, Speichern und Hochladen/Löschen ausgeblendet, Download bleibt', async () => {
      const el = await formular(2);
      expect(el.querySelector('.nurlesen-banner')).not.toBeNull();
      expect(el.querySelector<HTMLFieldSetElement>('fieldset.fv-felder')!.disabled).toBe(true);
      const speichern = knopf(el, 'Speichern')!;
      expect(getComputedStyle(speichern.closest('.factions')!).display).toBe('none');
      expect(el.querySelector('.btn-upload')).toBeNull();
      expect(el.querySelector('.att-btn-del')).toBeNull();
      expect(el.querySelector('[title="Herunterladen"]')).not.toBeNull();
    });

    it('offen: alles bearbeitbar', async () => {
      const el = await formular(1);
      expect(el.querySelector('.nurlesen-banner')).toBeNull();
      expect(el.querySelector<HTMLFieldSetElement>('fieldset.fv-felder')!.disabled).toBe(false);
      expect(el.querySelector('.btn-upload')).not.toBeNull();
      expect(el.querySelector('.att-btn-del')).not.toBeNull();
    });

    it('lehnt der Server mit 409 ab, erscheint der Hinweis auf den abgeschlossenen Fall', async () => {
      const api = TestBed.inject(ApiService) as unknown as { saveDocument: ReturnType<typeof vi.fn> };
      api.saveDocument.mockReturnValue(throwError(() => ({ status: 409 })));
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
      const el = await formular(1);
      knopf(el, 'Speichern')!.click();
      await new Promise((r) => setTimeout(r));
      expect(alertSpy).toHaveBeenCalledWith(NUR_LESEN_MELDUNG);
    });
  });
});
