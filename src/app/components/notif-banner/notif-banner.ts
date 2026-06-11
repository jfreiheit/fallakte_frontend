import { Component, inject } from '@angular/core';
import { CaseService } from '../../services/case.service';

@Component({
  selector: 'app-notif-banner',
  templateUrl: './notif-banner.html',
  styleUrl: './notif-banner.css',
})
export class NotifBanner {
  protected readonly svc = inject(CaseService);
}
