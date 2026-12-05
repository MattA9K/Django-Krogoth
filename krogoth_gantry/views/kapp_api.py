"""JSON API for the Angular frontend (krogoth_frontend/).

Public:
    GET  /krogoth_gantry/api/manifest/          site settings, signed-in user, navigation
    GET  /krogoth_gantry/api/kapps/<name>/      one KApp's code, compiled in the browser

KApp Studio (staff only):
    GET, POST           /krogoth_gantry/api/studio/kapps/
    GET, PATCH, DELETE  /krogoth_gantry/api/studio/kapps/<name>/
    GET, POST           /krogoth_gantry/api/studio/categories/
"""
import re

from django.conf import settings
from django.db import transaction
from django.db.models.functions import Coalesce
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from krogoth_gantry.models.gantry_models import KrogothGantryCategory, KrogothGantryMasterViewController

KApp = KrogothGantryMasterViewController

KAPP_NAME = re.compile(r'^[A-Za-z][A-Za-z0-9_]*$')
CATEGORY_NAME = re.compile(r'^[A-Za-z0-9][A-Za-z0-9_ -]*$')

# Studio field name -> model field name
CODE_FIELDS = {
    'template': 'view_html',
    'controller': 'controller_js',
    'styles': 'style_css',
    'global_styles': 'themestyle',
}


# --------------------------------------------------------------------------- helpers

def site_info():
    import jawn
    return {
        'name': getattr(settings, 'KROGOTH_SITE_NAME', 'Krogoth'),
        'tagline': getattr(settings, 'KROGOTH_SITE_TAGLINE', ''),
        'version': getattr(jawn, 'APP_VERSION', None) or getattr(settings, 'KROGOTH_VERSION', ''),
        'home': getattr(settings, 'KROGOTH_HOME_KAPP', 'home') or None,
        'admin_url': '/admin_a9k/',
        'allow_registration': bool(getattr(settings, 'KROGOTH_ALLOW_REGISTRATION', True)),
    }


def user_info(user):
    if not user or not user.is_authenticated:
        return None
    return {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser,
    }


def find_kapp(name, queryset=None):
    """Exact name first, then case-insensitive (so /forums finds Forums)."""
    queryset = queryset if queryset is not None else KApp.objects.all()
    queryset = queryset.select_related('category', 'category__parent')
    return queryset.filter(name=name).first() or queryset.filter(name__iexact=name).first()


def kapp_summary(kapp):
    return {
        'name': kapp.name,
        'title': kapp.title,
        'icon': kapp.icon or 'app-window',
        'access': kapp.access,
        'category': kapp.category.name if kapp.category_id else None,
        'show_in_navigation': kapp.show_in_navigation,
    }


def kapp_source(kapp):
    return {
        'name': kapp.name,
        'title': kapp.title,
        'icon': kapp.icon or 'app-window',
        'access': kapp.access,
        'template': kapp.view_html or '',
        'controller': kapp.controller_js or '',
        'styles': kapp.style_css or '',
        'global_styles': (kapp.themestyle or '') if kapp.themestyle_is_enabled else '',
        'legacy': kapp.is_legacy,
        'modified': kapp.date_modified.isoformat() if kapp.date_modified else None,
    }


def category_label(category):
    if category is None:
        return ''
    if category.parent_id:
        return '%s › %s' % (category.parent.title, category.title)
    return category.title


def studio_summary(kapp):
    return {
        'name': kapp.name,
        'title': kapp.title,
        'icon': kapp.icon or 'app-window',
        'category': kapp.category.name if kapp.category_id else None,
        'category_title': category_label(kapp.category),
        'access': kapp.access,
        'weight': kapp.weight,
        'is_enabled': kapp.is_enabled,
        'show_in_navigation': kapp.show_in_navigation,
        'legacy': kapp.is_legacy,
        'from_filesystem': kapp.is_from_filesystem,
        'modified': kapp.date_modified.isoformat() if kapp.date_modified else None,
    }


def studio_detail(kapp):
    data = studio_summary(kapp)
    data.update({
        'template': kapp.view_html or '',
        'controller': kapp.controller_js or '',
        'styles': kapp.style_css or '',
        'global_styles': kapp.themestyle or '',
    })
    return data


def category_data(category):
    return {
        'name': category.name,
        'title': category.title,
        'parent': category.parent.name if category.parent_id else None,
        'icon': category.icon,
        'weight': category.weight,
    }


def build_navigation(kapps):
    """Sidebar navigation: a section per top-level category, holding the KApps of
    its subcategories. A subcategory with several KApps becomes a collapsible group;
    one with a single KApp shows that KApp directly."""
    sections = {}
    for kapp in kapps:
        if not kapp.show_in_navigation or kapp.category_id is None:
            continue
        category = kapp.category
        top = category.parent if category.parent_id else category
        section = sections.setdefault(top.pk, {'category': top, 'groups': {}, 'items': []})
        item = {
            'id': kapp.name,
            'label': kapp.title,
            'icon': kapp.icon or 'app-window',
            'route': '/' + kapp.name,
            'weight': kapp.weight,
        }
        if category.parent_id:
            group = section['groups'].setdefault(category.pk, {'category': category, 'items': []})
            group['items'].append(item)
        else:
            section['items'].append(item)

    def by_weight(entry):
        return entry['weight'], entry['label'].lower()

    def clean(item):
        return {key: value for key, value in item.items() if key != 'weight'}

    navigation = []
    for section in sorted(sections.values(), key=lambda s: (s['category'].weight, s['category'].title.lower())):
        top = section['category']
        children = [dict(item) for item in section['items']]
        for group in section['groups'].values():
            items = sorted(group['items'], key=by_weight)
            sub = group['category']
            if len(items) == 1:
                children.append(dict(items[0], weight=(sub.weight, items[0]['weight'])))
            else:
                children.append({
                    'id': '%s/%s' % (top.name, sub.name),
                    'label': sub.title,
                    'icon': sub.icon or 'folder',
                    'children': [clean(item) for item in items],
                    'weight': (sub.weight, 0),
                })
        children.sort(key=lambda c: (c['weight'] if isinstance(c['weight'], tuple) else (c['weight'], 0),
                                     c['label'].lower()))
        navigation.append({
            'id': top.name,
            'label': top.title,
            'description': top.description,
            'children': [clean(child) for child in children],
        })
    return navigation


def _text(data, key, max_length=None):
    value = data.get(key)
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError('%s must be text' % key)
    if max_length and len(value) > max_length:
        raise ValueError('%s can be at most %d characters' % (key, max_length))
    return value


# --------------------------------------------------------------------------- public

class ManifestView(APIView):
    """Everything the frontend needs at startup."""
    permission_classes = (AllowAny,)

    def get(self, request):
        user = request.user
        kapps = (KApp.objects.filter(is_enabled=True)
                 .select_related('category', 'category__parent')
                 .order_by('weight', 'title'))
        signed_in = bool(user and user.is_authenticated)

        # Visitors also get the KApps that need signing in, so the frontend can
        # send them to the sign-in page instead of a 404. Staff-only KApps stay hidden.
        listed = [k for k in kapps
                  if k.can_be_opened_by(user) or (not signed_in and k.access == KApp.ACCESS_AUTHENTICATED)]
        navigable = [k for k in listed if k.can_be_opened_by(user)]

        return Response({
            'site': site_info(),
            'user': user_info(user),
            'navigation': build_navigation(navigable),
            'kapps': [kapp_summary(k) for k in listed],
        })


class KAppDetailView(APIView):
    """One KApp's code. Disabled KApps can be opened by staff (to test them)."""
    permission_classes = (AllowAny,)

    def get(self, request, name):
        kapp = find_kapp(name)
        if kapp is None:
            return Response({'detail': 'No such KApp.'}, status=status.HTTP_404_NOT_FOUND)
        if not kapp.can_be_opened_by(request.user):
            if not request.user.is_authenticated:
                return Response({'detail': 'Sign in to open this page.'}, status=status.HTTP_401_UNAUTHORIZED)
            return Response({'detail': 'No such KApp.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(kapp_source(kapp))


# --------------------------------------------------------------------------- studio

class StudioKAppListView(APIView):
    permission_classes = (IsAdminUser,)

    def get(self, request):
        # The sidebar's order: top-level category, then subcategory, then KApp.
        # KApps without a category come last.
        kapps = (KApp.objects.select_related('category', 'category__parent')
                 .order_by(Coalesce('category__parent__weight', 'category__weight').asc(nulls_last=True),
                           Coalesce('category__parent__title', 'category__title').asc(nulls_last=True),
                           'category__weight', 'category__title', 'weight', 'title'))
        return Response([studio_summary(k) for k in kapps])

    def post(self, request):
        data = request.data
        name = (data.get('name') or '').strip()
        if not KAPP_NAME.match(name) or len(name) > 50:
            return Response({'name': ['Start with a letter and use only letters, digits and _ (at most 50).']},
                            status=status.HTTP_400_BAD_REQUEST)
        if KApp.objects.filter(name__iexact=name).exists():
            return Response({'name': ['A KApp with this name already exists.']}, status=status.HTTP_400_BAD_REQUEST)
        category = KrogothGantryCategory.objects.filter(name=data.get('category')).first()
        if category is None:
            return Response({'category': ['Choose a category.']}, status=status.HTTP_400_BAD_REQUEST)
        title = (data.get('title') or name).strip()[:55]

        kapp = KApp.objects.create(name=name, title=title, category=category)
        return Response(studio_detail(kapp), status=status.HTTP_201_CREATED)


class StudioKAppDetailView(APIView):
    permission_classes = (IsAdminUser,)

    def get_kapp(self, name):
        return KApp.objects.select_related('category', 'category__parent').filter(name=name).first()

    def get(self, request, name):
        kapp = self.get_kapp(name)
        if kapp is None:
            return Response({'detail': 'No such KApp.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(studio_detail(kapp))

    def patch(self, request, name):
        kapp = self.get_kapp(name)
        if kapp is None:
            return Response({'detail': 'No such KApp.'}, status=status.HTTP_404_NOT_FOUND)
        data = request.data
        try:
            for key, max_length in (('title', 55), ('icon', 64)):
                value = _text(data, key, max_length)
                if value is not None:
                    setattr(kapp, key, value.strip())
            for key, field in CODE_FIELDS.items():
                value = _text(data, key)
                if value is not None:
                    setattr(kapp, field, value)
            if 'category' in data:
                category = KrogothGantryCategory.objects.filter(name=data.get('category')).first()
                if category is None:
                    raise ValueError('category does not exist')
                kapp.category = category
            if 'access' in data:
                if data['access'] not in dict(KApp.ACCESS_CHOICES):
                    raise ValueError('access must be one of: %s' % ', '.join(dict(KApp.ACCESS_CHOICES)))
                kapp.access = data['access']
            if 'weight' in data:
                kapp.weight = int(data['weight'])
            for key in ('is_enabled', 'show_in_navigation'):
                if key in data:
                    if not isinstance(data[key], bool):
                        raise ValueError('%s must be true or false' % key)
                    setattr(kapp, key, data[key])
        except (TypeError, ValueError) as error:
            return Response({'detail': str(error)}, status=status.HTTP_400_BAD_REQUEST)

        if not kapp.title:
            kapp.title = kapp.name
        kapp.save()
        return Response(studio_detail(kapp))

    put = patch

    def delete(self, request, name):
        kapp = self.get_kapp(name)
        if kapp is None:
            return Response({'detail': 'No such KApp.'}, status=status.HTTP_404_NOT_FOUND)
        kapp.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class StudioCategoryListView(APIView):
    permission_classes = (IsAdminUser,)

    def get(self, request):
        categories = KrogothGantryCategory.objects.select_related('parent').order_by('weight', 'title')
        return Response([category_data(c) for c in categories])

    @transaction.atomic
    def post(self, request):
        data = request.data
        name = (data.get('name') or '').strip()
        if not CATEGORY_NAME.match(name) or len(name) > 50:
            return Response({'name': ['Use letters, digits, spaces, - and _ (at most 50).']},
                            status=status.HTTP_400_BAD_REQUEST)
        if KrogothGantryCategory.objects.filter(name=name).exists():
            return Response({'name': ['A category with this name already exists.']},
                            status=status.HTTP_400_BAD_REQUEST)
        parent = None
        if data.get('parent'):
            parent = KrogothGantryCategory.objects.filter(name=data['parent']).first()
            if parent is None:
                return Response({'parent': ['No such category.']}, status=status.HTTP_400_BAD_REQUEST)
        category = KrogothGantryCategory.objects.create(
            name=name, title=(data.get('title') or name).strip()[:55], parent=parent)
        return Response(category_data(category), status=status.HTTP_201_CREATED)
