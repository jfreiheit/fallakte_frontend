import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './login.css',
})
export class Login {
  protected readonly auth = inject(AuthService);

  protected username = '';
  protected password = '';
  protected loading = signal(false);
  protected error = signal('');

  protected async onSubmit(): Promise<void> {
    if (!this.username || !this.password) return;
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.username, this.password);
    } catch {
      this.error.set('Ungültiger Benutzername oder Passwort.');
    } finally {
      this.loading.set(false);
    }
  }
}
