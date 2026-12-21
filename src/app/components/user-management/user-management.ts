import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SlicePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ManagedUser } from '../../models/user.model';
import { API_BASE } from '../../services/api.service';

@Component({
  selector: 'app-user-management',
  imports: [FormsModule, SlicePipe],
  templateUrl: './user-management.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './user-management.css',
})
export class UserManagement implements OnInit {
  private readonly http = inject(HttpClient);

  protected users = signal<ManagedUser[]>([]);
  protected loading = signal(false);
  protected error = signal('');
  protected success = signal('');

  // Formular neuer Fallmanager
  protected newUsername = '';
  protected newPassword = '';
  protected createLoading = signal(false);
  protected createError = signal('');

  // Lösch-Bestätigung
  protected deletingId = signal<number | null>(null);

  // Neues Startpasswort vergeben (Passwort vergessen, AK4 in Story #38)
  protected resetId = signal<number | null>(null);
  protected resetPassword = '';
  protected resetLoading = signal(false);
  protected resetError = signal('');

  ngOnInit(): void {
    this.loadUsers();
  }

  private loadUsers(): void {
    this.loading.set(true);
    this.http.get<ManagedUser[]>(`${API_BASE}/users`).subscribe({
      next: (list) => {
        this.users.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Fehler beim Laden der Benutzer.');
        this.loading.set(false);
      },
    });
  }

  protected async createUser(): Promise<void> {
    if (!this.newUsername.trim() || !this.newPassword) return;
    this.createLoading.set(true);
    this.createError.set('');
    this.success.set('');
    this.http
      .post<ManagedUser>(`${API_BASE}/users`, {
        username: this.newUsername.trim(),
        password: this.newPassword,
      })
      .subscribe({
        next: (created) => {
          this.users.update((list) => [...list, created]);
          this.newUsername = '';
          this.newPassword = '';
          this.success.set(`Fallmanager „${created.username}" wurde angelegt.`);
          this.createLoading.set(false);
        },
        error: (err) => {
          this.createError.set(
            err?.error?.error ?? 'Fehler beim Anlegen des Benutzers.',
          );
          this.createLoading.set(false);
        },
      });
  }

  protected startReset(id: number): void {
    this.deletingId.set(null);
    this.resetPassword = '';
    this.resetError.set('');
    this.resetId.set(id);
  }

  protected cancelReset(): void {
    this.resetId.set(null);
  }

  protected saveReset(id: number): void {
    if (!this.resetPassword) return;
    const user = this.users().find((u) => u.id === id);
    this.resetLoading.set(true);
    this.resetError.set('');
    this.success.set('');
    this.http.post(`${API_BASE}/users/${id}/password`, { password: this.resetPassword }).subscribe({
      next: () => {
        this.users.update((list) => list.map((u) => (u.id === id ? { ...u, mustChangePassword: true } : u)));
        this.resetId.set(null);
        this.resetPassword = '';
        this.resetLoading.set(false);
        this.success.set(
          `Neues Startpasswort für „${user?.username}" gespeichert. Beim nächsten Login muss ein eigenes Passwort vergeben werden.`,
        );
      },
      error: (err) => {
        this.resetError.set(err?.error?.error ?? 'Das Passwort konnte nicht zurückgesetzt werden.');
        this.resetLoading.set(false);
      },
    });
  }

  protected confirmDelete(id: number): void {
    this.resetId.set(null);
    this.deletingId.set(id);
  }

  protected cancelDelete(): void {
    this.deletingId.set(null);
  }

  protected deleteUser(id: number): void {
    this.success.set('');
    const user = this.users().find((u) => u.id === id);
    this.http.delete(`${API_BASE}/users/${id}`).subscribe({
      next: () => {
        this.users.update((list) => list.filter((u) => u.id !== id));
        this.deletingId.set(null);
        this.success.set(`Fallmanager „${user?.username}" wurde gelöscht.`);
      },
      error: () => {
        this.error.set('Fehler beim Löschen des Benutzers.');
        this.deletingId.set(null);
      },
    });
  }
}
