import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { CaseService } from '../../services/case.service';
import { BemCase } from '../../models/case.model';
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
      if (['energie', 'gala', 'verkehr'].includes(sek) && !this.sector()) {
        this.sector.set(sek);
      }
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
    this.answers.set({});
    this.customBels.set([{ desc: '', value: null }]);
    this.submitted.set(false);
    this.activeTab.set('gesp');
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
