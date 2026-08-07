export type BemStatus = 'aktiv' | 'offen' | 'ausstehend' | 'abgeschlossen';

export interface BemCase {
  id: number;
  /** Vorname */
  v: string;
  /** Nachname */
  n: string;
  /** Status */
  s: BemStatus;
  /** Berechtigung seit (Datum) */
  d: string;
  /** Letzte Aktivität */
  la: string;
  /** Abteilung / Funktion */
  ab: string;
  /** Unternehmen */
  firma: string;
  /** Branche / Sektor */
  sektor: string;
  /** E-Mail-Adresse (für Anschreiben) */
  email: string;
  /** Gewünschte Interessenvertretungen bei der Teilnahme (Keys aus INTERESSENVERTRETUNG_OPTIONS) */
  interessenvertretung: string[];
}

/** Auswählbare Interessenvertretungen bei der BEM-Teilnahme */
export const INTERESSENVERTRETUNG_OPTIONS: { key: string; label: string }[] = [
  { key: 'betriebsrat', label: 'Betriebsrat/Personalrat' },
  { key: 'gleichstellung', label: 'Gleichstellungsbeauftragte' },
  { key: 'schwerbehinderung', label: 'Schwerbehindertenvertretung' },
];

/** Lesbare Bezeichnung je Interessenvertretungs-Key */
export const INTERESSENVERTRETUNG_LABELS: Record<string, string> = Object.fromEntries(
  INTERESSENVERTRETUNG_OPTIONS.map((o) => [o.key, o.label]),
);

/** Lesbare Status-Bezeichnungen */
export const STATUS_LABELS: Record<BemStatus, string> = {
  aktiv: 'Aktiv',
  offen: 'Offen',
  ausstehend: 'Ausstehend',
  abgeschlossen: 'Abgeschlossen',
};

/** CSS-Badge-Klassen je Status */
export const STATUS_CLASSES: Record<BemStatus, string> = {
  aktiv: 's-a',
  offen: 's-o',
  ausstehend: 's-u',
  abgeschlossen: 's-x',
};

/** Sektor-Bezeichnungen */
export const SEKTOR_LABELS: Record<string, string> = {
  energie: 'Energie',
  gala: 'GaLa-Bau',
  verkehr: 'Verkehr',
  handwerk: 'Handwerk',
  gesundheit: 'Gesundheit',
  handel: 'Handel',
  produktion: 'Produktion',
  verwaltung: 'Verwaltung',
  sonstige: 'Sonstige',
  '': '',
};

// Hinweis: Die Demo-Fälle liegen jetzt im Backend-Seed (server/prisma/seed.ts).
// Das Frontend lädt alle Fälle zur Laufzeit über den ApiService aus der Datenbank.
