# Django Krogoth

![alt text](https://raw.githubusercontent.com/MattA9K/Django-Krogoth/master/core_krogoth.jpg)

Start development of a single page web application within 20 minutes or less.
Krogoth is a Django project with an Angular frontend (based on the Fuse v22
template). Every page of the site is a **KApp**: an Angular template, a
controller class and its CSS, stored in the database. Staff edit KApps in the
browser with the **KApp Studio** and see the result right away, with no build
step and no cache to clear.

----

## Installing Krogoth

Krogoth runs in Docker, so the only things you install yourself are Docker, Git
and Python 3. The installer does the rest. It takes about 10–20 minutes the
first time, most of it spent downloading images and building the frontend.

**You need:**

- A Linux, macOS or Windows machine (x86 or ARM) with about 5 GB of free disk space and 2 GB of RAM
- Ports **80** and **443** free (no other web server running on the machine)
- An internet connection while installing

### Step 1. Install Docker

**Linux** (Ubuntu, Debian, Fedora, Raspberry Pi OS and most others): install
Docker Engine with Docker's install script. For other ways to install it, see
https://docs.docker.com/engine/install/.

```bash
curl -fsSL https://get.docker.com | sudo sh
```

**macOS or Windows:** download and install Docker Desktop from
https://www.docker.com/products/docker-desktop/, then start it and wait until
it says Docker is running. On Windows, let it use the WSL 2 backend when it asks.

Check that Docker works. It downloads a tiny test image and prints
"Hello from Docker!":

```bash
sudo docker run --rm hello-world
```

(On macOS and Windows, leave out `sudo` in this and every later command.)

### Step 2. Install Git and Python 3

Most Linux systems and macOS already have both. Check:

```bash
git --version
python3 --version
```

If either is missing:

- **Ubuntu or Debian:** `sudo apt install git python3`
- **Fedora:** `sudo dnf install git python3`
- **macOS:** run `xcode-select --install`
- **Windows:** install Git from https://git-scm.com/download/win and Python 3 from https://www.python.org/downloads/ (tick *Add python.exe to PATH*). Use `python` instead of `python3` in the commands below.

### Step 3. Download Krogoth

```bash
git clone https://github.com/MattA9K/Django-Krogoth.git
```

On Windows, clone it like this instead, so Git keeps the Linux line endings
that the container's scripts need:

```bash
git clone --config core.autocrlf=false https://github.com/MattA9K/Django-Krogoth.git
```

### Step 4. Run the installer

```bash
cd Django-Krogoth/docker
sudo python3 install_all_in_one.py
```

The installer:

1. builds the Django image (`mattjawn/armprime`: Python 3.12, Django 5.2 LTS, uWSGI, nginx),
2. starts PostgreSQL 17 (`armprime-postgres`) and Redis 7 (`armprime-redis`),
3. builds the Angular frontend in a temporary Node 24 container (Node does not need to be installed),
4. starts the site (`armprime`) on port 80, creates the database tables and loads the KApps,
5. asks you to create a superuser.

### Step 5. Create your admin account

At the end the installer asks for a username, email address and password. This
**superuser** is the account you sign in with to edit the site in the KApp
Studio and to use the Django admin at `/admin_a9k/`. If you skipped it, or want
another one later:

```bash
sudo docker exec -it armprime ./manage.py createsuperuser
```

### Step 6. Open the site

Go to http://localhost/ on the same machine, or `http://<the machine's address>/`
from another computer on the network. Sign in with the superuser from step 5.

![alt text](https://raw.githubusercontent.com/MattAndrzejczuk/Django-Krogoth/master/krogoth.png)

To check that all three containers are running:

```bash
sudo docker ps --filter name=armprime
```

### Step 7 (optional). Turn on HTTPS

Put your certificate and its private key in `docker/app/` as `ssl.crt` and
`ssl.key`, then run the installer again (step 4). nginx then serves the site on
port 443 and redirects port 80 to HTTPS. Running the installer again
**replaces the database**, so do this before you add content, or copy the two
files into the running container instead:

```bash
sudo docker cp docker/app/ssl.crt armprime:/usr/src/ssl.crt
sudo docker cp docker/app/ssl.key armprime:/usr/src/ssl.key
sudo docker restart armprime
```

### Before you put Krogoth on the internet

Out of the box, Krogoth is set up for development. Before other people can
reach it, edit `jawn/settings.py`:

- Set `SECRET_KEY` to a new random value. The one in the repository is public. You can generate one with
  `sudo docker exec armprime python3 -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"`.
- Set `DEBUG = False`, so error pages don't show your settings.
- Set `ALLOWED_HOSTS` to your domain names, for example `['example.com', 'www.example.com']`.
- If you serve HTTPS, set `CSRF_TRUSTED_ORIGINS` to your site's addresses, for example `['https://example.com', 'https://www.example.com']`. Without it, signing in to the Django admin over HTTPS fails.
- Set `KROGOTH_ALLOW_REGISTRATION = False` if visitors should not be able to create accounts.

Then restart the site with `sudo docker restart armprime`.

PostgreSQL (port 8091) and Redis (port 7070) only accept connections from the
machine itself. To reach the database from another computer, use an SSH tunnel:
`ssh -L 8091:127.0.0.1:8091 user@server`.

### Everyday commands

The containers don't start on their own after the machine reboots. Start them with:

```bash
sudo docker start armprime-postgres armprime-redis armprime
```

| Task | Command |
| --- | --- |
| Stop Krogoth | `sudo docker stop armprime armprime-redis armprime-postgres` |
| Restart the site (after changing Python code or settings) | `sudo docker restart armprime` |
| Show the site's logs | `sudo docker logs --tail 100 armprime` |
| Open a shell in the site's container | `sudo docker exec -it armprime bash` |

### Reinstalling

Running the installer again replaces the three Krogoth containers, **including
the database**. Other Docker containers on the machine are not touched.
Options:

- `--skip-frontend` reuses the existing frontend build in `static/krogoth_frontend/` (much faster)
- `--no-superuser` skips the superuser prompt

### Troubleshooting

- **"Cannot connect to the Docker daemon" or "permission denied":** run the installer with `sudo` on Linux. On macOS and Windows, start Docker Desktop first.
- **"port is already allocated" or "address already in use" on port 80 or 443:** another web server (often Apache or nginx) is running. Stop it, for example `sudo systemctl stop apache2 nginx`, and run the installer again.
- **A download fails part way:** run the installer again. It retries downloads and starts over cleanly.
- **The site doesn't answer at the end:** look at `sudo docker logs armprime`. The site can need another minute after the installer finishes.

----

## Using Krogoth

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
