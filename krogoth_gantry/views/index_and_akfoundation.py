import os

from krogoth_gantry.models import IncludedHtmlCoreTemplate
from krogoth_gantry.models.gantry_models import KrogothGantryMasterViewController
from krogoth_gantry.models.core_models import AKBowerComponent

from rest_framework import generics
from rest_framework.permissions import AllowAny, IsAdminUser
from krogoth_gantry.models.core_models import AKFoundationAbstract
from krogoth_gantry.functions.akfoundation import AKFoundationSerializer
from django_filters.rest_framework import DjangoFilterBackend

from rest_framework.viewsets import ModelViewSet
from django.template import loader
from django.http import HttpResponse
from jawn.settings import STATIC_KROGOTH_MODE, BASE_DIR  # , APP_VERSION
from krogoth_gantry.krogoth_static_frontend import frontend_urls
from django.template import Context, Template

# from krogoth_gantry.views.middleware.dj_tmpl_rendered import load_custom_css, load_krogoth_css, load_background_css, \
#     load_core_css, load_core_elements_css

import inspect
from krogoth_gantry.models.krogoth_manager import DataVisitorTracking, DataVisitorMeta, DataServerEvents


from krogoth_gantry.permissions import IsAdminOrReadOnly


class AKFoundationViewSet(ModelViewSet):
    # permission_classes = [IsAdminUser]
    queryset = AKFoundationAbstract.objects.all().order_by('last_name')
    serializer_class = AKFoundationSerializer
    # The foundation is JavaScript served to every visitor: only staff may change it.
    permission_classes = (IsAdminOrReadOnly,)
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ('unique_name', 'first_name', 'last_name', 'ext',)


# * * * * *
# Any new global CSS customizations should be added here.
# Edit the CSS document at:
# static/web/core/html/layouts/CSS_CustomGlobals.html

def load_custom_css():
    css = IncludedHtmlCoreTemplate.objects.get(name="CSS_CustomGlobals.html")
    template = Template(css.contents)
    context = Context({"foo1": "bar1"})
    rendered = template.render(context)
    return rendered


# * * * * *
# non-Google CSS stylesheets:

def load_krogoth_css():
    css = IncludedHtmlCoreTemplate.objects.get(name="CSS_Krogoth.html")
    template = Template(css.contents)
    context = Context({"foo1": "bar1"})
    rendered = template.render(context)
    return rendered


def load_background_css():
    css = IncludedHtmlCoreTemplate.objects.get(name="CSS_Background.html")
    template = Template(css.contents)
    context = Context({"foo1": "bar1"})
    rendered = template.render(context)
    return rendered


# * * * * *
# core and core elements are the default AngularJS styles from Google:

def load_core_css():
    css = IncludedHtmlCoreTemplate.objects.get(name="CSS_Core.html")
    template = Template(css.contents)
    context = Context({"foo1": "bar1"})
    rendered = template.render(context)
    return rendered


def load_core_elements_css():
    css = IncludedHtmlCoreTemplate.objects.get(name="CSS_CoreElements.html")
    template = Template(css.contents)
    context = Context({"foo1": "bar1"})
    rendered = template.render(context)
    return rendered


def index(request, *args, **kwargs):
    """The site's pages: the Angular frontend (see krogoth_gantry/views/frontend.py)."""
    from krogoth_gantry.views.frontend import krogoth_frontend
    return krogoth_frontend(request, *args, **kwargs)
