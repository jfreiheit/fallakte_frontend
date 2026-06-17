import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthUser } from '../models/user.model';
import { API_BASE } from './api.service';

const TOKEN_KEY = 'fallakte_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  /** JWT-Token aus localStorage (reaktiv) */
  readonly token: Signal<string | null>;
  private readonly _token = signal<string | null>(localStorage.getItem(TOKEN_KEY));

  constructor() {
    this.token = this._token.asReadonly();
  }

  /** Eingeloggter Benutzer (aus JWT-Payload dekodiert, ohne Signaturprüfung) */
  readonly currentUser = computed<AuthUser | null>(() => {
    const t = this._token();
    if (!t) return null;
    try {
      const payload = JSON.parse(atob(t.split('.')[1]));
      // Token abgelaufen?
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        this._token.set(null);
        localStorage.removeItem(TOKEN_KEY);
        return null;
      }
      return payload as AuthUser;
    } catch {
      return null;
    }
  });

  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isAdmin = computed(() => this.currentUser()?.role === 'admin');
  readonly isFallmanager = computed(() => this.currentUser()?.role === 'fallmanager');

  /** Anmelden: holt Token vom Backend und speichert ihn */
  login(username: string, password: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.http
        .post<{ token: string }>(`${API_BASE}/auth/login`, { username, password })
        .subscribe({
          next: ({ token }) => {
            localStorage.setItem(TOKEN_KEY, token);
            this._token.set(token);
            resolve();
          },
          error: (err) => reject(err),
        });
    });
  }

  /** Abmelden: Token löschen */
  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    this._token.set(null);
  }

  getToken(): string | null {
    return this._token();
  }
}
