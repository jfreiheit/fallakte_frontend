import { TestBed, ComponentFixture } from '@angular/core/testing';
import { KfzaForm } from './kfza-form';
import { CaseService } from '../../services/case.service';
import { BemCase } from '../../models/case.model';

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
      providers: [{ provide: CaseService, useValue: { saveKfza, showList: vi.fn() } }],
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
