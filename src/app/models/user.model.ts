export type UserRole = 'admin' | 'fallmanager';

/** JWT-Payload / eingeloggter Benutzer */
export interface AuthUser {
  sub: number;
  username: string;
  role: UserRole;
}

/** Fallmanager-Eintrag aus der Admin-Übersicht */
export interface ManagedUser {
  id: number;
  username: string;
  role: UserRole;
  createdAt: string;
  _count: { cases: number };
}
