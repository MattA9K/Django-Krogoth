import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# SECURITY WARNING: keep the secret key used in production secret!
SECRET_KEY = '-ic*v=-p%!6#0ki%kj2l&@4e_a_j!7xm7g9wmxu%8f$9xj*2ht'

DEBUG = True
ALLOWED_HOSTS = ['*']



def _env(*names, default=''):
    """Return the first of the given environment variables that is set."""
    for name in names:
        value = os.environ.get(name)
        if value:
            return value
    return default


# Database and Redis connection settings.
#
# install_all_in_one.py passes the KROGOTH_* variables to the armprime container.
# The legacy Docker --link variables (POSTGRES_PORT_5432_TCP_ADDR, ...) are still
# honoured, but Docker Engine 29+ no longer creates them, so relying on them made
# every value fall back to the defaults below (wrong host and password inside the
# container). Each value is now read on its own, so one missing variable no longer
# throws away all of the others. The defaults are for running Django on the host
# against the dockerised Postgres/Redis.
POSTGRES_ENV_POSTGRES_USER = _env('KROGOTH_DB_USER', 'POSTGRES_ENV_POSTGRES_USER',
                                  default='jawn')
POSTGRES_ENV_POSTGRES_PASSWORD = _env('KROGOTH_DB_PASSWORD', 'POSTGRES_ENV_POSTGRES_PASSWORD',
                                      default='gFmMlyGgINNd4mUKfJvyIQjmpL0K4572lvqhalkuC4WyZ8vUqCASS')
POSTGRES_PORT_5432_TCP_ADDR = _env('KROGOTH_DB_HOST', 'POSTGRES_PORT_5432_TCP_ADDR',
                                   default='172.17.0.2')
POSTGRES_PORT_5432_TCP_PORT = _env('KROGOTH_DB_PORT', 'POSTGRES_PORT_5432_TCP_PORT',
                                   default='5432')
SESSION_REDIS_HOST = _env('KROGOTH_REDIS_HOST', 'REDIS_PORT_6379_TCP_ADDR',
                          default='127.0.0.1')
SESSION_REDIS_PORT = _env('KROGOTH_REDIS_PORT', 'REDIS_PORT_6379_TCP_PORT',
                          default='7070')

# Folder holding the compiled Angular frontend (built from krogoth_frontend/ by
# install_all_in_one.py, or by running "npm run build" in krogoth_frontend/).
KROGOTH_FRONTEND_DIR = os.path.join(BASE_DIR, 'static', 'krogoth_frontend')
KROGOTH_FRONTEND_URL = '/static/krogoth_frontend/'

# Legacy AngularJS (Krogoth 1.x) setting, kept so old imports keep working. The
# Angular frontend always loads KApps through /krogoth_gantry/api/.
STATIC_KROGOTH_MODE = True

# Shown by the Angular frontend (sidebar, sign-in page, browser tab titles).
# The page title, description and social sharing tags are in
# templates/krogoth_head.html.
KROGOTH_SITE_NAME = 'Krogoth'
KROGOTH_SITE_TAGLINE = 'Django + Angular'
KROGOTH_VERSION = '2.0.0'
# Name of the KApp shown at "/".
KROGOTH_HOME_KAPP = 'home'
# Whether visitors can create accounts on the sign-up page.
KROGOTH_ALLOW_REGISTRATION = True

# Application definition
REST_FRAMEWORK = {
    'PAGE_SIZE': 100,
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.LimitOffsetPagination',
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.AllowAny',
    ),
    'DEFAULT_AUTHENTICATION_CLASSES': (
        # 'rest_framework.authentication.BasicAuthentication',
        'rest_framework.authentication.TokenAuthentication',
        # 'rest_framework.authentication.SessionAuthentication',
    ),
    'DEFAULT_FILTER_BACKENDS': ['django_filters.rest_framework.DjangoFilterBackend']
    # 'DEFAULT_THROTTLE_CLASSES': (
    #     'rest_framework.throttling.ScopedRateThrottle',
    #     'rest_framework.throttling.AnonRateThrottle',
    #     'rest_framework.throttling.UserRateThrottle'
    # ),
    # 'DEFAULT_THROTTLE_RATES': {
    #     'anon': '28100/day',
    #     'user': '20010/day'
    # }
}
AUTHENTICATION_BACKENDS = (
    'django.contrib.auth.backends.ModelBackend',
    'allauth.account.auth_backends.AuthenticationBackend',
)
INSTALLED_APPS = (
    'kapp_notes',
    'allauth',
    'allauth.account',
    'allauth.socialaccount',
    'allauth.socialaccount.providers.facebook',
    'allauth.socialaccount.providers.instagram',
    'allauth.socialaccount.providers.twitter',

    'polymorphic',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

 # ---- ----- ---- ----- ----- ---- ---- ---- ----- ---- ---- ----     NO-DOCKER MODE. SQLIGHT ONLY
    # 'django.contrib.postgres',
# ---- ----- ---- ----- ----- ---- ---- ---- ----- ---- ---- ----      POSTGRES NOT ACTIVE. PROBABLY DEVELOPMENT MODE PYCHARM

    'django.contrib.sites',
    'django_filters',
    'django_extensions',
    # Krogoth's own copy of django-websocket-redis (the ws4redis/ folder): the
    # websocket server behind /ws/ (docker/app/wsserver_uwsgi.ini) and chat.
    'ws4redis',
    'rest_framework',
    'rest_framework.authtoken',
    'dj_rest_auth',

    'krogoth_gantry',
)

MIDDLEWARE = [
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'allauth.account.middleware.AccountMiddleware',
]

ROOT_URLCONF = 'jawn.urls'
TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [os.path.join(BASE_DIR, 'templates')],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
                'ws4redis.context_processors.default',
            ],
        },
    },
]




WSGI_APPLICATION = 'jawn.wsgi.application' # USE WITH DOCKER ONLY
# WSGI_APPLICATION = 'jawn.wsgi_no_docker.application' # USE WITHOUT DOCKER

db_name = 'jawn'
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': db_name,
        'USER': POSTGRES_ENV_POSTGRES_USER,
        'PASSWORD': POSTGRES_ENV_POSTGRES_PASSWORD,
        'HOST': POSTGRES_PORT_5432_TCP_ADDR,
        'PORT': POSTGRES_PORT_5432_TCP_PORT,
    }
}
# DATABASES = {
#     'default': {
#         'ENGINE': 'django.db.backends.sqlite3',
#         'NAME': BASE_DIR + '/db.sqlite3',
#     }
# }



LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True
# Keep 32-bit integer primary keys (what every Krogoth table was created with).
DEFAULT_AUTO_FIELD = 'django.db.models.AutoField'
STATIC_URL = '/static/' # static files
STATICFILES_DIRS = (
    os.path.join(BASE_DIR, 'static'),
)
STATIC_ROOT = ('/usr/src/volatile/static/')
MEDIA_ROOT = '/usr/src/app/media/'  # user uploads root path
MEDIA_URL = '/media/'
SITE_ID = 2
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
# dj-rest-auth (/rest-auth/login/, /rest-auth/logout/, ...). The Angular frontend
# signs in with a DRF token only, so no Django session is created at login.
REST_AUTH = {
    'SESSION_LOGIN': False,
    'USER_DETAILS_SERIALIZER': 'krogoth_gantry.functions.serializers_chat.GetUserSerializer',
}
APPEND_SLASH = True

# - - - - - - <WebSocket Config> - - - - - -
CACHES = {
    # "default": {
    #     "BACKEND": "django_redis.cache.RedisCache",
    #     "LOCATION": "redis://" + SESSION_REDIS_HOST + ":" + SESSION_REDIS_PORT + "/0",
    #     "OPTIONS": {
    #         "CLIENT_CLASS": "django_redis.client.DefaultClient",
    #         "SERIALIZER": "django_redis.serializers.json.JSONSerializer",
    #     }
    # }
    'default': {
        'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
        'LOCATION': 'default-locmemcache',
        'TIMEOUT': 5,  # seconds
    },
    # Django sessions (admin, allauth) are kept in Redis, as they were with the
    # old django-redis-sessions package. Redis database 0 is used by ws4redis.
    'sessions': {
        'BACKEND': 'django.core.cache.backends.redis.RedisCache',
        'LOCATION': 'redis://' + SESSION_REDIS_HOST + ':' + SESSION_REDIS_PORT + '/1',
        'TIMEOUT': 60 * 60 * 24 * 14,  # SESSION_COOKIE_AGE
    },
}
WEBSOCKET_URL = '/ws/'
# JavaScript mode will assume user access token is not in header of socket connection.
JAVASCRIPT_MODE = True
WS4REDIS_EXPIRE = 2
WS4REDIS_HEARTBEAT = '--heartbeat--'
WS4REDIS_PREFIX = 'demo'

SESSION_ENGINE = 'django.contrib.sessions.backends.cache'
SESSION_CACHE_ALIAS = 'sessions'
# - - - - - - </WebSocket Config> - - - - - -


WS4REDIS_CONNECTION = {
    'host': SESSION_REDIS_HOST,
    'port': SESSION_REDIS_PORT,
    'db': 0,
    'password': None,
}

# Sites served over HTTPS behind another proxy (or with nginx-app-ssl.conf) need
# their origin listed here for POST forms such as the Django admin login, e.g.
# KROGOTH_CSRF_TRUSTED_ORIGINS="https://example.com,https://www.example.com".
CSRF_TRUSTED_ORIGINS = [o.strip() for o in _env('KROGOTH_CSRF_TRUSTED_ORIGINS').split(',') if o.strip()]

KROGOTH_TRACE = True
