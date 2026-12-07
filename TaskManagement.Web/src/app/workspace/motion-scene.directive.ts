import { DestroyRef, Directive, ElementRef, HostListener, inject } from '@angular/core';

@Directive({ selector: '[appMotionScene]' })
export class MotionSceneDirective {
  private readonly scene = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private frame = 0;
  private releaseTimer = 0;
  private x = 0;
  private y = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      window.clearTimeout(this.releaseTimer);
    });
  }

  @HostListener('pointermove', ['$event'])
  move(event: PointerEvent): void {
    this.aim(event.clientX, event.clientY);
  }

  @HostListener('focusin', ['$event'])
  focus(event: FocusEvent): void {
    if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) {
      const bounds = event.target.getBoundingClientRect();
      this.aim(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
    }
  }

  @HostListener('pointerdown', ['$event'])
  press(event: PointerEvent): void {
    this.aim(event.clientX, event.clientY);
    this.pulse();
  }

  @HostListener('change')
  pulse(): void {
    if (this.reduceMotion.matches) {
      return;
    }
    this.scene.classList.add('scene-pressed');
    window.clearTimeout(this.releaseTimer);
    this.releaseTimer = window.setTimeout(() => this.scene.classList.remove('scene-pressed'), 190);
  }

  @HostListener('pointerleave', ['$event'])
  center(event: PointerEvent): void {
    if (event.pointerType !== 'touch') {
      this.schedule(0, 0);
    }
  }

  private aim(x: number, y: number): void {
    if (this.reduceMotion.matches) {
      return;
    }
    const bounds = this.scene.getBoundingClientRect();
    const axis = (offset: number, size: number) =>
      Math.max(-1, Math.min(1, 2 * offset / Math.max(size, 1) - 1));
    this.schedule(axis(x - bounds.left, bounds.width), axis(y - bounds.top, bounds.height));
  }

  private schedule(x: number, y: number): void {
    this.x = x;
    this.y = y;
    if (this.frame) {
      return;
    }
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.scene.style.setProperty('--scene-x', this.x.toFixed(3));
      this.scene.style.setProperty('--scene-y', this.y.toFixed(3));
    });
  }
}
