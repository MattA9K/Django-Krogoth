import { Component, computed, inject } from '@angular/core';
import { MatPseudoCheckbox } from '@angular/material/core';
import { MatIcon } from '@angular/material/icon';
import { MatDivider } from '@angular/material/list';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { Router, RouterLink } from '@angular/router';
import { Auth, Krogoth } from '@/app/core/krogoth';
import { Scheme, Theming } from '@/app/core/theming';

@Component({
  selector: 'user',
  imports: [
    MatDivider,
    MatIcon,
    MatMenu,
    MatMenuItem,
    MatPseudoCheckbox,
    MatMenuTrigger,
    RouterLink,
  ],
  template: `
    @if (user(); as user) {
      <button
        class="flex w-full cursor-pointer items-center gap-x-3 rounded-xl p-2 text-left hover:bg-neutral-700/10 dark:hover:bg-neutral-300/10"
        [matMenuTriggerFor]="userMenu"
      >
        <div
          class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-600 font-semibold text-white uppercase"
        >
          {{ initials() }}
        </div>
        <div class="flex min-w-0 flex-auto flex-col select-none">
          <div class="truncate font-medium">{{ displayName() }}</div>
          <div class="text-on-surface-variant truncate text-sm">
            {{ user.email || user.username }}
          </div>
        </div>
        <mat-icon
          class="size-4"
          svgIcon="ellipsis-vertical"
        />
      </button>

      <mat-menu
        class="min-w-60"
        xPosition="before"
        yPosition="above"
        #userMenu="matMenu"
      >
        <div class="px-4 py-2 text-sm text-neutral-500">
          Signed in as <strong>{{ user.username }}</strong>
        </div>
        @if (user.is_staff) {
          <mat-divider />
          <a
            mat-menu-item
            routerLink="/studio"
          >
            <mat-icon svgIcon="code-xml" />
            KApp Studio
          </a>
          <a
            mat-menu-item
            target="_blank"
            [href]="adminUrl()"
          >
            <mat-icon svgIcon="shield-user" />
            Django admin
          </a>
        }
        <mat-divider />
        <button
          mat-menu-item
          [matMenuTriggerFor]="appearanceMenu"
        >
          <mat-icon svgIcon="sun-moon" />
          Appearance
        </button>
        <mat-divider />
        <button
          mat-menu-item
          (click)="signOut()"
        >
          <mat-icon svgIcon="log-out" />
          Sign out
        </button>
      </mat-menu>

      <mat-menu #appearanceMenu="matMenu">
        @for (item of schemes; track item.value) {
          <button
            mat-menu-item
            (click)="updateScheme(item.value)"
          >
            <mat-pseudo-checkbox
              appearance="minimal"
              class="mr-2"
              [state]="scheme() === item.value ? 'checked' : 'unchecked'"
            />
            <span>{{ item.label }}</span>
          </button>
        }
      </mat-menu>
    }
  `,
})
export class User {
  // Dependencies
  private theming = inject(Theming);
  private krogoth = inject(Krogoth);
  private auth = inject(Auth);
  private router = inject(Router);

  // State
  protected user = this.krogoth.user;
  protected adminUrl = computed(() => this.krogoth.site().admin_url);
  protected displayName = computed(() => {
    const user = this.user();
    if (!user) {
      return '';
    }
    const fullName = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim();
    return fullName || user.username;
  });
  protected initials = computed(() =>
    this.displayName()
      .split(/\s+/)
      .map((part) => part.charAt(0))
      .join('')
      .slice(0, 2)
  );
  protected scheme = computed(() => this.theming.scheme());
  protected schemes: { label: string; value: Scheme }[] = [
    { label: 'Light', value: 'light' },
    { label: 'Dark', value: 'dark' },
    { label: 'System', value: 'system' },
  ];

  updateScheme(scheme: Scheme) {
    this.theming.scheme.set(scheme);
  }

  async signOut() {
    await this.auth.signOut();
    await this.router.navigateByUrl('/');
  }
}
