import { TestBed, ComponentFixture } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { DeleteCaseModal } from './delete-case-modal';
import { CaseList } from '../case-list/case-list';
import { CaseService } from '../../services/case.service';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { BemCase, BemStatus } from '../../models/case.model';

const fall = (id: number, s: BemStatus): BemCase => ({
  id, v: 'Demo', n: 'Fall' + id, s, d: '1.1.2026', la: 'gestern', ab: '', firma: 'Muster GmbH', sektor: '', email: '',
  interessenvertretung: [],
});

describe('Fall löschen (#26)', () => {
  let dialog: ComponentFixture<DeleteCaseModal>;
  let liste: ComponentFixture<CaseList>;
  let svc: CaseService;
  let deleteCase: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    deleteCase = vi.fn(() => of(null));
    const api = {
      getCases: () => of([fall(1, 'aktiv'), fall(2, 'offen'), fall(3, 'offen')]),
      deleteCase,
    };
    await TestBed.configureTestingModule({
      imports: [DeleteCaseModal, CaseList],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { isFallmanager: signal(true), currentUser: signal(null) } },
      ],
    }).compileComponents();
    svc = TestBed.inject(CaseService);
    dialog = TestBed.createComponent(DeleteCaseModal);
    liste = TestBed.createComponent(CaseList);
    svc.selectCase(2);
    await stabil();
  });

  async function stabil() {
    await dialog.whenStable();
    await liste.whenStable();
  }
  const el = () => dialog.nativeElement as HTMLElement;
  const knopf = (text: string) =>
    Array.from(el().querySelectorAll('button')).find((b) => b.textContent!.trim() === text) as HTMLButtonElement;
  const zeilen = () => (liste.nativeElement as HTMLElement).querySelectorAll('tbody tr').length;
  const gesamt = () => (liste.nativeElement as HTMLElement).querySelector('.stat strong')!.textContent;

  it('fragt nach: nennt Namen, mitgelöschte Daten und „nicht rückgängig“', async () => {
    expect(el().querySelector('.modal-overlay')!.classList.contains('open')).toBe(false);
    svc.openDeleteModal();
    await stabil();
    expect(el().querySelector('.modal-overlay')!.classList.contains('open')).toBe(true);
    const text = el().textContent!;
    expect(el().querySelector('.loeschen-name')!.textContent).toBe('Demo Fall2');
    expect(text).toContain('nicht rückgängig');
    for (const teil of ['Formulare', 'KFZA', 'Dokumente', 'Termine']) expect(text).toContain(teil);
  });

  it('Abbrechen löscht nichts', async () => {
    svc.openDeleteModal();
    await stabil();
    knopf('Abbrechen').click();
    await stabil();
    expect(svc.deleteModalOpen()).toBe(false);
    expect(deleteCase).not.toHaveBeenCalled();
    expect(zeilen()).toBe(3);
  });

  it('„Endgültig löschen“ löscht den Fall, entfernt ihn aus Liste und Zählern und schließt die Fallakte', async () => {
    svc.openDeleteModal();
    await stabil();
    knopf('Endgültig löschen').click();
    await stabil();
    expect(deleteCase).toHaveBeenCalledWith(2);
    expect(svc.deleteModalOpen()).toBe(false);
    expect(svc.selectedId()).toBeNull();
    expect(zeilen()).toBe(2);
    expect(gesamt()).toBe('2');
    expect(svc.statusAnzahl().offen).toBe(1);
  });

  it('bei einem Fehler bleibt der Fall erhalten und eine Meldung erscheint', async () => {
    deleteCase.mockReturnValue(throwError(() => new Error('500')));
    svc.openDeleteModal();
    await stabil();
    knopf('Endgültig löschen').click();
    await stabil();
    expect(svc.deleteModalOpen()).toBe(true);
    expect(el().querySelector('[role=alert]')!.textContent).toContain('nicht gelöscht');
    expect(zeilen()).toBe(3);
    expect(svc.selectedId()).toBe(2);
  });

  it('die Fallliste hat keine Auswahl-Checkboxen mehr', () => {
    expect((liste.nativeElement as HTMLElement).querySelectorAll('input[type=checkbox]').length).toBe(0);
  });
});
