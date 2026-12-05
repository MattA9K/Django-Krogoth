"""
Redis side of Krogoth Chat, shared by the Django API and the websocket server.

Nothing here touches the database, so the websocket server (gevent) can use it
without blocking.

Redis keys (all start with krogoth:chat:):

    lobby                    pub/sub channel: lobby messages, typing, presence
    user:<id>                pub/sub channel: that user's direct messages and typing
    conn:<user id>:<conn>    one key per open websocket, expires unless refreshed
    read:<user id>           hash: conversation partner id -> last message id read
    rate:<user id>           message counter for the send rate limit
"""
import json
import logging

import redis
from django.conf import settings
from django.core import signing

logger = logging.getLogger(__name__)

PREFIX = 'krogoth:chat:'
LOBBY_CHANNEL = PREFIX + 'lobby'
# A websocket marks its user online for this long and refreshes it every PING_SECONDS.
CONNECTION_TTL = 70
PING_SECONDS = 25
# Websocket tickets are only used to open the connection.
TICKET_MAX_AGE = 120
TICKET_SALT = 'krogoth.chat.ticket'

_client = None


def client():
    """The shared Redis connection pool (database 0, like ws4redis)."""
    global _client
    if _client is None:
        _client = redis.Redis(host=settings.SESSION_REDIS_HOST, port=int(settings.SESSION_REDIS_PORT),
                              db=0, socket_connect_timeout=3, decode_responses=False)
    return _client


def user_channel(user_id):
    return '%suser:%d' % (PREFIX, int(user_id))


def publish(channels, event):
    """Publish an event (a dict) to one or more channels. Errors are logged, not raised."""
    data = json.dumps(event, separators=(',', ':'))
    try:
        r = client()
        for channel in channels:
            r.publish(channel, data)
    except redis.RedisError:
        logger.exception('Krogoth Chat: could not publish to Redis')


# ---- websocket tickets -------------------------------------------------------

def make_ticket(user):
    return signing.dumps({'id': user.id, 'username': user.get_username()}, salt=TICKET_SALT)


def read_ticket(ticket):
    """The {'id', 'username'} a ticket was made for, or None if it is invalid or expired."""
    try:
        data = signing.loads(ticket, salt=TICKET_SALT, max_age=TICKET_MAX_AGE)
        return {'id': int(data['id']), 'username': str(data['username'])}
    except (signing.BadSignature, KeyError, TypeError, ValueError):
        return None


# ---- presence ----------------------------------------------------------------

def _connection_key(user_id, connection_id):
    return '%sconn:%d:%s' % (PREFIX, int(user_id), connection_id)


def _user_connections(r, user_id):
    return list(r.scan_iter(match='%sconn:%d:*' % (PREFIX, int(user_id)), count=100))


def online_user_ids():
    """Ids of users with at least one open chat websocket."""
    ids = set()
    try:
        for key in client().scan_iter(match=PREFIX + 'conn:*', count=500):
            try:
                ids.add(int(key.decode().split(':')[3]))
            except (IndexError, ValueError):
                pass
    except redis.RedisError:
        logger.exception('Krogoth Chat: could not read presence from Redis')
    return ids


def connection_opened(r, user, connection_id):
    was_online = bool(_user_connections(r, user['id']))
    r.set(_connection_key(user['id'], connection_id), user['username'], ex=CONNECTION_TTL)
    if not was_online:
        publish([LOBBY_CHANNEL], {'type': 'presence', 'user': user, 'online': True})


def connection_alive(r, user, connection_id):
    r.set(_connection_key(user['id'], connection_id), user['username'], ex=CONNECTION_TTL)


def connection_closed(r, user, connection_id):
    r.delete(_connection_key(user['id'], connection_id))
    if not _user_connections(r, user['id']):
        publish([LOBBY_CHANNEL], {'type': 'presence', 'user': user, 'online': False})


# ---- read state and rate limit -----------------------------------------------

def last_read(user_id):
    """{partner id: last message id read} for a user's direct messages."""
    try:
        raw = client().hgetall('%sread:%d' % (PREFIX, int(user_id)))
    except redis.RedisError:
        return {}
    return {int(k): int(v) for k, v in raw.items()}


def mark_read(user_id, partner_id, message_id):
    key = '%sread:%d' % (PREFIX, int(user_id))
    try:
        r = client()
        current = int(r.hget(key, int(partner_id)) or 0)
        if message_id > current:
            r.hset(key, int(partner_id), int(message_id))
    except redis.RedisError:
        logger.exception('Krogoth Chat: could not save read state')


def allow_send(user_id, limit=20, per_seconds=10):
    """Simple rate limit: at most `limit` messages per `per_seconds` window."""
    key = '%srate:%d' % (PREFIX, int(user_id))
    try:
        r = client()
        count = r.incr(key)
        if count == 1:
            r.expire(key, per_seconds)
        return count <= limit
    except redis.RedisError:
        return True
