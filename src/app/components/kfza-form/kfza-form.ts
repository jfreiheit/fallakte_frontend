import {
  Component,
  ElementRef,
  afterRenderEffect,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CaseService, fehlerText, istAbgeschlossen, NUR_LESEN_MELDUNG } from '../../services/case.service';
import { BemCase } from '../../models/case.model';
import { API_BASE, KfzaAssessment, KfzaMassnahme, KfzaPayload } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import {
  KFZA_GROUPS,
  KFZA_MEASURES,
  KFZA_SECTOR_NAMES,
  KfzaQuestion,
  isCritical,
} from '../../models/kfza.model';

interface CustomBel {
  desc: string;
  value: number | null;
}

@Component({
  selector: 'app-kfza-form',
  imports: [NgTemplateOutlet],
  host: { '(window:pagehide)': 'beimVerlassen()' },
  templateUrl: './kfza-form.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './kfza-form.css',
})
export class KfzaForm implements OnDestroy {
  readonly case = input.required<BemCase>();

  /** Abgeschlossener Fall: nur gespeicherte Auswertungen lesen, kein Entwurf, keine Maßnahmen (#36) */
  protected readonly nurLesen = computed(() => istAbgeschlossen(this.case()));
  private readonly svc = inject(CaseService);
  private readonly auth = inject(AuthService);

  /** Wartezeit nach der letzten Änderung, bevor der Entwurf gespeichert wird */
  static readonly SPEICHERN_NACH_MS = 1500;
  /** Erneuter Versuch nach einem Fehler beim Speichern des Entwurfs */
  static readonly ERNEUT_NACH_MS = 10000;

  protected readonly groups = KFZA_GROUPS;
  protected readonly scale = [1, 2, 3, 4, 5];

  protected readonly answers = signal<Record<string, number>>({});
  protected readonly sector = signal('');
  protected readonly customBels = signal<CustomBel[]>([{ desc: '', value: null }]);
  protected readonly submitted = signal(false);
  protected readonly activeTab = signal<'gesp' | 'mass'>('gesp');

  /** Gespeicherte Auswertungen des Falls, neueste zuerst */
  protected readonly auswertungen = signal<KfzaAssessment[]>([]);
  /** Angezeigte gespeicherte Auswertung (nur lesen) oder null, wenn ein Bogen bearbeitet wird */
  protected readonly angezeigt = signal<KfzaAssessment | null>(null);
  protected readonly ladefehler = signal(false);

  /** Vereinbarte Maßnahmen je kritischer Frage */
  protected readonly massnahmen = signal<Record<string, KfzaMassnahme>>({});
  /** Laden abgeschlossen: erst dann wird automatisch gespeichert */
  private readonly geladen = signal(false);
  /** Es gibt auf dem Server einen Entwurf zu diesem Fall */
  protected readonly entwurfVorhanden = signal(false);
  /** Zeitpunkt des fortgesetzten Entwurfs (Hinweis „Entwurf vom … wird fortgesetzt“) */
  protected readonly fortgesetztVom = signal<string | null>(null);
  /** Zustand des automatischen Speicherns */
  protected readonly speicherStatus = signal<'' | 'speichert' | 'gespeichert' | 'fehler'>('');
  protected readonly gespeichertUm = signal<string>('');
  /** Zuletzt an den Server gesendeter Stand (JSON), um unnötiges Speichern zu vermeiden */
  private zuletztGesendet = '';
  private timer: ReturnType<typeof setTimeout> | null = null;
  private laufend: Promise<void> | null = null;
  protected readonly massnahmenStatus = signal<'' | 'speichert' | 'gespeichert' | 'fehler'>('');

  /** Alle Fragen flach */
  private readonly allQuestions = KFZA_GROUPS.flatMap((g) =>
    g.subs.flatMap((s) => s.questions),
  );
  protected readonly totalQuestions = this.allQuestions.length;

  private readonly chartCanvas =
    viewChild<ElementRef<HTMLCanvasElement>>('kfzaChart');

  constructor() {
    // Sektor aus dem Fall übernehmen, falls unterstützt
    afterRenderEffect(() => {
      const sek = this.case().sektor;
      if (['energie', 'gala', 'verkehr'].includes(sek) && !this.sector() && !this.angezeigt()) {
        this.sector.set(sek);
      }
    });

    // Entwurf und gespeicherte Auswertungen laden, sobald der Fall feststeht (nicht in der Vorlagen-Vorschau)
    effect(() => {
      const caseId = this.case().id;
      untracked(() => this.auswertungenLaden(caseId));
    });

    // Automatisches Speichern des Entwurfs: kurz nach jeder Änderung am Bogen (nicht beim Lesen einer Auswertung)
    effect(() => {
      const stand = JSON.stringify(this.entwurfDaten());
      const bearbeiten = this.geladen() && !this.angezeigt() && this.case().id !== 0 && !this.nurLesen();
      untracked(() => {
        if (bearbeiten && stand !== this.zuletztGesendet) this.planen(KfzaForm.SPEICHERN_NACH_MS);
      });
    });

    // Tortendiagramm zeichnen, sobald die Ergebnisansicht sichtbar ist
    afterRenderEffect(() => {
      if (!this.submitted() || this.activeTab() !== 'gesp') return;
      const canvas = this.chartCanvas()?.nativeElement;
      if (!canvas) return;
      this.drawChart(canvas);
    });
  }

  protected answeredCount = computed(() => Object.keys(this.answers()).length);

  protected submitEnabled = computed(
    () => this.answeredCount() >= this.totalQuestions,
  );

  /** Fortschritt pro Gruppe */
  protected groupProgress(groupId: string): { answered: number; total: number; pct: number } {
    const g = KFZA_GROUPS.find((x) => x.id === groupId)!;
    const ids = g.subs.flatMap((s) => s.questions.map((q) => q.id));
    const a = this.answers();
    const answered = ids.filter((id) => a[id] != null).length;
    return { answered, total: ids.length, pct: ids.length ? (answered / ids.length) * 100 : 0 };
  }

  protected subProgress(questions: KfzaQuestion[]): { answered: number; total: number } {
    const a = this.answers();
    return { answered: questions.filter((q) => a[q.id] != null).length, total: questions.length };
  }

  /** Antwortskala-Beschriftungen je nach Gruppentyp */
  protected labels(groupId: string): string[] {
    return groupId === 'stressoren'
      ? ['trifft gar<br>nicht zu', 'trifft wenig zu', 'trifft mittel-<br>mäßig zu', 'trifft überwie-<br>gend zu', 'trifft völlig zu']
      : ['sehr<br>wenig', 'ziemlich<br>wenig', 'etwas', 'ziemlich<br>viel', 'sehr<br>viel'];
  }

  protected select(qId: string, v: number): void {
    this.answers.update((a) => ({ ...a, [qId]: v }));
  }

  protected rowClass(qId: string): string {
    const v = this.answers()[qId];
    if (v == null) return '';
    if (v <= 2) return 'answered-ok';
    if (v === 3) return 'answered-mid';
    return 'answered-crit';
  }

  /** Handlungsbedarf-Badge für eine Frage */
  protected handlungsbedarf(qId: string): { text: string; cls: string } {
    const v = this.answers()[qId];
    if (v == null) return { text: 'N/A', cls: 'na' };
    const crit = isCritical(qId, v);
    return { text: crit ? 'Ja' : 'Nein', cls: crit ? 'ja' : 'nein' };
  }

  // --- Custom Belastungen ---
  protected setCustomValue(index: number, v: number): void {
    this.customBels.update((list) =>
      list.map((b, i) => (i === index ? { ...b, value: v } : b)),
    );
  }

  protected setCustomDesc(index: number, desc: string): void {
    this.customBels.update((list) =>
      list.map((b, i) => (i === index ? { ...b, desc } : b)),
    );
  }

  protected customHb(value: number | null): { text: string; cls: string } {
    if (value == null) return { text: 'N/A', cls: 'na' };
    return value >= 4 ? { text: 'Ja', cls: 'ja' } : { text: 'Nein', cls: 'nein' };
  }

  protected addCustomBel(): void {
    this.customBels.update((list) => [...list, { desc: '', value: null }]);
  }

  protected removeCustomBel(index: number): void {
    this.customBels.update((list) => list.filter((_, i) => i !== index));
  }

  // --- Auswertung ---
  protected submit(): void {
    if (!this.submitEnabled()) return;
    this.submitted.set(true);
    this.activeTab.set('gesp');
  }

  /** „Neu ausfüllen“: leerer Bogen; ein vorhandener Entwurf wird (nach Rückfrage) beim nächsten Speichern ersetzt */
  protected reset(): void {
    if (!this.entwurfErsetzenErlaubt()) return;
    this.leeren();
    this.fortgesetztVom.set(null);
    // Ein vorhandener Entwurf wird sofort durch den leeren Bogen ersetzt; sonst entsteht erst bei der ersten Eingabe einer
    this.zuletztGesendet = this.entwurfVorhanden() ? '' : JSON.stringify(this.entwurfDaten());
  }

  private leeren(): void {
    this.angezeigt.set(null);
    this.answers.set({});
    this.customBels.set([{ desc: '', value: null }]);
    this.massnahmen.set({});
    this.submitted.set(false);
    this.activeTab.set('gesp');
  }

  // --- Gespeicherte Auswertungen und Entwurf ---
  private async auswertungenLaden(caseId: number): Promise<void> {
    this.geladen.set(false);
    this.auswertungen.set([]);
    this.ladefehler.set(false);
    this.entwurfVorhanden.set(false);
    this.fortgesetztVom.set(null);
    if (caseId === 0) return;
    try {
      const [liste, entwurf] = await Promise.all([this.svc.loadKfza(caseId), this.svc.loadKfzaEntwurf(caseId)]);
      // Fall inzwischen gewechselt: Antwort verwerfen
      if (this.case().id !== caseId) return;
      this.auswertungen.set(liste);
      if (this.nurLesen()) {
        // Abgeschlossen: neueste Auswertung zeigen; ein liegengebliebener Entwurf wird nicht geöffnet
        if (liste.length > 0) this.anzeigen(liste[0]);
      } else if (entwurf) {
        this.entwurfFortsetzen(entwurf);
      } else if (liste.length > 0 && !this.submitted() && this.answeredCount() === 0) {
        // Neueste anzeigen, solange noch nichts eingegeben wurde
        this.anzeigen(liste[0]);
      }
    } catch {
      if (this.case().id !== caseId) return;
      this.ladefehler.set(true);
    }
    // Ab jetzt gilt der geladene (oder leere) Stand als gespeichert
    this.zuletztGesendet = JSON.stringify(this.entwurfDaten());
    this.geladen.set(true);
  }

  private entwurfFortsetzen(e: KfzaAssessment): void {
    this.angezeigt.set(null);
    this.answers.set(antwortenAus(e.answers));
    this.sector.set(e.sektor ?? '');
    const bels = belastungenAus(e.customBelastungen);
    this.customBels.set(bels.length > 0 ? bels : [{ desc: '', value: null }]);
    this.massnahmen.set(massnahmenAus(e.massnahmen));
    this.submitted.set(false);
    this.activeTab.set('gesp');
    this.entwurfVorhanden.set(true);
    this.fortgesetztVom.set(e.updatedAt ?? e.createdAt);
  }

  /** Daten des Bogens, wie sie als Entwurf oder Auswertung gespeichert werden */
  private readonly entwurfDaten = computed<KfzaPayload>(() => ({
    sektor: this.sector(),
    answers: this.answers(),
    customBelastungen: this.customBels(),
    massnahmen: this.massnahmenKritisch(),
    criticalCount: this.critCount(),
    totalQuestions: this.totalQuestions,
  }));

  /** Maßnahmen nur zu Fragen, die (noch) kritisch sind – z. B. nach „Als Vorlage übernehmen“ */
  private readonly massnahmenKritisch = computed(() => {
    const kritisch = new Set(this.criticalQs().map((q) => q.id));
    return Object.fromEntries(Object.entries(this.massnahmen()).filter(([id]) => kritisch.has(id)));
  });

  private planen(ms: number): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.entwurfSpeichern();
    }, ms);
  }

  /** Speichert den aktuellen Stand als Entwurf, falls er sich seit dem letzten Senden geändert hat. */
  private entwurfSpeichern(): Promise<void> {
    const caseId = this.case().id;
    const daten = this.entwurfDaten();
    const stand = JSON.stringify(daten);
    if (caseId === 0 || this.angezeigt() || stand === this.zuletztGesendet) return Promise.resolve();
    this.speicherStatus.set('speichert');
    const vorher = this.laufend ?? Promise.resolve();
    const lauf = vorher.then(async () => {
      try {
        await this.svc.saveKfzaEntwurf(caseId, daten);
        this.zuletztGesendet = stand;
        this.entwurfVorhanden.set(true);
        this.gespeichertUm.set(new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
        this.speicherStatus.set('gespeichert');
      } catch {
        this.speicherStatus.set('fehler');
        this.planen(KfzaForm.ERNEUT_NACH_MS);
      }
    });
    this.laufend = lauf.finally(() => {
      if (this.laufend === lauf) this.laufend = null;
    });
    return lauf;
  }

  /** Ausstehendes Speichern sofort ausführen bzw. abwarten */
  private async entwurfSichern(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
      await this.entwurfSpeichern();
    }
    await this.laufend;
  }

  /** Ausstehendes automatisches Speichern abbrechen und laufendes abwarten */
  private async speichernStoppen(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    await this.laufend;
  }

  ngOnDestroy(): void {
    // Beim Verlassen der KFZA (Navigation in der App) ausstehende Änderungen noch senden
    void this.entwurfSichern();
  }

  /** Beim Schließen des Tabs oder Neuladen: ausstehende Änderungen per keepalive senden */
  protected beimVerlassen(): void {
    const caseId = this.case().id;
    const daten = this.entwurfDaten();
    const stand = JSON.stringify(daten);
    if (!this.timer || caseId === 0 || this.angezeigt() || stand === this.zuletztGesendet) return;
    clearTimeout(this.timer);
    this.timer = null;
    const token = this.auth.token();
    void fetch(`${API_BASE}/cases/${caseId}/kfza/entwurf`, {
      method: 'PUT',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: stand,
    }).catch(() => undefined);
    this.zuletztGesendet = stand;
  }

  /** Entwurf verwerfen und mit leerem Bogen bzw. der neuesten Auswertung weitermachen */
  protected async entwurfVerwerfen(): Promise<void> {
    if (!confirm('Entwurf verwerfen? Ihre bisherigen Eingaben gehen verloren.')) return;
    await this.speichernStoppen();
    try {
      await this.svc.discardKfzaEntwurf(this.case().id);
    } catch {
      alert('Der Entwurf konnte nicht verworfen werden. Bitte versuchen Sie es erneut.');
      return;
    }
    this.entwurfVorhanden.set(false);
    this.fortgesetztVom.set(null);
    this.speicherStatus.set('');
    this.leeren();
    const neueste = this.auswertungen()[0];
    if (neueste) this.anzeigen(neueste);
    this.zuletztGesendet = JSON.stringify(this.entwurfDaten());
  }

  /** Vor dem Ersetzen eines Entwurfs mit Antworten nachfragen */
  private entwurfErsetzenErlaubt(): boolean {
    return (
      !this.entwurfVorhanden() ||
      (this.answeredCount() === 0 && !this.angezeigt()) ||
      confirm('Es gibt einen nicht abgeschlossenen Entwurf. Soll er ersetzt werden?')
    );
  }

  /** Eine gespeicherte Auswertung in der Ergebnisansicht zeigen (nur lesen) */
  protected anzeigen(a: KfzaAssessment): void {
    this.angezeigt.set(a);
    this.answers.set(antwortenAus(a.answers));
    this.sector.set(a.sektor ?? '');
    const bels = belastungenAus(a.customBelastungen);
    this.customBels.set(bels.length > 0 ? bels : [{ desc: '', value: null }]);
    this.massnahmen.set(massnahmenAus(a.massnahmen));
    this.massnahmenStatus.set('');
    this.submitted.set(true);
    this.activeTab.set('gesp');
  }

  /** Angezeigte Auswertung als Vorlage für einen neuen Bogen übernehmen (wird als Entwurf gespeichert) */
  protected alsVorlage(): void {
    if (!this.entwurfErsetzenErlaubt()) return;
    this.angezeigt.set(null);
    this.fortgesetztVom.set(null);
    this.submitted.set(false);
  }

  // --- Maßnahmen ---
  protected massnahme(qId: string): KfzaMassnahme {
    return this.massnahmen()[qId] ?? { vereinbart: null, titel: '' };
  }

  protected setVereinbart(qId: string, vereinbart: boolean): void {
    this.massnahmen.update((m) => ({ ...m, [qId]: { ...this.massnahme(qId), vereinbart } }));
    this.massnahmenStatus.set('');
  }

  protected setTitel(qId: string, titel: string): void {
    this.massnahmen.update((m) => ({ ...m, [qId]: { ...this.massnahme(qId), titel } }));
    this.massnahmenStatus.set('');
  }

  /** Maßnahmen einer gespeicherten Auswertung wurden geändert */
  protected massnahmenGeaendert = computed(() => {
    const a = this.angezeigt();
    return !!a && JSON.stringify(this.massnahmenKritisch()) !== JSON.stringify(massnahmenAus(a.massnahmen));
  });

  /** Maßnahmen der angezeigten (gespeicherten) Auswertung speichern */
  protected async massnahmenSpeichern(): Promise<void> {
    const a = this.angezeigt();
    if (!a) return;
    this.massnahmenStatus.set('speichert');
    try {
      const neu = await this.svc.saveKfzaMassnahmen(this.case().id, a.id, this.massnahmenKritisch());
      const aktualisiert = { ...a, massnahmen: neu.massnahmen, updatedAt: neu.updatedAt };
      this.angezeigt.set(aktualisiert);
      this.auswertungen.update((l) => l.map((x) => (x.id === a.id ? aktualisiert : x)));
      this.massnahmenStatus.set('gespeichert');
    } catch (e) {
      this.massnahmenStatus.set('fehler');
      if ((e as { status?: number } | null)?.status === 409) alert(NUR_LESEN_MELDUNG);
    }
  }

  /** Eingetragene weitere Belastungen (für die Ergebnisansicht) */
  protected beschriebeneBelastungen = computed(() =>
    this.customBels().filter((b) => b.desc.trim() !== '' || b.value != null),
  );

  protected datum(iso: string): string {
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? iso
      : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  protected async saved(): Promise<void> {
    if (this.case().id === 0) {
      alert('Dies ist eine Vorlagen-Vorschau. Bitte öffnen Sie die KFZA aus einer konkreten Fallakte, um zu speichern.');
      return;
    }
    // Kein automatisches Speichern mehr nach dem Abschließen (würde den Entwurf neu anlegen)
    await this.speichernStoppen();
    try {
      await this.svc.saveKfza(this.case().id, this.entwurfDaten());
      this.zuletztGesendet = JSON.stringify(this.entwurfDaten());
      this.entwurfVorhanden.set(false);
      this.geladen.set(false);
      alert('Ergebnisse gespeichert.');
      this.svc.showList();
    } catch (e) {
      alert(fehlerText(e, 'Speichern fehlgeschlagen. Läuft der API-Server?'));
      // Entwurf weiter automatisch sichern
      this.planen(KfzaForm.SPEICHERN_NACH_MS);
    }
  }

  protected switchTab(tab: 'gesp' | 'mass'): void {
    this.activeTab.set(tab);
  }

  protected readonly sectorNames: Partial<Record<string, string>> = KFZA_SECTOR_NAMES;
  protected sectorName = computed(() => KFZA_SECTOR_NAMES[this.sector()] ?? '');

  /** Kritisch bewertete Fragen */
  protected criticalQs = computed(() => {
    const a = this.answers();
    return this.allQuestions.filter((q) => a[q.id] != null && isCritical(q.id, a[q.id]));
  });

  protected critCount = computed(() => this.criticalQs().length);

  /** Gruppen mit kritischen Fragen, jeweils mit Maßnahmen */
  protected criticalByGroup = computed(() => {
    const crit = this.criticalQs();
    const sektor = this.sector();
    return KFZA_GROUPS.map((g) => {
      const groupQuestionIds = new Set(g.subs.flatMap((s) => s.questions.map((q) => q.id)));
      const qs = crit.filter((q) => groupQuestionIds.has(q.id));
      return {
        label: g.label,
        rows: qs.map((q) => {
          const m = KFZA_MEASURES[q.id];
          const grunde = m ? m.grunde : ['Im Gespräch klären.'];
          const massnahmenAllg = m ? m.massnahmen_allg : [];
          const massnahmenSektor =
            sektor && m && m.massnahmen[sektor] ? m.massnahmen[sektor] : [];
          const hasAny = massnahmenAllg.length > 0 || massnahmenSektor.length > 0;
          return {
            text: q.text,
            grunde,
            massnahmenAllg,
            massnahmenSektor,
            fallback: hasAny ? null : 'Gemeinsam im Gespräch entwickeln.',
          };
        }),
      };
    }).filter((g) => g.rows.length > 0);
  });

  private drawChart(canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const total = this.totalQuestions;
    const crit = this.critCount();
    const data = [crit, total - crit];
    const colors = ['#7A2352', '#CBE2DB'];
    let start = -Math.PI / 2;
    data.forEach((val, i) => {
      const slice = (val / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(80, 80);
      ctx.arc(80, 80, 75, start, start + slice);
      ctx.closePath();
      ctx.fillStyle = colors[i];
      ctx.fill();
      start += slice;
    });
    ctx.beginPath();
    ctx.arc(80, 80, 40, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
}

/** Antworten aus gespeichertem JSON; nur Zahlen 1–5 werden übernommen. */
function antwortenAus(roh: unknown): Record<string, number> {
  if (roh == null || typeof roh !== 'object' || Array.isArray(roh)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(roh as Record<string, unknown>)) {
    if (typeof v === 'number' && v >= 1 && v <= 5) out[k] = v;
  }
  return out;
}

/** Weitere Belastungen aus gespeichertem JSON; fehlt oder ist kaputt → leere Liste. */
function belastungenAus(roh: unknown): CustomBel[] {
  if (!Array.isArray(roh)) return [];
  return roh
    .filter((b): b is Record<string, unknown> => b != null && typeof b === 'object')
    .map((b) => ({
      desc: typeof b['desc'] === 'string' ? b['desc'] : '',
      value: typeof b['value'] === 'number' && b['value'] >= 1 && b['value'] <= 5 ? b['value'] : null,
    }));
}

/** Maßnahmen aus gespeichertem JSON; ungültige Einträge werden übergangen. */
function massnahmenAus(roh: unknown): Record<string, KfzaMassnahme> {
  if (roh == null || typeof roh !== 'object' || Array.isArray(roh)) return {};
  const out: Record<string, KfzaMassnahme> = {};
  for (const [k, v] of Object.entries(roh as Record<string, unknown>)) {
    if (v == null || typeof v !== 'object') continue;
    const m = v as Record<string, unknown>;
    out[k] = {
      vereinbart: typeof m['vereinbart'] === 'boolean' ? m['vereinbart'] : null,
      titel: typeof m['titel'] === 'string' ? m['titel'] : '',
    };
  }
  return out;
}
