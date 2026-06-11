import { Component, inject } from '@angular/core';
import { CaseService } from './services/case.service';
import { Topbar } from './components/topbar/topbar';
import { NotifBanner } from './components/notif-banner/notif-banner';
import { Sidebar } from './components/sidebar/sidebar';
import { CaseList } from './components/case-list/case-list';
import { DetailPanel } from './components/detail-panel/detail-panel';
import { FormView } from './components/form-view/form-view';
import { Templates } from './components/templates/templates';
import { NewCaseModal } from './components/new-case-modal/new-case-modal';

@Component({
  selector: 'app-root',
  imports: [
    Topbar,
    NotifBanner,
    Sidebar,
    CaseList,
    DetailPanel,
    FormView,
    Templates,
    NewCaseModal,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly svc = inject(CaseService);
}
