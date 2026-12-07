import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from '../auth/session';
import { MotionSceneDirective } from './motion-scene.directive';

@Component({
  selector: 'app-workspace',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, MotionSceneDirective],
  templateUrl: './workspace.component.html',
})
export class WorkspaceComponent {
  private readonly router = inject(Router);
  readonly session = inject(SessionService);

  signOut(): void {
    this.session.clear();
    void this.router.navigate(['/login'], { replaceUrl: true });
  }
}
