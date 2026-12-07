import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiError } from '../api-error';
import { TaskItem, TasksService, taskStatuses } from '../tasks/tasks.service';

@Component({
  selector: 'app-overview',
  imports: [DatePipe, RouterLink],
  templateUrl: './overview.component.html',
})
export class OverviewComponent {
  private readonly api = inject(TasksService);
  private readonly destroyRef = inject(DestroyRef);
  readonly tasks = signal<TaskItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly openCount = computed(() => this.tasks().filter(task => task.statusId === 2 || task.statusId === 3).length);
  readonly recent = computed(() => this.tasks().slice(0, 5));
  readonly breakdown = computed(() => taskStatuses.map(status => ({
    ...status,
    count: this.tasks().filter(task => task.statusId === status.id).length,
  })));

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list('', null).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: tasks => this.tasks.set(tasks),
      error: error => this.error.set(apiError(error, 'Unable to load the overview.')),
    });
  }

  statusInfo(id: number) {
    return taskStatuses.find(status => status.id === id);
  }
}
