import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { CaseService } from '../../services/case.service';
import { BemStatus } from '../../models/case.model';

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './sidebar.css',
})
export class Sidebar {
  protected readonly svc = inject(CaseService);

  /** Aktive Navigation: "Meine BEM-Fälle" wenn Listenansicht aktiv */
  protected readonly listActive = computed(
    () => this.svc.view() === 'list',
  );
  protected readonly templatesActive = computed(
    () => this.svc.view() === 'templates',
  );

  protected setFilter(s: BemStatus | null): void {
    this.svc.setFilter(s);
    this.svc.showList();
  }
}
