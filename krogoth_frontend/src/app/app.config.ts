import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { provideIcons } from '@/app/core/icons/provider';
import {
  authInterceptor,
  Krogoth,
  KrogothErrorHandler,
  redirectLegacyHashUrl,
} from '@/app/core/krogoth';
import { provideTheming } from '@/app/core/theming';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Shows errors thrown by KApp code on the page (see core/krogoth/kapp-errors.ts)
    { provide: ErrorHandler, useClass: KrogothErrorHandler },

    // zone.js change detection, so KApps can keep state in plain class fields
    // and still see their templates update (see core/krogoth/kapp-runtime.ts).
    provideZoneChangeDetection({ eventCoalescing: true }),

    provideHttpClient(withInterceptors([authInterceptor])),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })
    ),

    // Material
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: {
        subscriptSizing: 'dynamic',
      },
    },
    provideNativeDateAdapter(),

    // Core
    provideIcons(),
    provideTheming({
      scheme: 'system',
      primary: '#1565C0',
      error: '#dc2626',
    }),

    // Rewrite Krogoth 1.x "/#!/KApp" links, then load the site manifest
    // (navigation, signed-in user, KApp list) before the first navigation, so
    // guards and the layout can use it right away.
    provideAppInitializer(() => {
      redirectLegacyHashUrl();
      return inject(Krogoth).load();
    }),
  ],
};
