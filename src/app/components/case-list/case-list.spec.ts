import { TestBed, ComponentFixture } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { CaseList } from './case-list';
import { Sidebar } from '../sidebar/sidebar';
import { CaseService } from '../../services/case.service';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { BemCase, BemStatus } from '../../models/case.model';

const fall = (id: number, s: BemStatus): BemCase => ({
  id, v: 'Demo', n: 'Fall' + id, s, d: '1.1.2026', la: 'gestern', ab: '', firma: 'Muster GmbH', sektor: '', email: '',
  interessenvertretung: [],
});

describe('Fallzahlen in Liste und Seitenleiste (#24)', () => {
  let liste: ComponentFixture<CaseList>;
  let seite: ComponentFixture<Sidebar>;
  let svc: CaseService;

  beforeEach(async () => {
    const api = {
      getCases: () => of([fall(1, 'aktiv'), fall(2, 'offen'), fall(3, 'offen'), fall(4, 'abgeschlossen')]),
      createCase: () => of(fall(5, 'ausstehend')),
      updateCase: (id: number, p: { status?: BemStatus }) => of(fall(id, p.status ?? 'aktiv')),
    };
    await TestBed.configureTestingModule({
      imports: [CaseList, Sidebar],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { isFallmanager: signal(true), currentUser: signal(null) } },
      ],
    }).compileComponents();
    svc = TestBed.inject(CaseService);
    liste = TestBed.createComponent(CaseList);
    seite = TestBed.createComponent(Sidebar);
    await stabil();
  });

  async function stabil() {
    await liste.whenStable();
    await seite.whenStable();
  }
  const kacheln = () =>
    Array.from((liste.nativeElement as HTMLElement).querySelectorAll('.stat')).map((s) => s.textContent!.replace(/\s+/g, ' ').trim());
  const filter = () =>
    Array.from((seite.nativeElement as HTMLElement).querySelectorAll('.sb-sec:nth-of-type(2) .sb-item')).map((s) => s.textContent!.trim());

  it('zeigt die tatsächlichen Anzahlen der eigenen Fälle', () => {
    expect(kacheln()).toEqual(['4Gesamt', '1Aktiv', '2Offen', '0Ausstehend']);
    expect(filter()).toEqual(['Aktiv (1)', 'Offen (2)', 'Ausstehend (0)', 'Abgeschlossen (1)', 'Alle anzeigen (4)']);
  });

  it('aktualisiert sich nach dem Anlegen und nach einem Statuswechsel', async () => {
    await svc.createCase({ vorname: 'Neu', nachname: 'Fall' } as never);
    await stabil();
    expect(kacheln()).toEqual(['5Gesamt', '1Aktiv', '2Offen', '1Ausstehend']);

    await svc.updateCaseProfile(2, { status: 'aktiv' } as never);
    await stabil();
    expect(kacheln()).toEqual(['5Gesamt', '2Aktiv', '1Offen', '1Ausstehend']);
    expect(filter()[0]).toBe('Aktiv (2)');
  });

  it('Suche und Status-Filter ändern die Zahlen nicht, der gewählte Filter ist markiert', async () => {
    svc.search.set('Fall1');
    svc.setFilter('offen');
    await stabil();
    expect(kacheln()[0]).toBe('4Gesamt');
    const aktiv = (seite.nativeElement as HTMLElement).querySelector('.sb-sec:nth-of-type(2) .sb-item.active');
    expect(aktiv!.textContent!.trim()).toBe('Offen (2)');
  });
});
