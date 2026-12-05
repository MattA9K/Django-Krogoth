"""
Krogoth's own account endpoints, served under /rest-auth/ next to dj-rest-auth's.

dj-rest-auth (krogoth_gantry/routes/urls_rest_auth.py) provides login, logout and
the password endpoints. Krogoth adds:

    POST /rest-auth/register-basic/   create an account (and its JawnUser)
    GET  /rest-auth/user/             the signed-in user, in Krogoth's format
"""
from django.conf import settings
from django.contrib.auth.models import User
from dj_rest_auth.views import UserDetailsView as BaseUserDetailsView
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from krogoth_gantry.models.models_chat import JawnUser


class RegisterUserBasic(APIView):
    """Create an account from a username, password and (optional) email."""
    permission_classes = (AllowAny,)

    def post(self, request):
        if not getattr(settings, 'KROGOTH_ALLOW_REGISTRATION', True):
            return Response({"result": "New accounts are not being accepted."},
                            status=status.HTTP_403_FORBIDDEN)

        POST_username = (request.data.get('username') or '').strip()
        POST_email = (request.data.get('email') or '').strip()
        POST_password = request.data.get('password') or ''
        if not POST_username or not POST_password:
            return Response({"result": "A username and a password are required."},
                            status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(username__iexact=POST_username).exists():
            return Response({"username": ["That username is already taken."]},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.create_user(POST_username, password=POST_password)
            user.email = POST_email
            user.is_superuser = False
            user.is_staff = False
            user.save()

            jawn_user = JawnUser()
            jawn_user.base_user = user
            faction = request.data.get('faction')
            if faction:
                jawn_user.faction = faction
            jawn_user.save()

            return Response({"result": "Successfully registered."},
                            status=status.HTTP_201_CREATED)
        except Exception:
            return Response({"result": "Registration failed."},
                            status=status.HTTP_400_BAD_REQUEST)


class UserDetailsView(BaseUserDetailsView):
    """GET returns {username, id, is_staff, faction}; PUT/PATCH are dj-rest-auth's."""

    def get(self, request, *args, **kwargs):
        user = {
            'username': request.user.username,
            'id': request.user.id,
            'is_staff': request.user.is_staff,
        }
        jawn_user = JawnUser.objects.filter(base_user=request.user).first()
        if jawn_user is not None:
            user['faction'] = jawn_user.faction
        return Response(user, status=status.HTTP_200_OK)
