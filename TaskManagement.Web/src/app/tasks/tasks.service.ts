import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export const taskStatuses = [
  { id: 2, label: 'Initiated', tone: 'initiated' },
  { id: 3, label: 'In Progress', tone: 'progress' },
  { id: 4, label: 'Completed', tone: 'completed' },
  { id: 5, label: 'Cancelled', tone: 'cancelled' },
] as const;

export interface TaskInput {
  title: string;
  description: string | null;
  fromDate: string;
  toDate: string;
  statusId: number;
}

export interface TaskItem extends TaskInput {
  id: number;
  userId: number;
}

@Injectable({ providedIn: 'root' })
export class TasksService {
  private readonly http = inject(HttpClient);
  private readonly path = '/api/tasks';

  list(title: string, statusId: number | null) {
    let params = new HttpParams();
    if (title) {
      params = params.set('title', title);
    }
    if (statusId !== null) {
      params = params.set('statusId', statusId);
    }
    return this.http.get<TaskItem[]>(this.path + '/GetByCriteria', { params });
  }

  get(id: number) {
    return this.http.get<TaskItem>(this.path + '/GetById/' + id);
  }

  add(input: TaskInput) {
    return this.http.post<TaskItem>(this.path + '/Add', input);
  }

  update(id: number, input: TaskInput) {
    return this.http.put<TaskItem>(this.path + '/Update', { ...input, id });
  }

  remove(id: number) {
    return this.http.delete<void>(this.path + '/Delete/' + id);
  }
}
