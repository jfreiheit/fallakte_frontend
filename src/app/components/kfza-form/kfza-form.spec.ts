import { TestBed, ComponentFixture } from '@angular/core/testing';
import { KfzaForm } from './kfza-form';
import { CaseService } from '../../services/case.service';
import { BemCase } from '../../models/case.model';
import { KfzaAssessment } from '../../services/api.service';
import { KFZA_GROUPS } from '../../models/kfza.model';

/** Service-Methoden für Entwurf und Maßnahmen (#31): kein Entwurf vorhanden */
function entwurfMocks() {
  return {
    loadKfzaEntwurf: vi.fn().mockResolvedValue(null),
    saveKfzaEntwurf: vi.fn().mockImplementation(async (_id: number, d: object) => ({ id: 99, ...d })),
    discardKfzaEntwurf: vi.fn().mockResolvedValue(undefined),
    saveKfzaMassnahmen: vi.fn(),
  };
}

const FALL: BemCase = {
  id: 7, v: 'Erika', n: 'Muster', s: 'aktiv', d: '', la: '', ab: '', firma: '', sektor: '', email: '',
  interessenvertretung: [],
};

/**
 * Angular 22 plant die Change Detection per Timer. Mit gefälschten Timern würde whenStable() ewig warten:
 * deshalb in 1-ms-Schritten vorspulen, bis Angular stabil meldet (höchstens 50 ms – weit unter den 1,5 s Wartezeit).
 */
async function stabilMitFalscherUhr(f: ComponentFixture<unknown>) {
  let fertig = false;
  const stabilGemeldet = f.whenStable().then(() => (fertig = true));
  for (let i = 0; i < 50 && !fertig; i++) await vi.advanceTimersByTimeAsync(1);
  await stabilGemeldet;
}

describe('KfzaForm – Weitere Belastungen (#25)', () => {
  let fixture: ComponentFixture<KfzaForm>;
  let el: HTMLElement;
  let saveKfza: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    saveKfza = vi.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [KfzaForm],
      providers: [{ provide: CaseService, useValue: { saveKfza, showList: vi.fn(), loadKfza: vi.fn().mockResolvedValue([]), ...entwurfMocks() } }],
    }).compileComponents();
    fixture = TestBed.createComponent(KfzaForm);
    fixture.componentRef.setInput('case', FALL);
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
  });

  const zeilen = () => Array.from(el.querySelectorAll<HTMLElement>('.custom-bel'));
  const knopf = (zeile: number, v: number) =>
    zeilen()[zeile].querySelector<HTMLButtonElement>(`.kfza-btn[data-v="${v}"]`)!;
  const gewaehlt = (zeile: number) =>
    Array.from(zeilen()[zeile].querySelectorAll('.kfza-btn.sel')).map((b) => b.textContent!.trim());
  const hinweis = (zeile: number) => zeilen()[zeile].querySelector('.kfza-handlung')!.textContent!.trim();

  async function beschreiben(zeile: number, text: string) {
    const feld = zeilen()[zeile].querySelector<HTMLInputElement>('input[type=text]')!;
    feld.value = text;
    feld.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function klick(b: HTMLElement) {
    b.click();
    await fixture.whenStable();
  }

  it('ohne Bewertung steht der Hinweis auf N/A', () => {
    expect(gewaehlt(0)).toEqual([]);
    expect(hinweis(0)).toBe('N/A');
  });

  for (const [v, erwartet] of [[1, 'Nein'], [2, 'Nein'], [3, 'Nein'], [4, 'Ja'], [5, 'Ja']] as const) {
    it(`Klick auf ${v} markiert die Bewertung und zeigt Handlungsbedarf „${erwartet}“`, async () => {
      await beschreiben(0, 'Lärm');
      await klick(knopf(0, v));
      expect(gewaehlt(0)).toEqual([String(v)]);
      expect(hinweis(0)).toBe(erwartet);
    });
  }

  it('eine andere Bewertung ersetzt die vorige', async () => {
    await klick(knopf(0, 2));
    await klick(knopf(0, 5));
    expect(gewaehlt(0)).toEqual(['5']);
    expect(hinweis(0)).toBe('Ja');
  });

  it('hinzugefügte Belastungen werden einzeln bewertet', async () => {
    await beschreiben(0, 'Lärm');
    await klick(knopf(0, 2));
    await klick(el.querySelector<HTMLButtonElement>('.btn-add-bel')!);
    await klick(el.querySelector<HTMLButtonElement>('.btn-add-bel')!);
    await beschreiben(2, 'Schichtdienst');
    await klick(knopf(2, 4));

    expect(gewaehlt(0)).toEqual(['2']);
    expect(gewaehlt(1)).toEqual([]);
    expect(gewaehlt(2)).toEqual(['4']);
    expect(hinweis(2)).toBe('Ja');
  });

  it('Entfernen einer Zeile verschiebt keine Werte in andere Zeilen', async () => {
    await klick(el.querySelector<HTMLButtonElement>('.btn-add-bel')!);
    await klick(el.querySelector<HTMLButtonElement>('.btn-add-bel')!);
    await beschreiben(1, 'Zeitdruck');
    await klick(knopf(1, 3));
    await beschreiben(2, 'Schichtdienst');
    await klick(knopf(2, 5));

    await klick(zeilen()[1].querySelector<HTMLButtonElement>('.btn-remove')!);

    expect(zeilen().length).toBe(2);
    expect(zeilen()[1].querySelector<HTMLInputElement>('input')!.value).toBe('Schichtdienst');
    expect(gewaehlt(1)).toEqual(['5']);
    expect(gewaehlt(0)).toEqual([]);
  });

  it('gespeichert werden Beschreibung und gewählter Wert', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    await beschreiben(0, 'Lärm');
    await klick(knopf(0, 4));
    await klick(el.querySelector<HTMLButtonElement>('.btn-add-bel')!);
    await beschreiben(1, 'Zeitdruck');
    await klick(knopf(1, 1));

    await (fixture.componentInstance as unknown as { saved(): Promise<void> }).saved();

    expect(saveKfza).toHaveBeenCalledWith(7, expect.objectContaining({
      customBelastungen: [{ desc: 'Lärm', value: 4 }, { desc: 'Zeitdruck', value: 1 }],
    }));
  });
});

describe('KfzaForm – gespeicherte Auswertungen (#27)', () => {
  const ALLE_IDS = KFZA_GROUPS.flatMap((g) => g.subs.flatMap((s) => s.questions.map((q) => q.id)));
  const alle = (v: number) => Object.fromEntries(ALLE_IDS.map((id) => [id, v]));

  const NEU: KfzaAssessment = {
    id: 12, caseId: 7, sektor: 'gala', answers: alle(1), criticalCount: 0, totalQuestions: ALLE_IDS.length,
    customBelastungen: [{ desc: 'Lärm', value: 4 }], createdAt: '2026-12-18T11:30:00Z',
  };
  const ALT: KfzaAssessment = {
    id: 5, caseId: 7, sektor: '', answers: alle(5), criticalCount: 9, totalQuestions: ALLE_IDS.length,
    customBelastungen: null, createdAt: '2026-06-02T11:00:00Z',
  };

  let fixture: ComponentFixture<KfzaForm>;
  let el: HTMLElement;
  type Mock = ReturnType<typeof vi.fn>;
  let svc: { saveKfza: Mock; showList: Mock; loadKfza: Mock } & Record<"loadKfzaEntwurf" | "saveKfzaEntwurf" | "discardKfzaEntwurf" | "saveKfzaMassnahmen", Mock>;

  async function starten(laden: () => Promise<KfzaAssessment[]>, fall: BemCase = FALL) {
    svc = { saveKfza: vi.fn().mockResolvedValue(undefined), showList: vi.fn(), loadKfza: vi.fn(laden), ...entwurfMocks() };
    await TestBed.configureTestingModule({
      imports: [KfzaForm],
      providers: [{ provide: CaseService, useValue: svc }],
    }).compileComponents();
    fixture = TestBed.createComponent(KfzaForm);
    fixture.componentRef.setInput('case', fall);
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
  }

  const text = () => el.textContent!.replace(/\s+/g, ' ');
  const knopfMitText = (t: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.trim() === t);
  const eintraege = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.kfza-verlauf-eintrag'));
  async function klick(b: HTMLElement) {
    b.click();
    await fixture.whenStable();
  }

  it('ohne Auswertung erscheint der leere Bogen ohne Liste', async () => {
    await starten(async () => []);
    expect(svc.loadKfza).toHaveBeenCalledWith(7);
    expect(el.querySelectorAll('.custom-bel').length).toBe(1);
    expect(el.querySelector('.kfza-verlauf')).toBeNull();
    expect(el.querySelector('.kfza-results')).toBeNull();
  });

  it('in der Vorlagen-Vorschau wird nichts geladen', async () => {
    await starten(async () => [NEU], { ...FALL, id: 0 });
    expect(svc.loadKfza).not.toHaveBeenCalled();
    expect(el.querySelector('.kfza-results')).toBeNull();
  });

  it('zeigt die neueste Auswertung zum Lesen, mit weiterer Belastung und Bewertung', async () => {
    await starten(async () => [NEU, ALT]);
    expect(el.querySelector('.kfza-results')).not.toBeNull();
    expect(text()).toContain('Gespeichert am 18.12.2026');
    expect(text()).toContain(`Bei ${kritischAngezeigt()} von insgesamt ${ALLE_IDS.length}`);
    expect(el.querySelector('.sector-badge')!.textContent).toContain('Garten');
    const zeile = el.querySelector('.kfza-weitere tbody tr')!;
    expect(zeile.textContent).toContain('Lärm');
    expect(zeile.textContent).toContain('4');
    expect(zeile.querySelector('.kfza-handlung')!.textContent!.trim()).toBe('Ja');
    expect(knopfMitText('Ergebnisse speichern')).toBeUndefined();
    expect(eintraege().length).toBe(2);
    expect(eintraege()[0].classList).toContain('aktiv');
  });

  it('nur eine Auswertung: keine Liste, aber die Ergebnisansicht', async () => {
    await starten(async () => [NEU]);
    expect(el.querySelector('.kfza-results')).not.toBeNull();
    expect(el.querySelector('.kfza-verlauf')).toBeNull();
  });

  it('ein Klick auf eine frühere Auswertung zeigt deren Werte; alter Datensatz ohne Belastungen stürzt nicht ab', async () => {
    await starten(async () => [NEU, ALT]);
    await klick(eintraege()[1]);
    expect(text()).toContain('Gespeichert am 02.06.2026');
    expect(text()).toContain(`Bei ${kritischAngezeigt()} von insgesamt`);
    expect(el.querySelector('.kfza-weitere')).toBeNull();
    expect(el.querySelector('.sector-badge')).toBeNull();
    expect(eintraege()[1].classList).toContain('aktiv');
  });

  // Anzahl kritischer Fragen, wie die Komponente sie aus den angezeigten Antworten berechnet
  function kritischAngezeigt(): number {
    const c = fixture.componentInstance as unknown as { critCount(): number };
    return c.critCount();
  }

  it('„Als Vorlage übernehmen“ füllt den Bogen vor und speichert als neue Auswertung', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    await starten(async () => [NEU, ALT]);
    await klick(knopfMitText('Als Vorlage übernehmen')!);

    expect(el.querySelector('.kfza-results')).toBeNull();
    const zeile = el.querySelector<HTMLElement>('.custom-bel')!;
    expect(zeile.querySelector<HTMLInputElement>('input')!.value).toBe('Lärm');
    expect(zeile.querySelector('.kfza-btn.sel')!.textContent!.trim()).toBe('4');
    expect(el.querySelector('.kfza-verlauf')).not.toBeNull();

    await klick(knopfMitText('Zu den Ergebnissen')!);
    await klick(knopfMitText('Ergebnisse speichern')!);
    await new Promise((r) => setTimeout(r));
    expect(svc.saveKfza).toHaveBeenCalledWith(7, expect.objectContaining({
      sektor: 'gala',
      customBelastungen: [{ desc: 'Lärm', value: 4 }],
      answers: alle(1),
    }));
  });

  it('„Neu ausfüllen“ ergibt einen leeren Bogen', async () => {
    await starten(async () => [NEU]);
    await klick(knopfMitText('Neu ausfüllen')!);
    expect(el.querySelector('.kfza-results')).toBeNull();
    expect(el.querySelector<HTMLInputElement>('.custom-bel input')!.value).toBe('');
    expect(el.querySelectorAll('.kfza-btn.sel').length).toBe(0);
  });

  it('Ladefehler: Hinweis, der Bogen bleibt bedienbar', async () => {
    await starten(async () => { throw new Error('Netz'); });
    expect(text()).toContain('Frühere Auswertungen konnten nicht geladen werden');
    const b = el.querySelector<HTMLButtonElement>('.custom-bel .kfza-btn[data-v="2"]')!;
    await klick(b);
    expect(el.querySelector('.custom-bel .kfza-btn.sel')!.textContent!.trim()).toBe('2');
  });
});

describe('KfzaForm – Entwurf und Maßnahmen (#31)', () => {
  const ALLE_IDS = KFZA_GROUPS.flatMap((g) => g.subs.flatMap((s) => s.questions.map((q) => q.id)));
  const alle = (v: number) => Object.fromEntries(ALLE_IDS.map((id) => [id, v]));
  type Mock = ReturnType<typeof vi.fn>;

  const ENTWURF: KfzaAssessment = {
    id: 40, caseId: 7, sektor: 'energie', answers: { F1: 4, F2: 2 }, criticalCount: 0, totalQuestions: ALLE_IDS.length,
    customBelastungen: [{ desc: 'Hitze', value: 3 }], massnahmen: {}, createdAt: '2026-12-17T08:00:00Z',
    updatedAt: '2026-12-17T09:15:00Z',
  };
  const GESPEICHERT: KfzaAssessment = {
    id: 12, caseId: 7, sektor: '', answers: alle(5), criticalCount: 9, totalQuestions: ALLE_IDS.length,
    customBelastungen: [], massnahmen: {}, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
  };

  let fixture: ComponentFixture<KfzaForm>;
  let el: HTMLElement;
  let svc: Record<'saveKfza' | 'showList' | 'loadKfza' | 'loadKfzaEntwurf' | 'saveKfzaEntwurf' | 'discardKfzaEntwurf' | 'saveKfzaMassnahmen', Mock>;

  async function starten(opt: { liste?: KfzaAssessment[]; entwurf?: KfzaAssessment | null } = {}) {
    svc = {
      saveKfza: vi.fn().mockResolvedValue(undefined),
      showList: vi.fn(),
      loadKfza: vi.fn().mockResolvedValue(opt.liste ?? []),
      loadKfzaEntwurf: vi.fn().mockResolvedValue(opt.entwurf ?? null),
      saveKfzaEntwurf: vi.fn().mockImplementation(async (_id: number, d: object) => ({ id: 40, ...d })),
      discardKfzaEntwurf: vi.fn().mockResolvedValue(undefined),
      saveKfzaMassnahmen: vi.fn().mockImplementation(async (_c: number, id: number, m: object) => ({
        ...GESPEICHERT, id, massnahmen: m, updatedAt: '2026-12-18T15:00:00Z',
      })),
    };
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await TestBed.configureTestingModule({
      imports: [KfzaForm],
      providers: [{ provide: CaseService, useValue: svc }],
    }).compileComponents();
    fixture = TestBed.createComponent(KfzaForm);
    fixture.componentRef.setInput('case', FALL);
    await stabil();
    el = fixture.nativeElement as HTMLElement;
  }

  afterEach(() => vi.useRealTimers());

  const stabil = () => stabilMitFalscherUhr(fixture);
  async function warten(ms: number) {
    await vi.advanceTimersByTimeAsync(ms);
    await stabil();
  }
  async function klick(b: HTMLElement) {
    b.click();
    await stabil();
  }
  const text = () => el.textContent!.replace(/\s+/g, ' ');
  const knopf = (t: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.trim() === t);
  const frage = (id: string, v: number) =>
    Array.from(el.querySelectorAll<HTMLElement>('.kfza-q-row'))
      .find((r) => r.querySelector('.kfza-q-id')!.textContent!.trim() === id)!
      .querySelector<HTMLButtonElement>(`.kfza-btn[data-v="${v}"]`)!;
  const komponente = () => fixture.componentInstance as unknown as { critCount(): number; criticalQs(): { id: string }[] };

  it('„Entwurf speichern“ gibt es nicht mehr', async () => {
    await starten();
    expect(knopf('Entwurf speichern')).toBeUndefined();
    expect(text()).toContain('automatisch als Entwurf gespeichert');
  });

  it('ein vorhandener Entwurf wird an gleicher Stelle fortgesetzt', async () => {
    await starten({ liste: [GESPEICHERT], entwurf: ENTWURF });
    expect(el.querySelector('.kfza-results')).toBeNull();
    expect(text()).toContain('Entwurf vom 17.12.2026');
    expect(frage('F1', 4).classList).toContain('sel');
    expect(frage('F2', 2).classList).toContain('sel');
    expect(el.querySelector<HTMLInputElement>('.custom-bel input')!.value).toBe('Hitze');
    expect(el.querySelector('.kfza-verlauf')).not.toBeNull();
    await warten(5000);
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();
  });

  it('speichert Änderungen gebündelt 1,5 s nach der letzten Eingabe', async () => {
    await starten();
    await warten(5000);
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();

    await klick(frage('F1', 2));
    await warten(1000);
    await klick(frage('F2', 5));
    await warten(1000);
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();
    await warten(600);
    expect(svc.saveKfzaEntwurf).toHaveBeenCalledTimes(1);
    expect(svc.saveKfzaEntwurf).toHaveBeenCalledWith(7, expect.objectContaining({ answers: { F1: 2, F2: 5 } }));
    expect(text()).toContain('Entwurf gespeichert');
  });

  it('beim Lesen einer gespeicherten Auswertung wird nichts als Entwurf gespeichert', async () => {
    await starten({ liste: [GESPEICHERT] });
    expect(el.querySelector('.kfza-results')).not.toBeNull();
    await warten(5000);
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();
  });

  it('Fehler beim Speichern: Hinweis und erneuter Versuch', async () => {
    await starten();
    svc.saveKfzaEntwurf.mockRejectedValueOnce(new Error('Netz'));
    await klick(frage('F1', 3));
    await warten(1500);
    expect(text()).toContain('Entwurf konnte nicht gespeichert werden');
    await warten(10000);
    expect(svc.saveKfzaEntwurf).toHaveBeenCalledTimes(2);
    expect(text()).toContain('Entwurf gespeichert');
  });

  it('Maßnahmen bleiben beim Reiterwechsel erhalten und werden mit dem Entwurf gespeichert', async () => {
    await starten({ entwurf: { ...ENTWURF, answers: alle(5) } });
    await klick(knopf('Zu den Ergebnissen')!);
    await klick(knopf('Gesprächsimpulse & Maßnahmen')!);
    const krit = komponente().criticalQs()[0].id;
    const titel = el.querySelector<HTMLInputElement>('.kfza-massnahme-titel')!;
    titel.value = 'Arbeitszeit anpassen';
    titel.dispatchEvent(new Event('input'));
    el.querySelector<HTMLInputElement>('input[type=radio][value=ja]')!.click();
    await stabil();

    await klick(knopf('Gesprächsgrundlage')!);
    await klick(knopf('Gesprächsimpulse & Maßnahmen')!);
    expect(el.querySelector<HTMLInputElement>('.kfza-massnahme-titel')!.value).toBe('Arbeitszeit anpassen');
    expect(el.querySelector<HTMLInputElement>('input[type=radio][value=ja]')!.checked).toBe(true);

    await warten(1500);
    expect(svc.saveKfzaEntwurf).toHaveBeenLastCalledWith(7, expect.objectContaining({
      massnahmen: { [krit]: { vereinbart: true, titel: 'Arbeitszeit anpassen' } },
    }));
  });

  it('„Ergebnisse speichern“ schließt mit Maßnahmen ab und speichert danach keinen Entwurf mehr', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    await starten({ entwurf: { ...ENTWURF, answers: alle(5) } });
    await klick(knopf('Zu den Ergebnissen')!);
    await klick(knopf('Gesprächsimpulse & Maßnahmen')!);
    const krit = komponente().criticalQs()[0].id;
    const titel = el.querySelector<HTMLInputElement>('.kfza-massnahme-titel')!;
    titel.value = 'Gespräch mit Team';
    titel.dispatchEvent(new Event('input'));
    await stabil();

    await klick(knopf('Ergebnisse speichern')!);
    expect(svc.saveKfza).toHaveBeenCalledWith(7, expect.objectContaining({
      massnahmen: { [krit]: { vereinbart: null, titel: 'Gespräch mit Team' } },
      criticalCount: komponente().critCount(),
    }));
    await warten(5000);
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();
    expect(svc.showList).toHaveBeenCalled();
  });

  it('Maßnahmen einer gespeicherten Auswertung lassen sich nachtragen', async () => {
    await starten({ liste: [GESPEICHERT] });
    await klick(knopf('Gesprächsimpulse & Maßnahmen')!);
    expect(knopf('Maßnahmen speichern')!.disabled).toBe(true);
    const krit = komponente().criticalQs()[0].id;
    el.querySelector<HTMLInputElement>('input[type=radio][value=nein]')!.click();
    await stabil();
    expect(knopf('Maßnahmen speichern')!.disabled).toBe(false);

    await klick(knopf('Maßnahmen speichern')!);
    expect(svc.saveKfzaMassnahmen).toHaveBeenCalledWith(7, 12, { [krit]: { vereinbart: false, titel: '' } });
    expect(text()).toContain('Maßnahmen gespeichert.');
    expect(knopf('Maßnahmen speichern')!.disabled).toBe(true);
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();
  });

  it('„Entwurf verwerfen“ löscht den Entwurf und zeigt die neueste Auswertung', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await starten({ liste: [GESPEICHERT], entwurf: ENTWURF });
    await klick(knopf('Entwurf verwerfen')!);
    expect(svc.discardKfzaEntwurf).toHaveBeenCalledWith(7);
    expect(el.querySelector('.kfza-results')).not.toBeNull();
    expect(text()).not.toContain('Entwurf vom');
  });

  it('„Als Vorlage übernehmen“ fragt nach, wenn ein Entwurf ersetzt würde', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await starten({ liste: [GESPEICHERT], entwurf: ENTWURF });
    await klick(el.querySelector<HTMLButtonElement>('.kfza-verlauf-eintrag')!);
    await klick(knopf('Als Vorlage übernehmen')!);
    expect(confirm).toHaveBeenCalled();
    expect(el.querySelector('.kfza-results')).not.toBeNull();

    confirm.mockReturnValue(true);
    await klick(knopf('Als Vorlage übernehmen')!);
    expect(el.querySelector('.kfza-results')).toBeNull();
    await warten(1500);
    expect(svc.saveKfzaEntwurf).toHaveBeenCalledWith(7, expect.objectContaining({ answers: alle(5) }));
  });

  it('beim Verlassen der KFZA werden ausstehende Änderungen sofort gesendet', async () => {
    await starten();
    await klick(frage('F3', 1));
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();
    fixture.destroy();
    await vi.advanceTimersByTimeAsync(0);
    expect(svc.saveKfzaEntwurf).toHaveBeenCalledWith(7, expect.objectContaining({ answers: { F3: 1 } }));
  });
});

describe('KfzaForm – abgeschlossener Fall (#36)', () => {
  const ALLE_IDS = KFZA_GROUPS.flatMap((g) => g.subs.flatMap((s) => s.questions.map((q) => q.id)));
  const ABGESCHLOSSEN: BemCase = { ...FALL, s: 'abgeschlossen' };
  const GESPEICHERT: KfzaAssessment = {
    id: 12, caseId: 7, sektor: '', answers: Object.fromEntries(ALLE_IDS.map((id) => [id, 5])), criticalCount: 9,
    totalQuestions: ALLE_IDS.length, customBelastungen: [],
    massnahmen: Object.fromEntries(ALLE_IDS.map((id) => [id, { vereinbart: true, titel: 'Gespräch' }])),
    createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
  };
  const ENTWURF: KfzaAssessment = { ...GESPEICHERT, id: 40, answers: { F1: 2 }, massnahmen: {} };

  let fixture: ComponentFixture<KfzaForm>;
  let el: HTMLElement;
  let svc: ReturnType<typeof entwurfMocks> & Record<string, ReturnType<typeof vi.fn>>;

  async function starten(liste: KfzaAssessment[]) {
    svc = {
      saveKfza: vi.fn(), showList: vi.fn(), loadKfza: vi.fn().mockResolvedValue(liste), ...entwurfMocks(),
    };
    svc.loadKfzaEntwurf.mockResolvedValue(ENTWURF);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await TestBed.configureTestingModule({
      imports: [KfzaForm],
      providers: [{ provide: CaseService, useValue: svc }],
    }).compileComponents();
    fixture = TestBed.createComponent(KfzaForm);
    fixture.componentRef.setInput('case', ABGESCHLOSSEN);
    await stabilMitFalscherUhr(fixture);
    el = fixture.nativeElement as HTMLElement;
  }

  afterEach(() => vi.useRealTimers());

  const text = () => el.textContent!.replace(/\s+/g, ' ');
  const knopf = (t: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.trim() === t);

  it('zeigt die neueste Auswertung nur zum Lesen; der Entwurf wird nicht geöffnet und nichts gespeichert', async () => {
    await starten([GESPEICHERT]);
    expect(text()).toContain('nur zum Lesen');
    expect(text()).not.toContain('wird fortgesetzt');
    for (const t of ['Als Vorlage übernehmen', 'Neu ausfüllen', 'Maßnahmen speichern', 'Ergebnisse speichern']) {
      expect(knopf(t)).toBeUndefined();
    }
    knopf('Gesprächsimpulse & Maßnahmen')!.click();
    await stabilMitFalscherUhr(fixture);
    const titel = el.querySelector<HTMLInputElement>('.kfza-massnahme-titel')!;
    expect(titel.value).toBe('Gespräch');
    expect(titel.disabled).toBe(true);
    expect(Array.from(el.querySelectorAll<HTMLInputElement>('input[type=radio]')).every((r) => r.disabled)).toBe(true);
    expect(text()).not.toContain('später nachtragen');

    await vi.advanceTimersByTimeAsync(20000);
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();
    expect(svc.saveKfzaMassnahmen).not.toHaveBeenCalled();
  });

  it('ohne gespeicherte Auswertung: Hinweis statt Fragebogen', async () => {
    await starten([]);
    expect(el.querySelector('.kfza-keine-auswertung')!.textContent).toContain('keine KFZA-Auswertung');
    expect(el.querySelectorAll('.kfza-q-row').length).toBe(0);
    await vi.advanceTimersByTimeAsync(20000);
    expect(svc.saveKfzaEntwurf).not.toHaveBeenCalled();
  });
});
