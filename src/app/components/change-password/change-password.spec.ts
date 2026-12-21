import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangePassword } from './change-password';
import { AuthService } from '../../services/auth.service';

/** Zufälliges Test-Passwort – nie ein festes Literal im öffentlichen Repo (Secret-Scanner). */
const zufall = (laenge: number) => {
  let z = '';
  while (z.length < laenge) z += crypto.randomUUID().replaceAll('-', '');
  return z.slice(0, laenge);
};

/** Unsigniertes Test-Token – das Frontend liest nur den Inhalt. */
const token = (mustChangePassword: boolean) =>
  'x.' + btoa(JSON.stringify({ sub: 7, username: 'demo.fm', role: 'fallmanager', mustChangePassword,
    exp: Math.floor(Date.now() / 1000) + 3600 })) + '.y';

describe('Passwort ändern (#13)', () => {
  let fixture: ComponentFixture<ChangePassword>;
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    localStorage.setItem('fallakte_token', token(true));
    await TestBed.configureTestingModule({
      imports: [ChangePassword],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(ChangePassword);
    fixture.componentRef.setInput('pflicht', true);
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  async function ausfuellen(bisher: string, neu: string, wdh = neu) {
    for (const [id, wert] of [['cp-bisher', bisher], ['cp-neu', neu], ['cp-wdh', wdh]]) {
      const i = el().querySelector<HTMLInputElement>('#' + id)!;
      i.value = wert;
      i.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }
  const fehler = () => el().querySelector('.cp-error')?.textContent?.trim();

  it('Startpasswort: sperrt die Rollen, bis das Passwort geändert ist', () => {
    expect(auth.mustChangePassword()).toBe(true);
    expect(auth.isFallmanager()).toBe(false);
    expect(el().textContent).toContain('Startpasswort');
    expect(el().textContent).toContain('Abmelden');
  });

  it('prüft die Regeln vorab, ohne das Backend zu fragen', async () => {
    const start = zufall(9);
    const neu = zufall(14);
    await ausfuellen(start, zufall(11));
    expect(fehler()).toBe('Das neue Passwort muss mindestens 12 Zeichen haben.');
    await ausfuellen(start, neu, neu + 'x');
    expect(fehler()).toBe('Die beiden neuen Passwörter stimmen nicht überein.');
    await ausfuellen(neu, neu);
    expect(fehler()).toBe('Das neue Passwort muss sich vom bisherigen unterscheiden.');
    http.expectNone('/api/auth/change-password');
  });

  it('speichert, übernimmt das neue Token und gibt die Fallakte frei', async () => {
    const start = zufall(9);
    const neu = zufall(16);
    await ausfuellen(start, neu);
    const req = http.expectOne('/api/auth/change-password');
    expect(req.request.body).toEqual({ currentPassword: start, newPassword: neu });
    req.flush({ token: token(false), user: {} });
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
    expect(auth.mustChangePassword()).toBe(false);
    expect(auth.isFallmanager()).toBe(true);
    expect(localStorage.getItem('fallakte_token')).toBe(token(false));
  });

  it('zeigt die Meldung des Backends, z. B. bei falschem bisherigem Passwort', async () => {
    await ausfuellen(zufall(9), zufall(16));
    http.expectOne('/api/auth/change-password').flush(
      { error: 'Das bisherige Passwort ist nicht richtig.' }, { status: 400, statusText: 'Bad Request' });
    await new Promise((r) => setTimeout(r)); // abgelehntes Promise → catch läuft erst im nächsten Takt
    await fixture.whenStable();
    expect(fehler()).toBe('Das bisherige Passwort ist nicht richtig.');
    expect(auth.isAuthenticated()).toBe(true);
  });
});
