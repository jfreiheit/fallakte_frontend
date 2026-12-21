import {
  Component,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CaseService, fehlerText } from '../../services/case.service';
import { Attachment, DocType } from '../../models/document.model';

const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'];
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB, muss zum Backend-Limit passen

@Component({
  selector: 'app-attachments',
  templateUrl: './attachments.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './attachments.css',
})
export class Attachments {
  readonly caseId = input.required<number>();
  readonly docType = input.required<DocType>();
  /** Abgeschlossener Fall: nur anzeigen und herunterladen (#36) */
  readonly nurLesen = input(false);

  private readonly svc = inject(CaseService);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  protected readonly items = signal<Attachment[]>([]);
  protected readonly loading = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // Bei Wechsel des Falls oder BEM-Schritts die Dokumentenliste neu laden
    effect(() => {
      const caseId = this.caseId();
      const docType = this.docType();
      this.reload(caseId, docType);
    });
  }

  private reload(caseId: number, docType: DocType): void {
    this.loading.set(true);
    this.error.set(null);
    this.svc
      .listAttachments(caseId, docType)
      .then((list) => this.items.set(list))
      .catch(() => this.error.set('Dokumente konnten nicht geladen werden.'))
      .finally(() => this.loading.set(false));
  }

  protected triggerUpload(): void {
    this.fileInput()?.nativeElement.click();
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      this.error.set('Nur Word- (.doc, .docx) und PDF-Dateien sind erlaubt.');
      input.value = '';
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      this.error.set('Datei ist zu groß (max. 20 MB).');
      input.value = '';
      return;
    }

    this.error.set(null);
    this.uploading.set(true);
    this.svc
      .uploadAttachment(this.caseId(), this.docType(), file)
      .then((created) => this.items.update((list) => [created, ...list]))
      .catch((e) => this.error.set(fehlerText(e, 'Hochladen fehlgeschlagen. Läuft der API-Server?')))
      .finally(() => {
        this.uploading.set(false);
        input.value = '';
      });
  }

  protected download(item: Attachment): void {
    this.svc
      .downloadAttachment(this.caseId(), item.id)
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.filename;
        a.click();
        URL.revokeObjectURL(url);
      })
      .catch(() => this.error.set('Download fehlgeschlagen.'));
  }

  protected remove(item: Attachment): void {
    if (!confirm(`"${item.filename}" wirklich löschen?`)) return;
    this.svc
      .deleteAttachment(this.caseId(), item.id)
      .then(() => this.items.update((list) => list.filter((i) => i.id !== item.id)))
      .catch((e) => this.error.set(fehlerText(e, 'Löschen fehlgeschlagen.')));
  }

  protected formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  protected formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
