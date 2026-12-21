import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CaseService, istAbgeschlossen } from '../../services/case.service';
import { INTERESSENVERTRETUNG_LABELS, STATUS_CLASSES, STATUS_LABELS } from '../../models/case.model';
import { DocType, ICON_STROKE, PANEL_SECTIONS } from '../../models/document.model';
import { StatusPlanung } from '../status-planung/status-planung';

interface PanelDoc {
  type: DocType;
  cls: string;
  label: string;
  sub: string;
  svg: SafeHtml;
}

@Component({
  selector: 'app-detail-panel',
  imports: [StatusPlanung],
  templateUrl: './detail-panel.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './detail-panel.css',
})
export class DetailPanel {
  protected readonly svc = inject(CaseService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly statusLabels = STATUS_LABELS;
  protected readonly statusClasses = STATUS_CLASSES;
  protected readonly ivLabels = INTERESSENVERTRETUNG_LABELS;

  /** Abgeschlossener Fall: nur lesen, versteckt „Fall wieder öffnen …“ (#36) */
  protected readonly nurLesen = computed(() => istAbgeschlossen(this.svc.selectedCase()));
  protected readonly oeffnet = signal(false);

  /** Setzt einen abgeschlossenen Fall nach Rückfrage wieder auf „Aktiv“. */
  protected async wiederOeffnen(): Promise<void> {
    const c = this.svc.selectedCase();
    if (!c || this.oeffnet()) return;
    if (!confirm(`Den abgeschlossenen Fall von ${c.v} ${c.n} wieder öffnen? Er erhält den Status „Aktiv“ und kann wieder bearbeitet werden.`)) return;
    this.oeffnet.set(true);
    try {
      await this.svc.reopenCase(c.id);
    } catch {
      alert('Der Fall konnte nicht wieder geöffnet werden. Bitte versuchen Sie es erneut.');
    } finally {
      this.oeffnet.set(false);
    }
  }

  /** Dokumentabschnitte mit vorgerendertem (sicherem) SVG-Markup */
  protected readonly sections = PANEL_SECTIONS.map((sec) => ({
    title: sec.title,
    docs: sec.docs.map<PanelDoc>((d) => ({
      type: d.type,
      cls: d.cls,
      label: d.label,
      sub: d.sub,
      svg: this.sanitizer.bypassSecurityTrustHtml(
        `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke="${ICON_STROKE[d.cls]}">${d.icon}</svg>`,
      ),
    })),
  }));

  protected readonly open = computed(() => this.svc.selectedCase() !== null);
}
