import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { apiError } from '../api-error';
import { SessionService } from './session';
import { MotionSceneDirective } from '../workspace/motion-scene.directive';

@Component({
  selector: 'app-auth-page',
  imports: [ReactiveFormsModule, RouterLink, MotionSceneDirective],
  templateUrl: './auth-page.component.html',
})
export class AuthPageComponent {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly destroyRef = inject(DestroyRef);
  readonly signup = this.route.data['signup'] === true;
  readonly pending = signal(false);
  readonly error = signal(this.route.queryParamMap.get('session') === 'expired'
    ? 'Your session ended. Sign in again to continue.'
    : '');
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', this.signup ? [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)] : []],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.maxLength(128), ...(this.signup ? [Validators.minLength(8)] : [])]],
  });

  submit(): void {
    if (this.pending()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    this.pending.set(true);
    this.error.set('');
    const { username, email, password } = this.form.getRawValue();
    const credentials = { email: email.trim(), password };
    const request = this.signup
      ? this.session.signup({ ...credentials, username: username.trim() }).pipe(
          switchMap(() => this.session.login(credentials)),
        )
      : this.session.login(credentials);
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.pending.set(false))).subscribe({
      next: () => void this.router.navigate(['/overview'], { replaceUrl: true }),
      error: error => this.error.set(apiError(error, this.signup ? 'Could not create your account.' : 'Could not sign in.')),
    });
  }
}
