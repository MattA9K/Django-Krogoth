import { Component, inject } from '@angular/core';
import { Krogoth } from '@/app/core/krogoth';

/** Decorative right-hand panel of the sign-in and sign-up pages. */
@Component({
  selector: 'auth-aside',
  host: {
    class:
      'relative hidden flex-auto items-center justify-center overflow-hidden border-l bg-neutral-950 p-8 sm:px-12 md:flex',
  },
  template: `
    <!-- Rings -->
    <!-- prettier-ignore -->
    <svg class="absolute inset-0 pointer-events-none"
         viewBox="0 0 960 540" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
      <g class="text-neutral-700/25" fill="none" stroke="currentColor" stroke-width="100">
        <circle r="234" cx="196" cy="23"></circle>
        <circle r="234" cx="790" cy="491"></circle>
      </g>
    </svg>

    <!-- Dots -->
    <!-- prettier-ignore -->
    <svg class="absolute -top-16 -right-16 text-neutral-700"
         viewBox="0 0 220 192" width="220" height="192" fill="none">
      <defs>
        <pattern id="krogoth-auth-dots" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect x="0" y="0" width="4" height="4" fill="currentColor"></rect>
        </pattern>
      </defs>
      <rect width="220" height="192" fill="url(#krogoth-auth-dots)"></rect>
    </svg>

    <!-- Content -->
    <div class="relative z-10 w-full max-w-2xl">
      <img
        class="mb-10 w-20 invert"
        src="/static/krogoth_frontend/images/logo/krogoth.svg"
        alt=""
      />
      <div class="text-5xl font-bold text-white">
        Welcome to {{ site().name }}
      </div>
      <div class="mt-6 text-xl text-neutral-400">
        {{ site().tagline }}
      </div>
    </div>
  `,
})
export class AuthAside {
  protected site = inject(Krogoth).site;
}
