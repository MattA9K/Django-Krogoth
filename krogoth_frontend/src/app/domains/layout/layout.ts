import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
  MatSidenav,
  MatSidenavContainer,
  MatSidenavContent,
} from '@angular/material/sidenav';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Krogoth } from '@/app/core/krogoth';
import { Media } from '@/app/core/media';
import { SchemeSwitcher } from '@/app/domains/layout/ui/scheme-switcher';
import { Sidebar } from '@/app/domains/layout/ui/sidebar';

@Component({
  selector: 'krogoth-layout',
  imports: [
    MatIconModule,
    MatButtonModule,
    RouterOutlet,
    RouterLink,
    MatSidenavContainer,
    MatSidenav,
    MatSidenavContent,
    Sidebar,
    SchemeSwitcher,
  ],
  // Eager so that KApps (which may use plain fields instead of signals) are
  // reached by change detection. See app.ts.
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <mat-sidenav-container>
      <mat-sidenav
        class="w-70 border-r border-neutral-200 scheme-dark dark:border-neutral-800 dark:bg-neutral-900 print:hidden"
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="!isMobile()"
        [disableClose]="!isMobile()"
        fixedInViewport
        #sidenav="matSidenav"
      >
        <krogoth-sidebar />
      </mat-sidenav>

      <mat-sidenav-content
        class="flex flex-col lg:h-dvh lg:overflow-hidden print:ml-0! print:h-auto print:overflow-visible"
      >
        <!-- Toolbar -->
        <div
          class="flex items-center gap-x-2 border-b bg-white px-4 py-2.5 dark:bg-neutral-900 print:hidden"
        >
          <button
            matIconButton
            aria-label="Toggle navigation"
            (click)="sidenav.toggle()"
          >
            <mat-icon svgIcon="panel-left" />
          </button>

          <!-- Separator -->
          <div class="mx-1 h-5 border-l"></div>

          <a
            class="truncate text-md font-semibold"
            routerLink="/"
            >{{ site().name }}</a
          >

          <!-- Spacer -->
          <div class="flex-auto"></div>

          <div class="flex items-center gap-x-1">
            @if (isStaff()) {
              <a
                matIconButton
                routerLink="/studio"
                aria-label="KApp Studio"
                title="KApp Studio"
              >
                <mat-icon svgIcon="code-xml" />
              </a>
            }
            <scheme-switcher />
            @if (!signedIn()) {
              <a
                matButton
                class="small"
                routerLink="/auth/sign-in"
                [queryParams]="{ redirect: router.url }"
              >
                Sign in
              </a>
            }
          </div>
        </div>

        <!-- Manifest error (Django unreachable or misconfigured) -->
        @if (loadError(); as error) {
          <div
            class="border-b border-error-200 bg-error-50 px-6 py-3 text-error-900 dark:border-error-900 dark:bg-error-950 dark:text-error-100"
          >
            The site manifest could not be loaded: {{ error }}
          </div>
        }

        <!-- Content -->
        <div
          class="flex flex-col lg:min-h-0 lg:flex-auto lg:overflow-auto print:overflow-visible"
        >
          <router-outlet />
        </div>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
})
export class Layout {
  // Dependencies
  private media = inject(Media);
  private krogoth = inject(Krogoth);
  protected router = inject(Router);

  // State
  protected isMobile = computed(() =>
    this.media.match(`(max-width: 1023px)`)()
  );
  protected site = this.krogoth.site;
  protected signedIn = this.krogoth.signedIn;
  protected isStaff = this.krogoth.isStaff;
  protected loadError = this.krogoth.loadError;
  private sidenav = viewChild.required<MatSidenav>('sidenav');

  constructor() {
    // On small screens the sidebar covers the page, so close it after navigating.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => {
        if (this.isMobile()) {
          this.sidenav().close();
        }
      });
  }
}
