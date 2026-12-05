"""
REST API of Krogoth Chat, under /krogoth_gantry/chat/ (signed-in users only).

    GET  session/                       {me, ticket, online}: ticket opens /ws/chat/
    GET  users/?q=                      registered users, with who is online
    GET  conversations/                 your direct message conversations
    GET  messages/?with=lobby|<id>      the last 50 messages (&before=<id> for older ones)
    POST messages/  {to, text}          send to "lobby" or to a user id
    POST read/      {with, last_id}     mark a direct message conversation as read

Messages are stored with the existing chat models: the lobby and every pair of
users have a Channel, each message is a TextMessage, and a direct message
Channel is linked to its two users by PrivateMessageRelationships.
"""
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Max, Q
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from krogoth_gantry.chat import realtime
from krogoth_gantry.models.models_chat import Channel, JawnUser, PrivateMessageRelationships, TextMessage

LOBBY = 'lobby'
LOBBY_CHANNEL_NAME = 'krogoth-chat:lobby'
MAX_TEXT = 1000
PAGE_SIZE = 50


def _user_json(user):
    return {'id': user.id, 'username': user.get_username()}


def _message_json(message, recipient_id=None):
    sender = message.jawn_user.base_user if message.jawn_user_id else None
    return {
        'id': message.id,
        'text': message.text,
        'date': message.date_posted.isoformat(),
        'sender': _user_json(sender) if sender else {'id': None, 'username': 'unknown'},
        'to': recipient_id,
    }


def _jawn_user(user):
    jawn_user, _ = JawnUser.objects.get_or_create(base_user=user)
    return jawn_user


def _lobby_channel():
    channel, _ = Channel.objects.get_or_create(
        name=LOBBY_CHANNEL_NAME, defaults={'description': 'Krogoth Chat: General lobby'})
    return channel


def _dm_channel_name(a, b):
    low, high = sorted((int(a), int(b)))
    return 'krogoth-chat:dm:%d:%d' % (low, high)


def _dm_channel(user, other, create=False):
    name = _dm_channel_name(user.id, other.id)
    if not create:
        return Channel.objects.filter(name=name).first()
    with transaction.atomic():
        channel, created = Channel.objects.get_or_create(
            name=name, defaults={'description': 'Krogoth Chat: direct messages'})
        if created:
            low, high = sorted((user, other), key=lambda u: u.id)
            PrivateMessageRelationships.objects.create(channel=channel, user_sender=low, user_recipient=high)
    return channel


def _partner(request, value):
    """The active User a "with"/"to" value names (not the requester), or None."""
    try:
        user_id = int(value)
    except (TypeError, ValueError):
        return None
    if user_id == request.user.id:
        return None
    return User.objects.filter(id=user_id, is_active=True).first()


def _history(channel, before=None):
    if channel is None:
        return [], False
    messages = TextMessage.objects.filter(channel=channel).select_related('jawn_user__base_user')
    if before:
        messages = messages.filter(id__lt=before)
    page = list(messages.order_by('-id')[:PAGE_SIZE + 1])
    has_more = len(page) > PAGE_SIZE
    return list(reversed(page[:PAGE_SIZE])), has_more


class ChatSessionView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        return Response({
            'me': _user_json(request.user),
            'ticket': realtime.make_ticket(request.user),
            'online': sorted(realtime.online_user_ids()),
            'max_length': MAX_TEXT,
        })


class ChatUsersView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        users = User.objects.filter(is_active=True).exclude(id=request.user.id)
        term = (request.query_params.get('q') or '').strip()
        if term:
            users = users.filter(username__icontains=term)
        online = realtime.online_user_ids()
        result = [dict(_user_json(u), online=u.id in online) for u in users.order_by('username')[:500]]
        result.sort(key=lambda u: (not u['online'], u['username'].lower()))
        return Response(result)


class ChatConversationsView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        me = request.user
        links = (PrivateMessageRelationships.objects
                 .filter(Q(user_sender=me) | Q(user_recipient=me))
                 .select_related('user_sender', 'user_recipient')
                 .annotate(last_id=Max('channel__messages__id')))
        links = [link for link in links if link.last_id]
        last_messages = {m.id: m for m in TextMessage.objects.filter(id__in=[l.last_id for l in links])
                         .select_related('jawn_user__base_user')}
        read = realtime.last_read(me.id)
        online = realtime.online_user_ids()
        conversations = []
        for link in links:
            other = link.user_recipient if link.user_sender_id == me.id else link.user_sender
            last = last_messages.get(link.last_id)
            if last is None:
                continue
            unread = (TextMessage.objects
                      .filter(channel_id=link.channel_id, id__gt=read.get(other.id, 0))
                      .exclude(jawn_user__base_user=me).count())
            conversations.append({
                'user': dict(_user_json(other), online=other.id in online),
                'last_message': _message_json(last, other.id if last.jawn_user.base_user_id == me.id else me.id),
                'unread': unread,
            })
        conversations.sort(key=lambda c: c['last_message']['id'], reverse=True)
        return Response(conversations)


class ChatMessagesView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        target = request.query_params.get('with') or LOBBY
        before = request.query_params.get('before')
        before = int(before) if before and before.isdigit() else None
        if target == LOBBY:
            messages, has_more = _history(_lobby_channel(), before)
            return Response({'messages': [_message_json(m) for m in messages], 'has_more': has_more})

        other = _partner(request, target)
        if other is None:
            return Response({'detail': 'No such user.'}, status=status.HTTP_404_NOT_FOUND)
        messages, has_more = _history(_dm_channel(request.user, other), before)
        return Response({
            'messages': [_message_json(m, other.id if m.jawn_user.base_user_id == request.user.id
                                       else request.user.id) for m in messages],
            'has_more': has_more,
        })

    def post(self, request):
        text = str(request.data.get('text') or '').strip()
        target = request.data.get('to') or LOBBY
        if not text:
            return Response({'text': ['Write a message first.']}, status=status.HTTP_400_BAD_REQUEST)
        if len(text) > MAX_TEXT:
            return Response({'text': ['Messages can be at most %d characters.' % MAX_TEXT]},
                            status=status.HTTP_400_BAD_REQUEST)
        if not realtime.allow_send(request.user.id):
            return Response({'detail': 'You are sending messages too quickly. Wait a few seconds.'},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)

        if target == LOBBY:
            message = TextMessage.objects.create(
                channel=_lobby_channel(), jawn_user=_jawn_user(request.user), text=text)
            data = _message_json(message)
            realtime.publish([realtime.LOBBY_CHANNEL], {'type': 'message', 'conversation': LOBBY, 'message': data})
            return Response(data, status=status.HTTP_201_CREATED)

        other = _partner(request, target)
        if other is None:
            return Response({'to': ['No such user.']}, status=status.HTTP_400_BAD_REQUEST)
        message = TextMessage.objects.create(
            channel=_dm_channel(request.user, other, create=True), jawn_user=_jawn_user(request.user), text=text)
        data = _message_json(message, other.id)
        realtime.mark_read(request.user.id, other.id, message.id)
        realtime.publish([realtime.user_channel(other.id), realtime.user_channel(request.user.id)],
                         {'type': 'message', 'conversation': 'dm', 'message': data})
        return Response(data, status=status.HTTP_201_CREATED)


class ChatReadView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        other = _partner(request, request.data.get('with'))
        try:
            last_id = int(request.data.get('last_id'))
        except (TypeError, ValueError):
            last_id = 0
        if other is None or last_id <= 0:
            return Response({'detail': 'Give "with" (a user id) and "last_id".'},
                            status=status.HTTP_400_BAD_REQUEST)
        realtime.mark_read(request.user.id, other.id, last_id)
        return Response({'ok': True})
