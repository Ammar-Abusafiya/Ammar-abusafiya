import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, debounceTime, EMPTY, finalize, startWith, Subject, switchMap } from 'rxjs';
import { apiError } from '../api-error';
import { TaskInput, TaskItem, TasksService, taskStatuses } from './tasks.service';

function localDateTime(iso: string): string {
  const date = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return String(date.getFullYear()).padStart(4, '0') + '-' + two(date.getMonth() + 1) + '-' + two(date.getDate()) +
    'T' + two(date.getHours()) + ':' + two(date.getMinutes()) + ':' + two(date.getSeconds());
}

@Component({
  selector: 'app-tasks-page',
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './tasks-page.component.html',
})
export class TasksPageComponent {
  private readonly api = inject(TasksService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload = new Subject<void>();
  private readonly editDialog = viewChild.required<ElementRef<HTMLDialogElement>>('editDialog');
  private readonly deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deleteDialog');

  readonly statuses = taskStatuses;
  readonly tasks = signal<TaskItem[]>([]);
  readonly status = signal<number | null>(this.readStatus(this.route.snapshot.queryParamMap.get('status')));
  readonly search = new FormControl('', { nonNullable: true });
  readonly page = signal(1);
  readonly pageSize = 8;
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.tasks().length / this.pageSize)));
  readonly pageRows = computed(() => this.tasks().slice((this.page() - 1) * this.pageSize, this.page() * this.pageSize));
  readonly previous = (page: number) => Math.max(1, page - 1);
  readonly next = (page: number) => Math.min(this.pageCount(), page + 1);
  readonly loading = signal(true);
  readonly listError = signal('');
  readonly feedback = signal('');
  private readonly editingTask = signal<TaskItem | null>(null);
  readonly editingId = computed(() => this.editingTask()?.id ?? null);
  readonly opening = signal(false);
  readonly saving = signal(false);
  readonly editError = signal('');
  readonly deleting = signal<TaskItem | null>(null);
  readonly deletePending = signal(false);
  readonly deleteError = signal('');
  readonly editor = inject(FormBuilder).nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)]],
    description: ['', Validators.maxLength(4000)],
    fromDate: ['', Validators.required],
    toDate: ['', Validators.required],
    statusId: [2, Validators.required],
  });

  constructor() {
    this.reload.pipe(
      startWith(undefined),
      switchMap(() => {
        this.loading.set(true);
        this.listError.set('');
        return this.api.list(this.search.value.trim(), this.status()).pipe(
          catchError(error => {
            this.tasks.set([]);
            this.listError.set(apiError(error, 'Unable to load tasks.'));
            return EMPTY;
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe(tasks => {
      this.tasks.set(tasks);
      this.page.update(page => Math.min(page, this.pageCount()));
    });

    this.search.valueChanges.pipe(debounceTime(250), takeUntilDestroyed())
      .subscribe(() => this.refresh(true));

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const status = this.readStatus(params.get('status'));
      if (status !== this.status()) {
        this.status.set(status);
        this.refresh(true);
      }
    });
  }

  refresh(resetPage = false): void {
    if (resetPage) {
      this.page.set(1);
    }
    this.reload.next();
  }

  filter(id: number | null): void {
    if (id === this.status()) {
      this.refresh(true);
      return;
    }
    void this.router.navigate([], { relativeTo: this.route, queryParams: id === null ? {} : { status: id } });
  }

  private readStatus(param: string | null): number | null {
    return this.statuses.find(status => String(status.id) === param)?.id ?? null;
  }

  clearFilters(): void {
    this.search.setValue('', { emitEvent: false });
    this.filter(null);
  }

  statusInfo(id: number) {
    return this.statuses.find(status => status.id === id);
  }

  openNew(): void {
    this.openEditor(null);
  }

  openExisting(id: number): void {
    if (this.opening()) {
      return;
    }
    this.feedback.set('');
    this.listError.set('');
    this.opening.set(true);
    this.api.get(id).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.opening.set(false))).subscribe({
      next: task => this.openEditor(task),
      error: error => this.listError.set(apiError(error, 'Unable to open this task.')),
    });
  }

  private openEditor(task: TaskItem | null): void {
    this.feedback.set('');
    this.editingTask.set(task);
    this.editError.set('');
    this.editor.reset({
      title: task?.title ?? '',
      description: task?.description ?? '',
      fromDate: task ? localDateTime(task.fromDate) : '',
      toDate: task ? localDateTime(task.toDate) : '',
      statusId: task?.statusId ?? 2,
    });
    this.editDialog().nativeElement.showModal();
  }

  save(): void {
    this.editor.markAllAsTouched();
    if (this.editor.invalid || this.saving()) {
      return;
    }
    const values = this.editor.getRawValue();
    const existing = this.editingTask();
    const originalStart = existing && this.editor.controls.fromDate.pristine ? existing.fromDate : null;
    const originalDue = existing && this.editor.controls.toDate.pristine ? existing.toDate : null;
    const from = new Date(originalStart ?? values.fromDate);
    const to = new Date(originalDue ?? values.toDate);
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) {
      this.editError.set('The start date must be on or before the due date.');
      return;
    }
    const input: TaskInput = {
      title: values.title.trim(),
      description: existing && this.editor.controls.description.pristine
        ? existing.description
        : values.description.trim() || null,
      fromDate: originalStart ?? from.toISOString(),
      toDate: originalDue ?? to.toISOString(),
      statusId: values.statusId,
    };
    const id = this.editingId();
    this.saving.set(true);
    this.editError.set('');
    const request = id === null ? this.api.add(input) : this.api.update(id, input);
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.editDialog().nativeElement.close();
        this.feedback.set(id === null ? 'Task created.' : 'Task updated.');
        this.refresh(id === null);
      },
      error: error => this.editError.set(apiError(error, 'Unable to save this task.')),
    });
  }

  confirmDelete(task: TaskItem): void {
    this.deleting.set(task);
    this.deleteError.set('');
    this.feedback.set('');
    this.deleteDialog().nativeElement.showModal();
  }

  deleteTask(): void {
    const task = this.deleting();
    if (!task || this.deletePending()) {
      return;
    }
    this.deletePending.set(true);
    this.deleteError.set('');
    this.api.remove(task.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.deletePending.set(false)),
    ).subscribe({
      next: () => {
        this.deleteDialog().nativeElement.close();
        this.feedback.set('Task deleted.');
        this.refresh();
      },
      error: error => this.deleteError.set(apiError(error, 'Unable to delete this task.')),
    });
  }

}
