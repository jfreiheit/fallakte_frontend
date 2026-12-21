import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CaseService } from '../../services/case.service';
import { STATUS_CLASSES, STATUS_LABELS } from '../../models/case.model';

@Component({
  selector: 'app-case-list',
  templateUrl: './case-list.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './case-list.css',
})
export class CaseList {
  protected readonly svc = inject(CaseService);
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly statusClasses = STATUS_CLASSES;

  protected onSearch(value: string): void {
    this.svc.search.set(value);
  }

  protected onCompanyFilter(value: string): void {
    this.svc.setCompanyFilter(value === '' ? null : value);
  }
}
