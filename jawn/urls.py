from django.conf import settings
from django.urls import include, path, re_path
from django.contrib import admin
from rest_framework.routers import DefaultRouter

from krogoth_gantry.views.views_chat import UserViewSet, JawnUserViewSet
from krogoth_gantry.views.index_and_akfoundation import index
from krogoth_gantry.krogoth_modelview_pods import kg_pubstatic_interface
from django.conf.urls.static import static

router = DefaultRouter()
router.register(r'users', UserViewSet, 'User')
router.register(r'jawn-users', JawnUserViewSet, 'Jawn User')






urlpatterns = [
    path('kapp_notes/', include('kapp_notes.urls')),
    # Example Stuff
    path('krogoth_examples/', include('krogoth_gantry.routes.urls_krogoth_examples')),
    # path('generic/', include('krogoth_gantry.routes.urls_krogoth_examples')),
    # path('krogoth_dashboard/', include('krogoth_gantry.routes.urls_forums')),

    path('', index),
    path('admin_a9k/', admin.site.urls),

    path('global_static_interface/', include('krogoth_gantry.krogoth_modelview_pods.kg_pubstatic_interface')),
    path('global_static_text/', include('krogoth_gantry.krogoth_modelview_pods.kg_publicstatic_text')),
    path('moho_extractor/', include('krogoth_gantry.routes.urls_mohoextractor')),
    path('krogoth_gantry/', include('krogoth_gantry.routes.urls_krogoth_gantry')),



    
    # user auth, forgot_password, reset pass, etc..
    path('api/', include(router.urls)),
    path('api-auth/', include('rest_framework.urls', namespace='rest_framework')),
    # Login, logout, sign-up (register-basic) and password endpoints. See
    # krogoth_gantry/routes/urls_rest_auth.py.
    path('rest-auth/', include('krogoth_gantry.routes.urls_rest_auth')),
    path('accounts/', include('allauth.urls')),
]


if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Every other page URL (/Forums, /ThreadDetail/12, /auth/sign-in, /studio, ...) is
# handled by the Angular frontend, so Django returns its index.html. API, admin,
# static and media URLs, and anything that looks like a file, are left out so
# that a mistake there is still a 404.
urlpatterns += [
    re_path(r'^(?!(?:static|media|api|api-auth|rest-auth|accounts|admin_a9k|krogoth_gantry|krogoth_examples'
            r'|kapp_notes|moho_extractor|global_static_interface|global_static_text|ws)(?:/|$))'
            r'(?!.*\.[A-Za-z0-9]{1,5}$).*$', index),
]