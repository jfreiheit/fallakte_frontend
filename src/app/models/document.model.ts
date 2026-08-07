/** Die verschiedenen Formular-/Dokumenttypen einer BEM-Fallakte */
export type DocType =
  | 'anschreiben'
  | 'datenschutz'
  | 'info'
  | 'analyse'
  | 'massnahmen'
  | 'beendigung'
  | 'kfza'
  | 'vereinbarung';

/** BEM-Schritte, denen laut Fachanforderung Dokumente (Word/PDF) zugeordnet werden können */
export const ATTACHMENT_DOC_TYPES: DocType[] = [
  'info',
  'analyse',
  'massnahmen',
  'beendigung',
  'kfza',
  'vereinbarung',
];

/** Ein zu einem BEM-Schritt hochgeladenes Dokument (Word/PDF) */
export interface Attachment {
  id: number;
  caseId: number;
  docType: DocType;
  /** Ursprünglicher Dateiname, wie hochgeladen */
  filename: string;
  mimeType: string;
  /** Größe in Byte */
  size: number;
  uploadedAt: string;
}

export interface DocItem {
  type: DocType;
  /** Icon-Hintergrundklasse: dic-t | dic-b | dic-p */
  cls: 'dic-t' | 'dic-b' | 'dic-p';
  /** SVG-Pfad-Inhalt des Icons */
  icon: string;
  label: string;
  sub: string;
}

/** Stroke-Farbe je Icon-Hintergrund */
export const ICON_STROKE: Record<DocItem['cls'], string> = {
  'dic-t': '#3a8a7e',
  'dic-b': '#7A2352',
  'dic-p': '#7A2352',
};

/** Dokumente, gruppiert wie in der Detail-Ansicht */
export const PANEL_SECTIONS: { title: string; docs: DocItem[] }[] = [
  {
    title: 'Vor BEM-Beginn',
    docs: [
      { type: 'anschreiben', cls: 'dic-b', label: 'Anschreiben', sub: 'Teilnahmeentscheidung', icon: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>' },
      { type: 'datenschutz', cls: 'dic-t', label: 'Datenschutzerklärung', sub: 'Zur Einsicht', icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>' },
    ],
  },
  {
    title: 'Dokumentation',
    docs: [
      { type: 'info', cls: 'dic-t', label: 'Informationsgespräch', sub: 'Dokumentation', icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' },
      { type: 'analyse', cls: 'dic-t', label: 'Analyse', sub: 'Dokumentation', icon: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>' },
      { type: 'massnahmen', cls: 'dic-p', label: 'Maßnahmen', sub: 'Dokumentation', icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>' },
      { type: 'beendigung', cls: 'dic-b', label: 'Beendigungsprotokoll', sub: 'Abschluss', icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>' },
      { type: 'kfza', cls: 'dic-t', label: 'KFZA', sub: 'Kurzfragebogen', icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>' },
      { type: 'vereinbarung', cls: 'dic-p', label: 'Vereinbarung', sub: 'Schriftliche Vereinbarung', icon: '<path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>' },
    ],
  },
];
