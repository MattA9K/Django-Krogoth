"""
Websocket server of Krogoth Chat: ws(s)://<site>/ws/chat/?ticket=<ticket>

Runs in its own uWSGI program with gevent (docker/app/wsserver_uwsgi.ini,
module jawn.wsgi_websocket); nginx passes /ws/ to it. Get a ticket from
GET /krogoth_gantry/chat/session/ just before connecting: it is signed with
SECRET_KEY, names the user and expires after two minutes, so this server never
has to query the database.

Server -> browser: JSON events published to Redis by the chat API, plus
    {"type": "ping"} every 25 seconds (keeps proxies from closing the socket).
Browser -> server: {"type": "typing", "to": "lobby" | <user id>} only.
Messages themselves are sent with POST /krogoth_gantry/chat/messages/.
"""
import json
import time
import uuid
from urllib.parse import parse_qs

import gevent.select
import uwsgi

from krogoth_gantry.chat import realtime

MAX_CLIENT_MESSAGE = 1024


def _plain_response(start_response, status, text):
    start_response(status, [('Content-Type', 'text/plain; charset=utf-8')])
    return [text.encode()]


def _handle_client_message(user, raw):
    if len(raw) > MAX_CLIENT_MESSAGE:
        return
    try:
        event = json.loads(raw)
    except ValueError:
        return
    if not isinstance(event, dict) or event.get('type') != 'typing':
        return
    to = event.get('to')
    if to == 'lobby':
        realtime.publish([realtime.LOBBY_CHANNEL], {'type': 'typing', 'conversation': 'lobby', 'user': user})
    elif isinstance(to, int) and to != user['id']:
        realtime.publish([realtime.user_channel(to)],
                         {'type': 'typing', 'conversation': 'dm', 'user': user, 'to': to})


def application(environ, start_response):
    if environ.get('PATH_INFO', '').rstrip('/') != '/ws/chat':
        return _plain_response(start_response, '404 Not Found', 'Unknown websocket.')
    if environ.get('HTTP_UPGRADE', '').lower() != 'websocket':
        return _plain_response(start_response, '426 Upgrade Required', 'This URL is a websocket.')
    ticket = (parse_qs(environ.get('QUERY_STRING', '')).get('ticket') or [''])[0]
    user = realtime.read_ticket(ticket)
    if user is None:
        return _plain_response(start_response, '403 Forbidden', 'Invalid or expired chat ticket.')

    uwsgi.websocket_handshake(environ['HTTP_SEC_WEBSOCKET_KEY'], environ.get('HTTP_ORIGIN', ''))

    r = realtime.client()
    pubsub = r.pubsub(ignore_subscribe_messages=True)
    pubsub.subscribe(realtime.LOBBY_CHANNEL, realtime.user_channel(user['id']))
    connection_id = uuid.uuid4().hex
    realtime.connection_opened(r, user, connection_id)

    websocket_fd = uwsgi.connection_fd()
    redis_fd = pubsub.connection._sock.fileno()
    last_ping = time.monotonic()
    try:
        while True:
            ready = gevent.select.select([websocket_fd, redis_fd], [], [], 5.0)[0]
            if websocket_fd in ready or not ready:
                # Also answers the browser's pings; raises IOError once it disconnects.
                while True:
                    raw = uwsgi.websocket_recv_nb()
                    if not raw:
                        break
                    _handle_client_message(user, raw)
            while True:
                event = pubsub.get_message(timeout=0)
                if event is None:
                    break
                if event.get('type') == 'message':
                    uwsgi.websocket_send(event['data'])
            if time.monotonic() - last_ping >= realtime.PING_SECONDS:
                last_ping = time.monotonic()
                uwsgi.websocket_send(b'{"type":"ping"}')
                realtime.connection_alive(r, user, connection_id)
    except IOError:
        pass  # the browser went away
    finally:
        try:
            pubsub.close()
            realtime.connection_closed(r, user, connection_id)
        except Exception:
            pass
    return [b'']
