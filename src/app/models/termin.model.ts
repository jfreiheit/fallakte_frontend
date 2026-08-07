import { DocType } from './document.model';

export type TerminStatus = 'geplant' | 'durchgefuehrt';

/** Ein Termin (geplant oder durchgeführt) zu einem BEM-Schritt */
export interface Termin {
  id: number;
  caseId: number;
  docType: DocType;
  /** ISO-Zeitstempel */
  datum: string;
  status: TerminStatus;
  notiz: string;
}

export const TERMIN_STATUS_LABELS: Record<TerminStatus, string> = {
  geplant: 'Geplant',
  durchgefuehrt: 'Durchgeführt',
};

/** BEM-Schritte, für die im Bereich "Status und Planung" Termine erfasst werden (Reihenfolge wie im Fachprozess) */
export const TERMIN_STEPS: { type: DocType; label: string }[] = [
  { type: 'anschreiben', label: 'Anschreiben' },
  { type: 'info', label: 'Informationsgespräch' },
  { type: 'analyse', label: 'Analyse' },
  { type: 'massnahmen', label: 'Maßnahmen' },
  { type: 'kfza', label: 'KFZA' },
  { type: 'vereinbarung', label: 'Vereinbarung' },
  { type: 'beendigung', label: 'Beendigungsprotokoll' },
];
