#!/usr/bin/env python3
"""
Django Krogoth all-in-one installer.

    cd Django-Krogoth/docker
    sudo python3 install_all_in_one.py

The only requirement is Docker. The installer creates three containers on a
private Docker network:

    armprime-postgres   PostgreSQL database
    armprime-redis      Redis (sessions and websockets)
    armprime            Django + uWSGI + nginx, serving the site on port 80

and compiles the Angular frontend (krogoth_frontend/) in a temporary Node
container, so Node does not need to be installed on the machine.

Running the installer again replaces those three containers, including the
database. Other Docker containers on the machine are not touched.

Options:
    --skip-frontend   reuse the existing frontend build in static/krogoth_frontend/
    --no-superuser    do not prompt for a Django superuser at the end
"""
import argparse
import collections
import os
import subprocess
import sys
import time
import urllib.request


class bc:
    HEADER = '\033[95m'
    OKBLUE = '\033[94m'
    OKGREEN = '\033[92m'
    WARNING = '\033[93m'
    FAIL = '\033[91m'
    ENDC = '\033[0m'
    BOLD = '\033[1m'
    UNDERLINE = '\033[4m'
    TEAL = '\033[96m'
    GRAY = '\033[90m'
    green = '\033[32m'
    blue = '\033[34m'
    purple = '\033[35m'
    cyan = '\033[36m'
    red = '\033[31m'
    yellow = '\033[93m'
    pink = '\033[95m'
    lightblue = '\033[94m'


def cstr(i) -> str:
    return '\033[' + str(i) + 'm'


# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
DOCKER_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(DOCKER_DIR)

APP_IMAGE = 'mattjawn/armprime'
APP_CONTAINER = 'armprime'
SQL_CONTAINER = 'armprime-postgres'
REDIS_CONTAINER = 'armprime-redis'
NETWORK = 'krogoth-net'

# Pinned so a future "latest" release cannot break installs. Django 5.2 is
# tested against PostgreSQL 14 - 17.
POSTGRES_IMAGE = 'postgres:17'
REDIS_IMAGE = 'redis:7'
NODE_IMAGE = 'node:24'

SQL_USER = 'jawn'
SQL_PASS = 'xzxzf87d93a3f32551927489028495710693217ffb64bed152ae124d2e79xzxz'
# PostgreSQL and Redis are published on this machine only. The password above
# is public (it is in this repository), Redis has none, and ports that Docker
# publishes are not covered by host firewalls such as ufw. To reach them from
# another computer, use an SSH tunnel: ssh -L 8091:127.0.0.1:8091 user@server
PUBLISH_ADDRESS = '127.0.0.1'
SQL_PUBLIC_PORT = '8091'
REDIS_PUBLIC_PORT = '7070'

# Passed to the armprime container; jawn/settings.py reads them.
APP_ENV = {
    'KROGOTH_DB_HOST': SQL_CONTAINER,
    'KROGOTH_DB_PORT': '5432',
    'KROGOTH_DB_USER': SQL_USER,
    'KROGOTH_DB_PASSWORD': SQL_PASS,
    'KROGOTH_REDIS_HOST': REDIS_CONTAINER,
    'KROGOTH_REDIS_PORT': '6379',
}


class InstallError(Exception):
    pass


# ---------------------------------------------------------------------------
# Output helpers
# ---------------------------------------------------------------------------
def print_command(cmd):
    print(cstr(91) + "╔══════════════════════════════════════════════════")
    print("║ ", end=cstr(0))
    for c in cmd:
        if c == "docker":
            print(bc.green, end="")
        elif c in ("exec", "run", "build"):
            print(bc.blue, end="")
        elif c.startswith("-"):
            print(bc.yellow, end="")
        elif c.startswith("armprime"):
            print(bc.red, end="")
        else:
            print(bc.purple, end="")
        # Keep the database password out of the console.
        print(c.replace(SQL_PASS, '********'), end=" ")
        print(bc.ENDC, end="")
    print(cstr(91) + "\n╠══════════════════════════════════════════════════" + cstr(0))


def run(cmd, quiet=False, check=True, retries=1, retry_delay=5):
    """Run a command and stream its output. Raises InstallError on failure when check=True."""
    print_command(cmd)
    exit_code = 1
    for attempt in range(1, retries + 1):
        try:
            with subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT) as proc:
                dots = 0
                tail = collections.deque(maxlen=40)  # shown if a quiet step fails
                for line in proc.stdout:
                    text = line.decode('utf-8', errors='replace')
                    tail.append(text)
                    if quiet:
                        dots += 1
                        if dots % 5 == 0:
                            print(".", end="", flush=True)
                    else:
                        print(cstr(92) + '<◈═══◘▸' + cstr(0) + cstr(33) + text, end=cstr(0))
                proc.wait()
                exit_code = proc.returncode
        except FileNotFoundError:
            raise InstallError("Command not found: %s" % cmd[0])
        if quiet:
            print()
            if exit_code != 0 and tail:
                print(bc.WARNING + "  last lines of output:" + bc.ENDC)
                for text in tail:
                    print(cstr(92) + '<◈═══◘▸' + cstr(0) + cstr(33) + text.replace(SQL_PASS, '********'), end=cstr(0))
        if exit_code == 0:
            break
        if attempt < retries:
            print(bc.WARNING + "  attempt %d of %d failed, retrying in %ds..." % (attempt, retries, retry_delay) + bc.ENDC)
            time.sleep(retry_delay)
    print(cstr(91) + "╚══════════════════════════════════════════════════" + cstr(0))
    if exit_code != 0 and check:
        raise InstallError("This step failed (exit code %d): %s" % (exit_code, ' '.join(cmd).replace(SQL_PASS, '********')))
    if exit_code != 0:
        print(bc.WARNING + "  (non-fatal, continuing)" + bc.ENDC)
    return exit_code


def capture(cmd):
    """Run a command quietly and return (exit_code, output)."""
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return proc.returncode, proc.stdout.decode('utf-8', errors='replace')


def step(number, title):
    print()
    print(bc.BOLD + bc.TEAL + "[%s] %s" % (number, title) + bc.ENDC)


# ---------------------------------------------------------------------------
# Installation steps
# ---------------------------------------------------------------------------
def check_docker():
    code, out = capture(['docker', 'info'])
    if code != 0:
        if 'permission denied' in out.lower():
            raise InstallError("Docker refused the connection (permission denied). "
                               "Run the installer with sudo: sudo python3 install_all_in_one.py")
        raise InstallError("Docker does not seem to be running:\n" + out.strip())


def remove_old_containers():
    for name in (APP_CONTAINER, REDIS_CONTAINER, SQL_CONTAINER):
        code, _ = capture(['docker', 'inspect', name])
        if code == 0:
            run(['docker', 'rm', '-f', name])
        else:
            print(bc.GRAY + "  no existing container named %s" % name + bc.ENDC)


def create_network():
    code, _ = capture(['docker', 'network', 'inspect', NETWORK])
    if code != 0:
        run(['docker', 'network', 'create', NETWORK])
    else:
        print(bc.GRAY + "  network %s already exists" % NETWORK + bc.ENDC)


def wait_for_postgres(timeout=90):
    print("  waiting for PostgreSQL to accept connections", end="", flush=True)
    deadline = time.time() + timeout
    while time.time() < deadline:
        code, _ = capture(['docker', 'exec', SQL_CONTAINER, 'pg_isready', '-U', SQL_USER, '-d', 'jawn'])
        if code == 0:
            print(bc.OKGREEN + " ready" + bc.ENDC)
            return
        print(".", end="", flush=True)
        time.sleep(2)
    raise InstallError("PostgreSQL did not become ready within %d seconds." % timeout)


def build_frontend():
    stat = os.stat(PROJECT_DIR)
    owner = "%d:%d" % (stat.st_uid, stat.st_gid)
    run(['docker', 'pull', NODE_IMAGE], quiet=True, retries=3)
    # Runs as the owner of the project folder, so node_modules/ and the build
    # output are not owned by root.
    run(['docker', 'run', '--rm',
         '--user', owner,
         '-e', 'HOME=/tmp',
         '-e', 'npm_config_cache=/tmp/.npm',
         '-e', 'npm_config_update_notifier=false',
         '-e', 'NG_CLI_ANALYTICS=false',
         '-v', PROJECT_DIR + ':/workspace',
         '-w', '/workspace/krogoth_frontend',
         NODE_IMAGE,
         'sh', '-c', 'npm ci --no-audit --no-fund && npx ng build'],
        retries=2)
    index = os.path.join(PROJECT_DIR, 'static', 'krogoth_frontend', 'index.html')
    if not os.path.isfile(index):
        raise InstallError("The frontend build finished but %s is missing." % index)


def django(*args, check=True, quiet=False):
    return run(['docker', 'exec', APP_CONTAINER, './manage.py'] + list(args), check=check, quiet=quiet)


def wait_for_site(timeout=60):
    print("  waiting for http://localhost/", end="", flush=True)
    deadline = time.time() + timeout
    last_error = ''
    while time.time() < deadline:
        try:
            with urllib.request.urlopen('http://localhost/', timeout=5) as response:
                if response.status == 200:
                    print(bc.OKGREEN + " up" + bc.ENDC)
                    return True
        except Exception as e:  # noqa: BLE001 - any failure means "not up yet"
            last_error = str(e)
        print(".", end="", flush=True)
        time.sleep(2)
    print(bc.WARNING + " not responding (%s)" % last_error + bc.ENDC)
    return False


def install(args):
    print(bc.lightblue + "Installing Django Krogoth from " + bc.ENDC + bc.pink + PROJECT_DIR + bc.ENDC)

    step(1, "Checking Docker")
    check_docker()

    step(2, "Removing old Krogoth containers")
    remove_old_containers()

    step(3, "Building the Django image (" + APP_IMAGE + ")")
    run(['docker', 'pull', 'python:3.12-bookworm'], quiet=True, retries=3)
    run(['docker', 'build', '-t', APP_IMAGE, os.path.join(DOCKER_DIR, 'app')], retries=2)

    step(4, "Starting PostgreSQL and Redis")
    create_network()
    run(['docker', 'pull', POSTGRES_IMAGE], quiet=True, retries=3)
    run(['docker', 'pull', REDIS_IMAGE], quiet=True, retries=3)
    run(['docker', 'run', '-d',
         '--name', SQL_CONTAINER,
         '--network', NETWORK,
         '-e', 'POSTGRES_USER=' + SQL_USER,
         '-e', 'POSTGRES_PASSWORD=' + SQL_PASS,
         '-e', 'POSTGRES_DB=jawn',
         '-p', PUBLISH_ADDRESS + ':' + SQL_PUBLIC_PORT + ':5432',
         POSTGRES_IMAGE])
    run(['docker', 'run', '-d',
         '--name', REDIS_CONTAINER,
         '--network', NETWORK,
         '-p', PUBLISH_ADDRESS + ':' + REDIS_PUBLIC_PORT + ':6379',
         REDIS_IMAGE])
    run(['docker', 'exec', REDIS_CONTAINER, 'redis-cli', 'config', 'set', 'notify-keyspace-events', 'KEA'])

    step(5, "Building the Angular frontend (krogoth_frontend/)")
    if args.skip_frontend:
        print(bc.GRAY + "  skipped (--skip-frontend)" + bc.ENDC)
    else:
        build_frontend()

    step(6, "Starting the Krogoth app container")
    env_args = []
    for key, value in APP_ENV.items():
        env_args += ['-e', key + '=' + value]
    run(['docker', 'run', '-d',
         '--name', APP_CONTAINER,
         '--network', NETWORK,
         '-p', '80:80', '-p', '443:443',
         '-v', PROJECT_DIR + ':/usr/src/app/']
        + env_args + [APP_IMAGE])

    step(7, "Installing extra Python packages from requirements.txt")
    run(['docker', 'exec', APP_CONTAINER, 'pip3', 'install', '-q', '-r', 'requirements.txt'], check=False)
    run(['docker', 'exec', APP_CONTAINER, 'pip3', 'install', '-q',
         'git+https://github.com/MattAndrzejczuk/pyink.git'], check=False)

    step(8, "Creating the database tables")
    wait_for_postgres()
    # krogoth_gantry's migrations are generated here (they are gitignored). The
    # database is new, so migration files left by an earlier install are deleted
    # first: they may have been written by an older Django and no longer import.
    # A fresh clone has no krogoth_gantry/migrations folder at all.
    run(['docker', 'exec', APP_CONTAINER, 'sh', '-c',
         'mkdir -p krogoth_gantry/migrations'
         ' && touch krogoth_gantry/migrations/__init__.py'
         ' && find krogoth_gantry/migrations -mindepth 1 ! -name __init__.py -delete'])
    django('makemigrations', 'krogoth_gantry')
    django('makemigrations')
    django('migrate', '--noinput')

    step(9, "Loading KApps from static/web/app into the database")
    django('collectdvc')

    step(10, "Collecting static files")
    django('collectstatic', '--noinput', quiet=True)
    run(['docker', 'exec', APP_CONTAINER, 'supervisorctl', 'restart', 'app-uwsgi'], check=False)

    step(11, "Checking that the site is up")
    site_up = wait_for_site()

    print()
    if site_up:
        print(bc.OKGREEN + bc.BOLD + "Django Krogoth is live on http://localhost/ (port 80)." + bc.ENDC)
    else:
        print(bc.WARNING + "Installation finished, but http://localhost/ did not answer yet. "
                           "Check the logs with: sudo docker logs armprime" + bc.ENDC)

    if not args.no_superuser:
        print()
        if sys.stdin.isatty():
            print(bc.TEAL + "Create a superuser (used to sign in and to edit KApps in Krogoth Studio):" + bc.ENDC)
            os.system('docker exec -it %s ./manage.py createsuperuser' % APP_CONTAINER)
        else:
            print("Create a superuser with: sudo docker exec -it armprime ./manage.py createsuperuser")


def main():
    parser = argparse.ArgumentParser(description='Install Django Krogoth with Docker.')
    parser.add_argument('--skip-frontend', action='store_true',
                        help='reuse the existing frontend build in static/krogoth_frontend/')
    parser.add_argument('--no-superuser', action='store_true',
                        help='do not prompt for a Django superuser at the end')
    args = parser.parse_args()
    try:
        install(args)
    except InstallError as e:
        print()
        print(bc.FAIL + bc.BOLD + "Installation stopped: " + bc.ENDC + bc.FAIL + str(e) + bc.ENDC)
        sys.exit(1)
    except KeyboardInterrupt:
        print()
        print(bc.WARNING + "Installation cancelled." + bc.ENDC)
        sys.exit(130)


if __name__ == '__main__':
    main()
