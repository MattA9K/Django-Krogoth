import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Krogoth } from '@/app/core/krogoth';
import { Navigation } from '@/app/domains/layout/ui/navigation';
import { User } from '@/app/domains/layout/ui/user';

@Component({
  selector: 'krogoth-sidebar',
  imports: [Navigation, User, MatButton, RouterLink],
  host: {
    class: 'flex w-full flex-auto flex-col',
  },
  template: `
    <!-- Header -->
    <a
      class="relative flex items-center gap-x-2.5 pt-5 pr-4 pb-0 pl-6"
      routerLink="/"
    >
      <!-- Logo -->
      <img
        src="/static/krogoth_frontend/images/logo/krogoth.svg"
        class="size-8 dark:invert"
        alt="Logo"
      />

      <div class="flex min-w-0 flex-col">
        <div
          class="truncate text-lg leading-none font-bold tracking-wider uppercase"
        >
          {{ site().name }}
        </div>
        <div
          class="truncate font-mono text-2xs leading-3 font-medium tracking-tighter text-neutral-400"
        >
          {{ site().tagline }}
        </div>
      </div>
    </a>

    <!-- Navigation -->
    <navigation class="mt-8 mb-4 flex-auto" />

    <!-- Spacer -->
    <div class="flex-auto"></div>

    <!-- Footer -->
    <div class="p-2">
      @if (signedIn()) {
        <user />
      } @else {
        <div class="flex flex-col gap-y-2 p-2">
          <a
            matButton="filled"
            routerLink="/auth/sign-in"
            [queryParams]="{ redirect: currentUrl() }"
          >
            Sign in
          </a>
          @if (site().allow_registration) {
            <a
              matButton="outlined"
              routerLink="/auth/sign-up"
            >
              Create an account
            </a>
          }
        </div>
      }
      @if (site().version) {
        <div class="px-2 pt-1 text-center font-mono text-2xs text-neutral-500">
          Krogoth {{ site().version }}
        </div>
      }
    </div>
  `,
})
export class Sidebar {
  private krogoth = inject(Krogoth);
  private router = inject(Router);

  protected site = this.krogoth.site;
  protected signedIn = this.krogoth.signedIn;
  protected currentUrl = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );
}
