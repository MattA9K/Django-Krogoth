"""Saves KApps from the database to static/web/app/, the reverse of collectdvc.

Use it after editing KApps in the KApp Studio, so the changes can be committed
to git and loaded on other installs with collectdvc.

    python manage.py exportkapps              every KApp changed in the database
    python manage.py exportkapps Forums Notes  only these
"""
import json
import os

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from krogoth_gantry.models.gantry_models import KrogothGantryMasterViewController

KApp = KrogothGantryMasterViewController


def kapp_folder(kapp):
    if kapp.is_from_filesystem:
        return os.path.join(settings.BASE_DIR, kapp.path_to_static)
    parts = ['static', 'web', 'app']
    category = kapp.category
    if category.parent_id:
        parts.append(category.parent.name)
    parts += [category.name, kapp.name]
    return os.path.join(settings.BASE_DIR, *parts)


class Command(BaseCommand):
    help = 'Saves KApps from the database to static/web/app/ (the reverse of collectdvc).'

    def add_arguments(self, parser):
        parser.add_argument('names', nargs='*', help='KApp names (default: every KApp changed in the database)')

    def handle(self, *args, **options):
        names = options['names']
        kapps = KApp.objects.select_related('category', 'category__parent').order_by('name')
        if names:
            kapps = kapps.filter(name__in=names)
            missing = set(names) - {k.name for k in kapps}
            if missing:
                raise CommandError('No KApp named: %s' % ', '.join(sorted(missing)))
        else:
            kapps = [k for k in kapps if k.code_hash() != k.source_hash]

        saved = 0
        for kapp in kapps:
            folder = kapp_folder(kapp)
            mvc = os.path.join(folder, 'MasterVC')
            os.makedirs(mvc, exist_ok=True)
            files = {
                'view.html': kapp.view_html,
                'controller.js': kapp.controller_js,
                'style.css': kapp.style_css,
                'themestyle.css': kapp.themestyle,
            }
            for filename, content in files.items():
                with open(os.path.join(mvc, filename), 'w', encoding='utf-8') as f:
                    f.write(content or '')
            with open(os.path.join(folder, 'kapp.json'), 'w', encoding='utf-8') as f:
                json.dump({
                    'title': kapp.title,
                    'icon': kapp.icon,
                    'weight': kapp.weight,
                    'access': kapp.access,
                    'show_in_navigation': kapp.show_in_navigation,
                    'enabled': kapp.is_enabled,
                }, f, indent=2)
                f.write('\n')
            for legacy in ('Title.txt', 'LAZY.txt'):
                legacy_path = os.path.join(folder, legacy)
                if os.path.isfile(legacy_path):
                    os.remove(legacy_path)

            kapp.path_to_static = os.path.relpath(folder, settings.BASE_DIR).replace(os.sep, '/') + '/'
            kapp.source_hash = kapp.code_hash()
            kapp.save(update_fields=['path_to_static', 'source_hash'])
            saved += 1
            self.stdout.write('  saved %s -> %s' % (kapp.name, kapp.path_to_static))

        self.stdout.write(self.style.SUCCESS('%d KApp(s) saved to static/web/app.' % saved))
