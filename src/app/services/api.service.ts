import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { BemCase, BemStatus } from '../models/case.model';
import { Attachment, DocType } from '../models/document.model';
import { Termin, TerminStatus } from '../models/termin.model';

/**
 * Basis-Pfad der REST-API – bewusst relativ ("/api").
 * Im Dev-Betrieb leitet der Angular-Proxy (proxy.conf.json) /api an
 * http://localhost:3000 weiter; im Deployment übernimmt dies ein
 * Reverse-Proxy (z. B. nginx). So muss keine absolute URL gepflegt werden.
 */
export const API_BASE = '/api';

/** Roh-Fall, wie ihn das Backend liefert (volle Feldnamen) */
interface ApiCase {
  id: number;
  vorname: string;
  nachname: string;
  status: BemStatus;
  berechtigtSeit: string;
  letzteAktivitaet: string;
  abteilung: string;
  firma: string;
  sektor: string;
  email: string;
  interessenvertretung: string[];
}

/** Eingabedaten zum Anlegen eines Falls */
export interface NewCaseInput {
  vorname: string;
  nachname: string;
  abteilung?: string;
  firma?: string;
  sektor?: string;
  email?: string;
  berechtigtSeit?: string;
  interessenvertretung?: string[];
  /** Nur beim Ändern; ein abgeschlossener Fall nimmt nur noch den Status an (#36) */
  status?: BemStatus;
}

/** Ein zu einem Fall gespeichertes Formulardokument */
export interface ApiFormDocument {
  id: number;
  caseId: number;
  type: DocType;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/** Vereinbarte Maßnahme zu einer kritischen KFZA-Frage (Schlüssel: Frage-ID) */
export interface KfzaMassnahme {
  vereinbart: boolean | null;
  titel: string;
}

export interface KfzaPayload {
  sektor: string;
  answers: Record<string, number>;
  customBelastungen: { desc: string; value: number | null }[];
  massnahmen?: Record<string, KfzaMassnahme>;
  criticalCount: number;
  totalQuestions: number;
}

/**
 * Gespeicherte KFZA-Auswertung, wie sie `GET /api/cases/:id/kfza` liefert. `answers` und
 * `customBelastungen` sind unverändertes JSON aus der Datenbank; ältere Datensätze können
 * davon abweichen (z. B. `customBelastungen` fehlt oder ist `null`).
 */
export interface KfzaAssessment {
  id: number;
  caseId: number;
  sektor: string;
  answers: unknown;
  customBelastungen: unknown;
  criticalCount: number;
  totalQuestions: number;
  createdAt: string;
  /** Seit Backend #83; ältere Antworten können es nicht enthalten */
  massnahmen?: unknown;
  updatedAt?: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  /** Backend-Fall → Frontend-Modell (kurze Schlüssel) */
  private toBemCase(c: ApiCase): BemCase {
    return {
      id: c.id,
      v: c.vorname,
      n: c.nachname,
      s: c.status,
      d: c.berechtigtSeit,
      la: c.letzteAktivitaet,
      ab: c.abteilung,
      firma: c.firma,
      sektor: c.sektor,
      email: c.email,
      interessenvertretung: c.interessenvertretung,
    };
  }

  /** Fall mit allen zugehörigen Daten löschen (204) */
  deleteCase(id: number): Observable<unknown> {
    return this.http.delete(`${API_BASE}/cases/${id}`);
  }

  getCases(): Observable<BemCase[]> {
    return this.http
      .get<ApiCase[]>(`${API_BASE}/cases`)
      .pipe(map((list) => list.map((c) => this.toBemCase(c))));
  }

  createCase(input: NewCaseInput): Observable<BemCase> {
    return this.http
      .post<ApiCase>(`${API_BASE}/cases`, input)
      .pipe(map((c) => this.toBemCase(c)));
  }

  /** Profildaten eines bestehenden Falls aktualisieren */
  updateCase(id: number, patch: Partial<NewCaseInput>): Observable<BemCase> {
    return this.http
      .patch<ApiCase>(`${API_BASE}/cases/${id}`, patch)
      .pipe(map((c) => this.toBemCase(c)));
  }

  /** Ein Formular/Dokument zu einem Fall speichern */
  saveDocument(caseId: number, type: DocType, payload: Record<string, unknown>): Observable<unknown> {
    return this.http.post(`${API_BASE}/cases/${caseId}/documents`, { type, payload });
  }

  /** Alle gespeicherten Formulardokumente eines Falls (neueste zuerst) */
  getDocuments(caseId: number): Observable<ApiFormDocument[]> {
    return this.http.get<ApiFormDocument[]>(`${API_BASE}/cases/${caseId}/documents`);
  }

  /** Eine KFZA-Auswertung speichern */
  saveKfza(caseId: number, data: KfzaPayload): Observable<unknown> {
    return this.http.post(`${API_BASE}/cases/${caseId}/kfza`, data);
  }

  /** Alle KFZA-Auswertungen eines Falls (neueste zuerst) */
  getKfza(caseId: number): Observable<KfzaAssessment[]> {
    return this.http.get<KfzaAssessment[]>(`${API_BASE}/cases/${caseId}/kfza`);
  }

  /** KFZA-Entwurf eines Falls (null, wenn es keinen gibt: 204) */
  getKfzaEntwurf(caseId: number): Observable<KfzaAssessment | null> {
    return this.http.get<KfzaAssessment | null>(`${API_BASE}/cases/${caseId}/kfza/entwurf`);
  }

  /** KFZA-Entwurf anlegen oder ersetzen (automatisches Speichern) */
  putKfzaEntwurf(caseId: number, data: KfzaPayload): Observable<KfzaAssessment> {
    return this.http.put<KfzaAssessment>(`${API_BASE}/cases/${caseId}/kfza/entwurf`, data);
  }

  /** KFZA-Entwurf verwerfen */
  deleteKfzaEntwurf(caseId: number): Observable<unknown> {
    return this.http.delete(`${API_BASE}/cases/${caseId}/kfza/entwurf`);
  }

  /** Vereinbarte Maßnahmen einer gespeicherten Auswertung ersetzen */
  patchKfzaMassnahmen(caseId: number, id: number, massnahmen: Record<string, KfzaMassnahme>): Observable<KfzaAssessment> {
    return this.http.patch<KfzaAssessment>(`${API_BASE}/cases/${caseId}/kfza/${id}/massnahmen`, { massnahmen });
  }

  /** Hochgeladene Dokumente eines BEM-Schritts abrufen */
  getAttachments(caseId: number, docType: DocType): Observable<Attachment[]> {
    return this.http.get<Attachment[]>(`${API_BASE}/cases/${caseId}/attachments`, {
      params: { docType },
    });
  }

  /** Ein Dokument (Word/PDF) zu einem BEM-Schritt hochladen */
  uploadAttachment(caseId: number, docType: DocType, file: File): Observable<Attachment> {
    const form = new FormData();
    form.append('docType', docType);
    form.append('file', file);
    return this.http.post<Attachment>(`${API_BASE}/cases/${caseId}/attachments`, form);
  }

  /** Ein hochgeladenes Dokument als Blob herunterladen */
  downloadAttachment(caseId: number, id: number): Observable<Blob> {
    return this.http.get(`${API_BASE}/cases/${caseId}/attachments/${id}/download`, {
      responseType: 'blob',
    });
  }

  /** Ein hochgeladenes Dokument löschen */
  deleteAttachment(caseId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/cases/${caseId}/attachments/${id}`);
  }

  /** Alle Termine eines Falls (Bereich "Status und Planung") */
  getTermine(caseId: number): Observable<Termin[]> {
    return this.http.get<Termin[]>(`${API_BASE}/cases/${caseId}/termine`);
  }

  /** Einen neuen Termin zu einem BEM-Schritt anlegen */
  createTermin(
    caseId: number,
    input: { docType: DocType; datum: string; status: TerminStatus; notiz: string },
  ): Observable<Termin> {
    return this.http.post<Termin>(`${API_BASE}/cases/${caseId}/termine`, input);
  }

  /** Einen bestehenden Termin aktualisieren (Datum, Status, Notiz) */
  updateTermin(
    caseId: number,
    id: number,
    patch: Partial<{ datum: string; status: TerminStatus; notiz: string }>,
  ): Observable<Termin> {
    return this.http.patch<Termin>(`${API_BASE}/cases/${caseId}/termine/${id}`, patch);
  }

  /** Einen Termin löschen */
  deleteTermin(caseId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/cases/${caseId}/termine/${id}`);
  }
}
