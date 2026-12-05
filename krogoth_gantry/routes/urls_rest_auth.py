"""
/rest-auth/ : account endpoints used by the Angular frontend
(krogoth_frontend/src/app/core/krogoth/krogoth.ts).

    POST login/            {username, password} -> {"key": "<DRF token>"}   (dj-rest-auth)
    POST logout/           deletes the DRF token                              (dj-rest-auth)
    POST register-basic/   creates an account                                 (Krogoth)
    GET  user/             the signed-in user                                 (Krogoth)
    password/reset/, password/reset/confirm/, password/change/                (dj-rest-auth)

Krogoth's own views come first so they take precedence over dj-rest-auth's.
"""
from django.urls import include, path

from krogoth_gantry.views.auth_views import RegisterUserBasic, UserDetailsView

urlpatterns = [
    path('register-basic/', RegisterUserBasic.as_view(), name='rest_register_basic'),
    path('user/', UserDetailsView.as_view(), name='rest_user_details'),
    path('', include('dj_rest_auth.urls')),
]
