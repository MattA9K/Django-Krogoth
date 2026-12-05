# Writing KApps

Every page of a Krogoth site is a **KApp**. A KApp is stored in the database
(`KrogothGantryMasterViewController`) and has:

| Part | File (KApp Studio tab, and in `static/web/app/.../MasterVC/`) | What it is |
| --- | --- | --- |
| Template | `view.html` | An Angular template |
| Controller | `controller.js` | An ES module whose default export is the KApp's class |
| Styles | `style.css` | CSS that only applies to this KApp |
| Global styles | `themestyle.css` | CSS added to the whole page while the KApp is open |

The site itself is compiled ahead of time. KApps are compiled in the browser
by Angular's JIT compiler the first time they are opened, so a saved change is
live on the next page load, with no build step.

A KApp named `Forums` is opened at `/Forums`. The KApp named by
`KROGOTH_HOME_KAPP` (default `home`) is also shown at `/`.

## A first KApp

`view.html`:

```html
<div class="p-8">
  <h1 class="text-3xl font-bold">{{ greeting() }}</h1>
  <button mat-flat-button (click)="wave()">Wave</button>
</div>
```

`controller.js`:

```js
export default class {
  greeting = kg.signal('Hello!');

  wave() {
    this.greeting.set('Hello again!');
    kg.snack('Waved');
  }
}
```

The class's fields and methods are what the template can use. `kg` is the
Krogoth toolkit (below). It is defined for the whole file, so it can be used in
field initializers, methods and top-level helper functions.

Controller code is plain modern JavaScript: it is not bundled, so it cannot
`import` packages. Everything a KApp needs from Angular and Krogoth is reached
through `kg`.

## Templates

Templates are normal Angular templates:

- control flow: `@if`, `@for (item of items(); track item.id)`, `@switch`, `@let`
- bindings: `{{ value }}`, `[property]`, `(event)`, `[(ngModel)]`, `[class.active]`, `[style.width.px]`
- pipes: `date`, `number`, `currency`, `percent`, `json`, `slice`, `keyvalue`, `async`, `uppercase`, `lowercase`, `titlecase`
- forms: template-driven (`ngModel`, `#form="ngForm"`, `(ngSubmit)`, `required`, `email`, `minlength`, ...) and reactive (`[formGroup]`, `formControlName`)
- router: `routerLink`, `routerLinkActive`
- Angular Material: buttons (`mat-button`, `mat-flat-button`, `mat-stroked-button`, `mat-icon-button`, ...),
  `mat-card`, `mat-form-field` with `matInput` / `mat-select`, `mat-checkbox`, `mat-radio-group`,
  `mat-slide-toggle`, `mat-chip-set`, `mat-list` / `mat-nav-list`, `mat-menu`, `mat-tab-group`,
  `mat-accordion` / `mat-expansion-panel`, `mat-progress-bar`, `mat-progress-spinner`,
  `matTooltip`, `matBadge`, `mat-paginator`, `mat-divider`, `mat-toolbar`, `mat-button-toggle-group`
- icons: any [Lucide](https://lucide.dev/icons/) icon by name, `<mat-icon svgIcon="house" />`
- Tailwind CSS classes (see [Styles](#styles))

Since Angular 17, `@`, `{` and `}` have a meaning in templates. To show them as
text, write `&#64;`, `&#123;` and `&#125;`, or put the text in a field and show
it with `{{ }}`.

## The `kg` toolkit

| Member | What it does |
| --- | --- |
| `kg.http.get(url, {params})`, `.post(url, body)`, `.put`, `.patch`, `.delete` | HTTP requests that return Promises of the parsed JSON. Requests to the site carry the signed-in user's token, so DRF views see `request.user`. A failed request throws an `HttpErrorResponse` (`error.status`, `error.error`). |
| `kg.signal`, `kg.computed`, `kg.effect`, `kg.linkedSignal`, `kg.untracked`, `kg.afterNextRender` | Angular's signal functions |
| `kg.path()` | URL segments after the KApp name: `/ThreadDetail/42` gives `['42']` |
| `kg.query()` | Query string parameters: `?page=2` gives `{ page: '2' }` |
| `kg.navigate('/Forums')`, `kg.navigate(['/ThreadDetail', id], extras)` | Go to another page |
| `kg.title('Text')` | Sets the browser tab title (`Text \| site name`) |
| `kg.snack('Saved', 'OK', 4000)` | Shows a short message at the bottom of the screen |
| `kg.auth.user()`, `kg.auth.signedIn()`, `kg.auth.isStaff()` | The signed-in user (`id`, `username`, `email`, `first_name`, `last_name`, `is_staff`, `is_superuser`) or `null` |
| `kg.site()` | `name`, `tagline` and `version` of the site |
| `kg.theme.isDark()` | Whether the dark scheme is showing |
| `kg.media('(max-width: 767px)')` | A signal that is `true` while the media query matches |
| `kg.storage.get(key, fallback)`, `.set(key, value)`, `.remove(key)` | `localStorage`, JSON-encoded, private to this KApp |
| `kg.describeError(error)` | A readable message for a failed request (understands DRF error bodies) |
| `kg.inject(token)` | Angular's `inject()`, for field initializers: `route = kg.inject(kg.ng.ActivatedRoute)` |
| `kg.ng` | Angular classes: `ActivatedRoute`, `ApplicationRef`, `ChangeDetectorRef`, `DestroyRef`, `ElementRef`, `FormArray`, `FormBuilder`, `FormControl`, `FormGroup`, `HttpClient`, `Injector`, `NgZone`, `Router`, `Validators` |
| `kg.router`, `kg.http.client` | The Angular `Router` and `HttpClient` themselves |
| `kg.name` | The KApp's name |

### Loading data

```js
export default class {
  posts = kg.signal([]);
  error = kg.signal('');

  constructor() {
    this.load();
  }

  async load() {
    try {
      this.posts.set(await kg.http.get('/api/posts/', { params: { page: 1 } }));
    } catch (error) {
      this.error.set(kg.describeError(error));
    }
  }
}
```

The template is checked whenever something happens on the page, including after
`await`, so plain fields (`this.posts = await ...`) also work. Signals are the
recommended way, because they make clear what the template depends on.

Angular lifecycle methods work as usual: `ngOnInit()`, `ngOnDestroy()`,
`ngAfterViewInit()`, ... `kg.effect()` and `kg.inject()` must be called while the
KApp is being created (in a field initializer or the constructor).

### URLs

Everything after the KApp name is the KApp's own: `/ThreadDetail/42?page=2`
opens `ThreadDetail` with `kg.path()` = `['42']` and `kg.query()` = `{ page: '2' }`.
When the path changes, the KApp is created again (as AngularJS controllers were);
when only the query string changes, `kg.query()` changes and the KApp keeps running.

## Styles

`style.css` only applies to the KApp's own template (Angular adds an attribute to
its selectors). Use `:host` for the KApp's outer element. The global styles part
is added to the page as-is while the KApp is open, for the rare case where a KApp
has to style something outside itself.

Tailwind classes work in templates, with one limit: Tailwind only generates
classes it found when the frontend was built. These are always available:

- every class used by the KApps in `static/web/app` when the frontend was built,
- a common set: display and flexbox, grid, spacing (`p-4`, `gap-2`, `mx-auto`, ...),
  sizes (`w-full`, `max-w-3xl`, `size-8`, ...), text sizes and weights, the
  `neutral`, `primary`, `error`, `red`, `amber`, `green` and `blue` colors for
  text, backgrounds and borders (with `hover:` and `dark:`), borders, rounded
  corners and shadows. The full list is in `krogoth_frontend/src/styles/tailwind/kapps.css`.

For anything else, write CSS in `style.css`, or save the KApp to
`static/web/app` (`manage.py exportkapps`) and rebuild the frontend.

Colors and fonts of the theme are CSS variables, for example
`var(--color-primary-600)`, `var(--color-neutral-200)` and `var(--font-mono)`.
In dark mode the `<html>` element has the class `scheme-dark`:

```css
.card { background: var(--color-white); }
:host-context(.scheme-dark) .card { background: var(--color-neutral-900); }
```

## Settings of a KApp

| KApp Studio | `kapp.json` | Meaning |
| --- | --- | --- |
| Title | `title` | Shown in the sidebar and the browser tab |
| Icon | `icon` | A Lucide icon name for the sidebar |
| Who can open it | `access` | `public` (everyone), `authenticated` (signed-in users), `staff` |
| Order | `weight` | Order in the sidebar (smaller first) |
| In sidebar | `show_in_navigation` | `false` for pages that are only linked to, like a detail page |
| Enabled | `enabled` | Disabled KApps can only be opened by staff |

Access is enforced by Django: the API does not send a KApp's code to users who
may not open it. Signed-out visitors who open an `authenticated` KApp are sent
to the sign-in page. Your own API views still need their own permissions.

The sidebar has a section per top-level category. A subcategory with several
KApps becomes a collapsible group; a subcategory with one KApp shows it directly.

## The KApp Studio

Staff open the Studio from the code icon in the toolbar, or at `/studio`.

- **+** creates a KApp from the starter template in `static/web/app/MiscDVC/MasterVC`.
- **Preview** (Ctrl + Enter in an editor) compiles the unsaved code next to the editor.
  Template and controller errors are listed under the editor; click one to jump to its line.
- **Save** (Ctrl + S), **Revert** and **Open** (opens the saved KApp in its own page).

## KApps in files

```
static/web/app/
    <Category>/category.json              {"title", "icon", "weight", "description"}
    <Category>/<Subcategory>/subcat.json  {"title", "icon", "weight"}
    <Category>/<Subcategory>/<KApp>/
        kapp.json
        MasterVC/view.html
        MasterVC/controller.js
        MasterVC/style.css
        MasterVC/themestyle.css           (optional)
```

`manage.py collectdvc` loads these folders into the database. It creates new
KApps and updates KApps whose code was not changed in the database since they
were loaded. KApps edited in the Studio are kept and reported; `--overwrite`
replaces them, and `--prune` deletes KApps whose folder was removed.

`manage.py exportkapps` does the reverse: it writes every KApp changed in the
database (or the ones named, `exportkapps Forums Notes`) to these folders.

## Porting an AngularJS KApp

KApps from Krogoth 1.x (AngularJS, Fuse 1.4.5) still load into the database,
but are not run: they show a notice asking to port them. The bundled KApps in
`static/web/app` were ported this way and are good examples.

| AngularJS (Krogoth 1.x) | Angular (Krogoth 2) |
| --- | --- |
| `angular.module(...).controller('XController', function (..., $http, $state) { var vm = this; ... })` | `export default class { ... }` |
| `vm.items = []` | `items = kg.signal([])` (or a plain field) |
| `{{ vm.title }}` | `{{ title() }}` (signal) or `{{ title }}` (field) |
| `ng-if="vm.show"` | `@if (show()) { ... }` |
| `ng-repeat="item in vm.items"` | `@for (item of items(); track item.id) { ... }` |
| `ng-click="vm.save()"` | `(click)="save()"` |
| `ng-model="vm.text"` | `[(ngModel)]="text"` |
| `ng-class="{active: vm.on}"` | `[class.active]="on()"` |
| `ng-src="{{ vm.url }}"` | `[src]="url()"` |
| `<md-button>` | `<button mat-button>` |
| `<md-input-container>` | `<mat-form-field>` with `<input matInput>` |
| `layout="row" layout-align="center center"` | `class="flex items-center justify-center"` |
| `$http.get(url).then(...)` | `await kg.http.get(url)` |
| `$state.go('app.ThreadDetail', {threadId: id})` | `kg.navigate(['/ThreadDetail', id])` |
| `$state.params.threadId` | `kg.path()[0]` |
| `$mdToast.show(...)` | `kg.snack('...')` |
| `$timeout(fn, ms)` | `setTimeout(fn, ms)` |
| Services and SlaveVCs | Functions or classes in `controller.js`, or another KApp |
| `#!/KAppName` links | `/KAppName` (old `#!/` links are redirected) |
