"""/krogoth_gantry/chat/: the Krogoth Chat API (see krogoth_gantry/chat/api.py)."""
from django.urls import path

from krogoth_gantry.chat import api

urlpatterns = [
    path('session/', api.ChatSessionView.as_view(), name='chat_session'),
    path('users/', api.ChatUsersView.as_view(), name='chat_users'),
    path('conversations/', api.ChatConversationsView.as_view(), name='chat_conversations'),
    path('messages/', api.ChatMessagesView.as_view(), name='chat_messages'),
    path('read/', api.ChatReadView.as_view(), name='chat_read'),
]
