import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CaseService } from '../../services/case.service';
import { BemCase } from '../../models/case.model';
import { KfzaAssessment } from '../../services/api.service';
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
  templateUrl: './kfza-form.html',
  styleUrl: './kfza-form.css',
})
export class KfzaForm {
  readonly case = input.required<BemCase>();
  private readonly svc = inject(CaseService);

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

    // Gespeicherte Auswertungen laden, sobald der Fall feststeht (nicht in der Vorlagen-Vorschau)
    effect(() => {
      const caseId = this.case().id;
      untracked(() => this.auswertungenLaden(caseId));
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

  protected reset(): void {
    this.angezeigt.set(null);
    this.answers.set({});
    this.customBels.set([{ desc: '', value: null }]);
    this.submitted.set(false);
    this.activeTab.set('gesp');
  }

  // --- Gespeicherte Auswertungen ---
  private async auswertungenLaden(caseId: number): Promise<void> {
    this.auswertungen.set([]);
    this.ladefehler.set(false);
    if (caseId === 0) return;
    try {
      const liste = await this.svc.loadKfza(caseId);
      // Fall inzwischen gewechselt: Antwort verwerfen
      if (this.case().id !== caseId) return;
      this.auswertungen.set(liste);
      // Neueste anzeigen, solange noch nichts eingegeben wurde
      if (liste.length > 0 && !this.submitted() && this.answeredCount() === 0) {
        this.anzeigen(liste[0]);
      }
    } catch {
      if (this.case().id === caseId) this.ladefehler.set(true);
    }
  }

  /** Eine gespeicherte Auswertung in der Ergebnisansicht zeigen (nur lesen) */
  protected anzeigen(a: KfzaAssessment): void {
    this.angezeigt.set(a);
    this.answers.set(antwortenAus(a.answers));
    this.sector.set(a.sektor ?? '');
    const bels = belastungenAus(a.customBelastungen);
    this.customBels.set(bels.length > 0 ? bels : [{ desc: '', value: null }]);
    this.submitted.set(true);
    this.activeTab.set('gesp');
  }

  /** Angezeigte Auswertung als Vorlage für einen neuen Bogen übernehmen */
  protected alsVorlage(): void {
    this.angezeigt.set(null);
    this.submitted.set(false);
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
    try {
      await this.svc.saveKfza(this.case().id, {
        sektor: this.sector(),
        answers: this.answers(),
        customBelastungen: this.customBels(),
        criticalCount: this.critCount(),
        totalQuestions: this.totalQuestions,
      });
      alert('Ergebnisse gespeichert.');
      this.svc.showList();
    } catch {
      alert('Speichern fehlgeschlagen. Läuft der API-Server?');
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
