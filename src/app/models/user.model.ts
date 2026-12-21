export type UserRole = 'admin' | 'fallmanager';

/** JWT-Payload / eingeloggter Benutzer */
export interface AuthUser {
  sub: number;
  username: string;
  role: UserRole;
  /** true: Startpasswort, zuerst „Passwort ändern“ (fehlt bei Tokens von vor #39) */
  mustChangePassword?: boolean;
}

/** Fallmanager-Eintrag aus der Admin-Übersicht */
export interface ManagedUser {
  id: number;
  username: string;
  role: UserRole;
  createdAt: string;
  /** true, solange das Startpasswort noch nicht geändert wurde */
  mustChangePassword: boolean;
  _count: { cases: number };
}
