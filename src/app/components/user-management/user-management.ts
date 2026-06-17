import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SlicePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ManagedUser } from '../../models/user.model';
import { API_BASE } from '../../services/api.service';

@Component({
  selector: 'app-user-management',
  imports: [FormsModule, SlicePipe],
  templateUrl: './user-management.html',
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

  protected confirmDelete(id: number): void {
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
