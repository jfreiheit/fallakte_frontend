import { TestBed, ComponentFixture } from '@angular/core/testing';
import { KfzaForm } from './kfza-form';
import { CaseService } from '../../services/case.service';
import { BemCase } from '../../models/case.model';
import { KfzaAssessment } from '../../services/api.service';
import { KFZA_GROUPS } from '../../models/kfza.model';

const FALL: BemCase = {
  id: 7, v: 'Erika', n: 'Muster', s: 'aktiv', d: '', la: '', ab: '', firma: '', sektor: '', email: '',
  interessenvertretung: [],
};

describe('KfzaForm – Weitere Belastungen (#25)', () => {
  let fixture: ComponentFixture<KfzaForm>;
  let el: HTMLElement;
  let saveKfza: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    saveKfza = vi.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [KfzaForm],
      providers: [{ provide: CaseService, useValue: { saveKfza, showList: vi.fn(), loadKfza: vi.fn().mockResolvedValue([]) } }],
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
  let svc: { saveKfza: ReturnType<typeof vi.fn>; showList: ReturnType<typeof vi.fn>; loadKfza: ReturnType<typeof vi.fn> };

  async function starten(laden: () => Promise<KfzaAssessment[]>, fall: BemCase = FALL) {
    svc = { saveKfza: vi.fn().mockResolvedValue(undefined), showList: vi.fn(), loadKfza: vi.fn(laden) };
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
