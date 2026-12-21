import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { AuthService } from './services/auth.service';
import { CaseService } from './services/case.service';
import { Login } from './components/login/login';
import { Topbar } from './components/topbar/topbar';
import { NotifBanner } from './components/notif-banner/notif-banner';
import { Sidebar } from './components/sidebar/sidebar';
import { CaseList } from './components/case-list/case-list';
import { DetailPanel } from './components/detail-panel/detail-panel';
import { FormView } from './components/form-view/form-view';
import { Templates } from './components/templates/templates';
import { NewCaseModal } from './components/new-case-modal/new-case-modal';
import { EditCaseModal } from './components/edit-case-modal/edit-case-modal';
import { DeleteCaseModal } from './components/delete-case-modal/delete-case-modal';
import { UserManagement } from './components/user-management/user-management';
import { ChangePassword } from './components/change-password/change-password';

@Component({
  selector: 'app-root',
  imports: [
    Login,
    Topbar,
    NotifBanner,
    Sidebar,
    CaseList,
    DetailPanel,
    FormView,
    Templates,
    NewCaseModal,
    EditCaseModal,
    DeleteCaseModal,
    UserManagement,
    ChangePassword,
  ],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.css',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly svc = inject(CaseService);
}
