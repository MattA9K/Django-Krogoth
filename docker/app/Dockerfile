# Django Krogoth application image: Python + uWSGI + nginx, managed by supervisord.
#
# The Python version is pinned on purpose: the floating "python:3" tag moves to
# new Python (and Debian) releases that the pinned packages in requirements.txt
# may not support yet. Krogoth runs Django 5.2 LTS, which supports Python
# 3.10 - 3.13; several of its maintained dependencies need Python 3.11 or newer.
FROM python:3.12-bookworm

ENV PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    DJANGO_SETTINGS_MODULE=jawn.settings

RUN mkdir -p /usr/src/app \
             /usr/src/volatile/static \
             /usr/src/persistent/media \
             /usr/src/tmp

# System packages. The python3-* and software-properties-common packages that
# used to be installed here are not needed (this image already ships Python) and
# no longer exist in current Debian releases.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
        build-essential \
        git \
        libffi-dev \
        libpq-dev \
        libssl-dev \
        nano \
        nginx \
        openssl \
        postgresql-client \
        sqlite3 \
        supervisor \
        wget \
        zlib1g-dev \
 && rm -rf /var/lib/apt/lists/*

# The project folder is mounted from the host and owned by the host user, so git
# (used by jawn/__init__.py to work out the version) would refuse to read it.
RUN git config --system --add safe.directory '*'

WORKDIR /usr/src/app

COPY requirements.txt /usr/src/app/
COPY . /usr/src

RUN pip3 install --upgrade pip wheel setuptools \
 && pip3 install --no-cache-dir -r /usr/src/app/requirements.txt

RUN echo "daemon off;" >> /etc/nginx/nginx.conf \
 && rm -f /etc/nginx/sites-enabled/default \
 && ln -s /usr/src/nginx-app.conf /etc/nginx/sites-enabled/krogoth \
 && ln -s /usr/src/supervisor-app.conf /etc/supervisor/conf.d/ \
 && chmod +x /usr/src/start.sh

EXPOSE 80 443
CMD ["/usr/src/start.sh"]
