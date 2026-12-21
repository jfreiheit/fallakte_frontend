import { Component, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';

/** Mindestlänge wie im Backend (AK2 in Story #38). */
export const MIN_PASSWORT = 12;

/**
 * „Passwort ändern“ (#13, Story jfreiheit/fallakte_backend#38).
 *
 * - `pflicht`: ganze Seite nach dem Login mit Startpasswort – nichts anderes erreichbar, nur Abmelden.
 * - sonst: Dialog aus dem Benutzermenü (`AuthService.passwordDialogOpen`).
 */
@Component({
  selector: 'app-change-password',
  imports: [FormsModule],
  templateUrl: './change-password.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './change-password.css',
})
export class ChangePassword {
  protected readonly auth = inject(AuthService);
  readonly pflicht = input(false);

  protected readonly min = MIN_PASSWORT;
  protected bisher = '';
  protected neu = '';
  protected wiederholung = '';
  protected readonly speichert = signal(false);
  protected readonly fehler = signal('');
  protected readonly erfolg = signal(false);

  /** Prüft vorab, was das Backend ohnehin prüft – mit denselben Meldungen, ohne Wartezeit. */
  protected pruefen(): string {
    if (!this.bisher || !this.neu || !this.wiederholung) return 'Bitte alle drei Felder ausfüllen.';
    if ([...this.neu].length < MIN_PASSWORT) return `Das neue Passwort muss mindestens ${MIN_PASSWORT} Zeichen haben.`;
    if (this.neu !== this.wiederholung) return 'Die beiden neuen Passwörter stimmen nicht überein.';
    if (this.neu === this.bisher) return 'Das neue Passwort muss sich vom bisherigen unterscheiden.';
    return '';
  }

  protected async speichern(): Promise<void> {
    const meldung = this.pruefen();
    this.fehler.set(meldung);
    if (meldung) return;
    this.speichert.set(true);
    try {
      await this.auth.changePassword(this.bisher, this.neu);
      this.leeren();
      if (this.pflicht()) return; // App wechselt von selbst zur Fallübersicht
      this.erfolg.set(true);
    } catch (err: unknown) {
      const e = err as { status?: number; error?: { error?: string } };
      if (e.status === 401) {
        this.fehler.set('Zu viele Fehlversuche. Bitte in 15 Minuten erneut anmelden.');
        this.auth.logout();
      } else {
        this.fehler.set(e.error?.error ?? 'Das Passwort konnte nicht geändert werden. Bitte erneut versuchen.');
      }
    } finally {
      this.speichert.set(false);
    }
  }

  protected schliessen(): void {
    this.leeren();
    this.fehler.set('');
    this.erfolg.set(false);
    this.auth.passwordDialogOpen.set(false);
  }

  private leeren(): void {
    this.bisher = '';
    this.neu = '';
    this.wiederholung = '';
  }
}
