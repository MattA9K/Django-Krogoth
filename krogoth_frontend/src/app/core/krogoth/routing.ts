import { inject } from '@angular/core';
import {
  CanActivateFn,
  CanMatchFn,
  Router,
  UrlMatcher,
  UrlSegment,
} from '@angular/router';
import { Krogoth } from './krogoth';

const KAPP_NAME = /^[A-Za-z0-9_.-]+$/;

/**
 * Matches "/<kapp>/<anything...>". The first segment is the KApp name and the
 * rest is handed to the KApp as `kg.path()`.
 */
export const kappMatcher: UrlMatcher = (segments) => {
  if (segments.length === 0 || !KAPP_NAME.test(segments[0].path)) {
    return null;
  }
  const [first, ...rest] = segments;
  return {
    consumed: segments,
    posParams: {
      kapp: first,
      path: new UrlSegment(rest.map((s) => s.path).join('/'), {}),
    },
  };
};

const signInUrl = (router: Router, redirect: string) =>
  router.createUrlTree(['/auth/sign-in'], { queryParams: { redirect } });

/**
 * Lets the KApp route match only KApps in the manifest, so unknown names fall
 * through to the 404 page. KApps that need a signed-in user redirect to the
 * sign-in page. (Django checks access again when the code is requested.)
 */
export const kappGuard: CanMatchFn = (_route, segments) => {
  const krogoth = inject(Krogoth);
  const router = inject(Router);
  const kapp = krogoth.findKApp(segments[0]?.path);

  if (!kapp) {
    return false;
  }
  if (kapp.access !== 'public' && !krogoth.signedIn()) {
    return signInUrl(router, '/' + segments.map((s) => s.path).join('/'));
  }
  if (kapp.access === 'staff' && !krogoth.isStaff()) {
    return false;
  }
  return true;
};

/** Only staff users may open the Studio. */
export const staffGuard: CanMatchFn = (_route, segments) => {
  const krogoth = inject(Krogoth);
  if (krogoth.isStaff()) {
    return true;
  }
  if (!krogoth.signedIn()) {
    return signInUrl(
      inject(Router),
      '/' + segments.map((s) => s.path).join('/')
    );
  }
  return false;
};

/** Signed-in users are sent from the sign-in and sign-up pages to the site. */
export const guestGuard: CanActivateFn = (route) => {
  if (!inject(Krogoth).signedIn()) {
    return true;
  }
  const redirect = route.queryParamMap.get('redirect');
  return inject(Router).parseUrl(
    redirect && redirect.startsWith('/') ? redirect : '/'
  );
};

/**
 * Krogoth 1.x used AngularJS hash URLs ("/#!/Forums"). Rewrite them to the
 * path URLs used now ("/Forums") before the router starts, so old links work.
 */
export const redirectLegacyHashUrl = (): void => {
  const hash = location.hash;
  const match = /^#!?(\/.*)$/.exec(hash);
  if (match) {
    history.replaceState(history.state, '', match[1]);
  }
};
