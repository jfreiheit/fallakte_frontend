import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { BemCase, BemStatus } from '../models/case.model';
import { DocType } from '../models/document.model';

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
}

export interface KfzaPayload {
  sektor: string;
  answers: Record<string, number>;
  customBelastungen: { desc: string; value: number | null }[];
  criticalCount: number;
  totalQuestions: number;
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
    };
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

  /** Ein Formular/Dokument zu einem Fall speichern */
  saveDocument(caseId: number, type: DocType, payload: Record<string, unknown>): Observable<unknown> {
    return this.http.post(`${API_BASE}/cases/${caseId}/documents`, { type, payload });
  }

  /** Eine KFZA-Auswertung speichern */
  saveKfza(caseId: number, data: KfzaPayload): Observable<unknown> {
    return this.http.post(`${API_BASE}/cases/${caseId}/kfza`, data);
  }
}
