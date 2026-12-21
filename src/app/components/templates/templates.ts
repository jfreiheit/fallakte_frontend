import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CaseService } from '../../services/case.service';
import { DocType } from '../../models/document.model';

@Component({
  selector: 'app-templates',
  templateUrl: './templates.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './templates.css',
})
export class Templates {
  protected readonly svc = inject(CaseService);

  /** Öffnet eine Vorlage als Formular mit Platzhalter-Daten (Fall-ID 0) */
  protected openTemplate(type: DocType): void {
    this.svc.openForm(type, 0);
  }
}
