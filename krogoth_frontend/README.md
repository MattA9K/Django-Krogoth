# Krogoth frontend

The Angular 22 application that Django serves for every page of a Krogoth site,
based on the Fuse v22 template (Angular Material + Tailwind CSS 4). It contains
the layout (sidebar, toolbar, light/dark scheme), the sign-in and sign-up pages,
the KApp runtime that compiles KApps from the database in the browser, and the
KApp Studio.

Writing KApps does not need any of this: see [../docs/KAPPS.md](../docs/KAPPS.md).

## How it is served

`npx ng build` writes the site to `../static/krogoth_frontend/`. Django answers
every page URL (`krogoth_gantry/views/frontend.py`) with that `index.html`, after
replacing `<meta name="krogoth-head">` with `templates/krogoth_head.html`.
nginx serves the scripts and styles from the same folder, so a new build is
live as soon as it finishes (no `collectstatic` needed).

The installer (`docker/install_all_in_one.py`) builds it in a `node:24`
container. To build by hand with Node.js 24:

```bash
cd krogoth_frontend
npm ci
npx ng build
```

## Development server

With the site running on port 80 (the installer), start the Angular dev server:

```bash
npm start
```

and open http://localhost:4200/. API, admin, media and static requests are
passed on to http://localhost:80 (see `proxy.conf.json`); images and fonts come
from the last production build. Pages reload when the source changes.

## Layout

```
src/
  index.html                 page shell (Django inserts the <head> tags at <meta name="krogoth-head">)
  styles/                    Tailwind theme, Material overrides
    tailwind/kapps.css       Tailwind classes always available to KApps
  app/
    app.config.ts            providers (router, HTTP, theme, icons, error handler)
    app.routes.ts            /auth/*, /studio, /<KApp>/..., and the home KApp at /
    core/krogoth/            Krogoth API client: manifest, auth token, guards, errors
    core/theming/            light/dark scheme and primary color
    core/icons/              Lucide icons, used as <mat-icon svgIcon="name" />
    domains/layout/          sidebar, navigation, toolbar, user menu
    domains/auth/            sign-in and sign-up pages
    domains/kapps/           KApp page and runtime (compiler, toolkit, host)
    domains/studio/          KApp Studio (CodeMirror 6 editor, live preview)
```

## Django API used by the frontend

| URL | |
| --- | --- |
| `GET /krogoth_gantry/api/manifest/` | site settings, signed-in user, sidebar navigation, KApps the user may open |
| `GET /krogoth_gantry/api/kapps/<name>/` | a KApp's code |
| `/krogoth_gantry/api/studio/kapps/[<name>/]` | KApp Studio: list, create, read, update, delete (staff) |
| `/krogoth_gantry/api/studio/categories/` | KApp Studio: categories (staff) |
| `POST /rest-auth/login/`, `/rest-auth/logout/`, `/rest-auth/register-basic/` | sign in (returns a DRF token), sign out, sign up |
