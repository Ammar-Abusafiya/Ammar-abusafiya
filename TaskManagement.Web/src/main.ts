import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, RouterOutlet, withInMemoryScrolling } from '@angular/router';
import { AuthPageComponent } from './app/auth/auth-page.component';
import { authGuard, guestGuard, jwtInterceptor } from './app/auth/session';
import { TasksPageComponent } from './app/tasks/tasks-page.component';
import { OverviewComponent } from './app/workspace/overview.component';
import { WorkspaceComponent } from './app/workspace/workspace.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class AppComponent {}

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient(withInterceptors([jwtInterceptor])),
    provideRouter([
      { path: 'login', title: 'Ammar Abusafieh', component: AuthPageComponent, canActivate: [guestGuard] },
      { path: 'signup', title: 'Create an account · Ammar Abusafieh', component: AuthPageComponent, canActivate: [guestGuard], data: { signup: true } },
      {
        path: '',
        component: WorkspaceComponent,
        canActivateChild: [authGuard],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'overview' },
          { path: 'overview', title: 'Overview · Ammar Abusafieh', component: OverviewComponent },
          { path: 'tasks', title: 'My tasks · Ammar Abusafieh', component: TasksPageComponent },
        ],
      },
      { path: '**', redirectTo: 'overview' },
    ], withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
  ],
}).catch(error => console.error(error));
