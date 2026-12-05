"""
Entry point of the websocket server (docker/app/wsserver_uwsgi.ini, behind
nginx's /ws/ location). It runs Krogoth Chat's websocket at /ws/chat/.

The older ws4redis websocket server could not start under current Django (it
loaded models before Django was set up), so /ws/ always answered 502.
"""
import gevent.monkey

gevent.monkey.patch_all()

import os  # noqa: E402

import django  # noqa: E402

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'jawn.settings')
django.setup()

from krogoth_gantry.chat.websocket import application  # noqa: E402,F401
