# Django Krogoth

![alt text](https://raw.githubusercontent.com/MattA9K/Django-Krogoth/master/core_krogoth.jpg)

Start development of a single page web application within 20 minutes or less.
Krogoth is a Django project with an Angular frontend (based on the Fuse v22
template). Every page of the site is a **KApp**: an Angular template, a
controller class and its CSS, stored in the database. Staff edit KApps in the
browser with the **KApp Studio** and see the result right away, with no build
step and no cache to clear.

----

## Krogoth Quickstart

Just three simple steps. *(Applies to any x86 or ARM machine that can run Docker.)*

1. Install Docker
2. Clone Krogoth
3. Run the Krogoth installer

### Step 1. Install Docker

On Linux, install Docker Engine (see https://docs.docker.com/engine/install/):

```bash
curl -fsSL https://get.docker.com | sudo sh
```

On macOS or Windows, install Docker Desktop.

### Step 2. Clone

```bash
git clone https://github.com/MattAndrzejczuk/Django-Krogoth.git
```

### Step 3. Install

```bash
cd Django-Krogoth/docker
sudo python3 install_all_in_one.py
```

The installer needs nothing but Docker. It:

1. builds the Django image (`mattjawn/armprime`: Python 3.12, Django 5.2 LTS, uWSGI, nginx),
2. starts PostgreSQL 17 (`armprime-postgres`) and Redis 7 (`armprime-redis`),
3. builds the Angular frontend in a temporary Node 24 container (Node does not need to be installed),
4. starts the site (`armprime`) on port 80, creates the database tables and loads the KApps,
5. asks for a superuser (the account you sign in with to use the KApp Studio).

Running it again replaces those three containers, **including the database**.
Other Docker containers on the machine are not touched. Options:

- `--skip-frontend` reuses the existing frontend build in `static/krogoth_frontend/`
- `--no-superuser` skips the superuser prompt

PostgreSQL (port 8091) and Redis (port 7070) only accept connections from the
machine itself. To reach the database from another computer, use an SSH tunnel:
`ssh -L 8091:127.0.0.1:8091 user@server`.

----

## You're Now Live

Navigate to `http://localhost/` (or the machine's address).

![alt text](https://raw.githubusercontent.com/MattAndrzejczuk/Django-Krogoth/master/krogoth.png)

If you skipped the superuser prompt, create one with:

```bash
sudo docker exec -it armprime ./manage.py createsuperuser
```

### Edit the site in the KApp Studio

Sign in as the superuser, then open **KApp Studio** from the code icon in the
toolbar (or go to `http://localhost/studio`). Pick a KApp (try `home`), edit its
template, controller or styles, and press **Preview** (Ctrl + Enter) to see the
change before saving it with **Save** (Ctrl + S). New KApps are created with
the **+** button. See [docs/KAPPS.md](docs/KAPPS.md) for how KApps are written
and for the `kg` toolkit every KApp controller gets.

### Use your own editor

The KApps that come with Krogoth live in `static/web/app/<Category>/<Subcategory>/<KApp>/`.
After changing files there, load them into the database:

```bash
sudo docker exec -it armprime ./manage.py collectdvc
```

`collectdvc` creates new KApps and updates the ones whose code was not changed in
the KApp Studio since they were loaded; KApps edited in the Studio are kept
(`--overwrite` replaces them). To go the other way and save Studio changes to
`static/web/app/` so they can be committed:

```bash
sudo docker exec -it armprime ./manage.py exportkapps
```

### Settings

In `jawn/settings.py`:

| Setting | Meaning |
| --- | --- |
| `KROGOTH_SITE_NAME`, `KROGOTH_SITE_TAGLINE` | Shown in the sidebar and on the sign-in pages |
| `KROGOTH_HOME_KAPP` | The KApp shown at `/` (default `home`) |
| `KROGOTH_ALLOW_REGISTRATION` | Whether visitors can create accounts |
| `KROGOTH_VERSION` | Shown when the version cannot be read from git |

The browser tab title, description, icons and social sharing tags of every page
are in `templates/krogoth_head.html`.

### Working on the frontend itself

The Angular application (layout, sign-in pages, KApp runtime and KApp Studio) is
in `krogoth_frontend/`. See [krogoth_frontend/README.md](krogoth_frontend/README.md).

### Upgrading from Krogoth 1.x (AngularJS)

Krogoth 2 replaces the AngularJS (Fuse 1.4.5) frontend with Angular. KApps
written for AngularJS still load into the database, but they cannot run: the
KApp Studio marks them as *AngularJS* and shows a notice instead of the page.
Port them to the new format with the guide in [docs/KAPPS.md](docs/KAPPS.md#porting-an-angularjs-kapp).
The static mode compiler (`compilekrogoth`, `STATIC_KROGOTH_MODE`) is no longer
used: the frontend is always compiled ahead of time and KApps are compiled in
the browser when they are opened.
