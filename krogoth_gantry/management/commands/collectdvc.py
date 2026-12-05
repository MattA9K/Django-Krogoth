"""Loads the KApps in static/web/app/ into the database.

    static/web/app/
        <Category>/category.json              {"title", "icon", "weight", "description"}
        <Category>/<Subcategory>/subcat.json  {"title", "icon", "weight"}
        <Category>/<Subcategory>/<KApp>/
            kapp.json      {"title", "icon", "weight", "access", "show_in_navigation", "enabled"}
            MasterVC/view.html       Angular template
            MasterVC/controller.js   export default class { ... }
            MasterVC/style.css       CSS scoped to the KApp (or style.scss)
            MasterVC/themestyle.css  global CSS while the KApp is open (or themestyle.scss)

A KApp folder may also sit directly in a category folder. Title.txt and LAZY.txt
from Krogoth 1.x are still understood. static/web/app/MiscDVC holds the template
for new KApps and is not loaded.

Unlike Krogoth 1.x, nothing is deleted first. New KApps are created, and KApps
whose code was not changed in the database since they were last loaded are
updated. KApps edited in the KApp Studio keep their database version unless
--overwrite is given. Save them to files first with: manage.py exportkapps
"""
import json
import os

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from krogoth_gantry.models.gantry_models import (KrogothGantryCategory, KrogothGantryMasterViewController,
                                                 kapp_code_hash)

KApp = KrogothGantryMasterViewController

APP_ROOT = os.path.join('static', 'web', 'app')
SKIPPED_FOLDERS = {'MiscDVC'}


def read_text(path):
    if not os.path.isfile(path):
        return None
    with open(path, encoding='utf-8') as f:
        return f.read()


def read_json(path):
    text = read_text(path)
    if not text:
        return {}
    try:
        data = json.loads(text)
    except ValueError as error:
        raise ValueError('%s is not valid JSON: %s' % (path, error))
    return data if isinstance(data, dict) else {}


def read_style(folder, basename):
    """style.scss (compiled) or style.css."""
    scss = read_text(os.path.join(folder, basename + '.scss'))
    if scss is not None:
        from scss import Compiler
        return Compiler().compile_string(scss)
    return read_text(os.path.join(folder, basename + '.css')) or ''


def is_kapp_folder(path):
    return os.path.isdir(os.path.join(path, 'MasterVC'))


def visible_folders(path):
    return [name for name in sorted(os.listdir(path))
            if not name.startswith('.') and os.path.isdir(os.path.join(path, name))]


class Command(BaseCommand):
    help = 'Loads the KApps in static/web/app/ into the database (creating new ones, updating unchanged ones).'

    def add_arguments(self, parser):
        parser.add_argument('--overwrite', action='store_true',
                            help='Also replace KApps whose code was changed in the database (KApp Studio).')
        parser.add_argument('--prune', action='store_true',
                            help='Delete KApps that were loaded from static/web/app but whose folder is gone.')

    def handle(self, *args, **options):
        root = os.path.join(settings.BASE_DIR, APP_ROOT)
        self.overwrite = options['overwrite']
        self.counts = {'created': 0, 'updated': 0, 'unchanged': 0, 'kept': 0, 'pruned': 0}
        seen = set()

        with transaction.atomic():
            for category_name in visible_folders(root):
                if category_name in SKIPPED_FOLDERS:
                    continue
                category_path = os.path.join(root, category_name)
                category = self.save_category(category_name, read_json(os.path.join(category_path, 'category.json')))

                for entry in visible_folders(category_path):
                    entry_path = os.path.join(category_path, entry)
                    if is_kapp_folder(entry_path):
                        seen.add(self.save_kapp(entry_path, category))
                        continue
                    subcategory = self.save_category(entry, read_json(os.path.join(entry_path, 'subcat.json')),
                                                     parent=category)
                    for kapp_name in visible_folders(entry_path):
                        kapp_path = os.path.join(entry_path, kapp_name)
                        if is_kapp_folder(kapp_path):
                            seen.add(self.save_kapp(kapp_path, subcategory))

            if options['prune']:
                for kapp in KApp.objects.exclude(path_to_static='NOT_SET').exclude(path_to_static=''):
                    if kapp.name not in seen:
                        self.stdout.write(self.style.WARNING('  deleted    %s (its folder is gone)' % kapp.name))
                        kapp.delete()
                        self.counts['pruned'] += 1

        self.stdout.write(self.style.SUCCESS(
            'KApps: %(created)d created, %(updated)d updated, %(unchanged)d unchanged, '
            '%(kept)d kept (edited in the database), %(pruned)d deleted.' % self.counts))
        if self.counts['kept']:
            self.stdout.write('Run "manage.py exportkapps" to save database changes to static/web/app, '
                              'or "manage.py collectdvc --overwrite" to discard them.')

    def save_category(self, name, meta, parent=None):
        category = KrogothGantryCategory.objects.filter(name=name).first()
        if category is None:
            category = KrogothGantryCategory(name=name)
        category.title = meta.get('title') or category.title
        if not category.title or category.title == 'Untitled krogoth_gantry Application':
            category.title = name.replace('_', ' ')
        category.parent = parent
        if 'weight' in meta:
            category.weight = int(meta['weight'])
        if meta.get('icon') and ' ' not in meta['icon']:  # Krogoth 1.x icons were "mdi mdi-x" classes
            category.icon = meta['icon']
        if 'description' in meta:
            category.description = meta['description']
        category.save()
        return category

    def save_kapp(self, path, category):
        name = os.path.basename(path)
        mvc = os.path.join(path, 'MasterVC')
        meta = read_json(os.path.join(path, 'kapp.json'))
        title = (meta.get('title') or (read_text(os.path.join(path, 'Title.txt')) or '').strip() or name)[:55]
        enabled = meta.get('enabled', not os.path.isfile(os.path.join(path, 'LAZY.txt')))

        code = {
            'view_html': read_text(os.path.join(mvc, 'view.html')) or '',
            'controller_js': read_text(os.path.join(mvc, 'controller.js')) or '',
            'style_css': read_style(mvc, 'style'),
            'themestyle': read_style(mvc, 'themestyle'),
        }
        new_hash = kapp_code_hash(code['view_html'], code['controller_js'], code['style_css'], code['themestyle'])
        relative_path = os.path.relpath(path, settings.BASE_DIR).replace(os.sep, '/') + '/'

        kapp = KApp.objects.filter(name=name).first()
        if kapp is None:
            kapp = KApp(name=name)
            status = 'created'
        elif kapp.source_hash == new_hash and kapp.code_hash() == new_hash:
            status = 'unchanged'
        elif kapp.source_hash and kapp.code_hash() != kapp.source_hash and not self.overwrite:
            # Changed in the KApp Studio since it was last loaded: keep that version.
            self.counts['kept'] += 1
            self.stdout.write(self.style.WARNING('  kept       %s (edited in the database)' % name))
            return name
        else:
            status = 'updated'

        for field, value in code.items():
            setattr(kapp, field, value)
        kapp.source_hash = new_hash
        kapp.title = title
        kapp.category = category
        kapp.is_enabled = bool(enabled)
        kapp.path_to_static = relative_path
        kapp.module_js = ''
        if meta.get('icon'):
            kapp.icon = meta['icon']
        if 'weight' in meta:
            kapp.weight = int(meta['weight'])
        if meta.get('access') in dict(KApp.ACCESS_CHOICES):
            kapp.access = meta['access']
        if 'show_in_navigation' in meta:
            kapp.show_in_navigation = bool(meta['show_in_navigation'])
        kapp.save()

        self.counts[status] += 1
        if status != 'unchanged':
            self.stdout.write('  %-10s %s%s' % (status, name, '  (AngularJS, needs porting)' if kapp.is_legacy else ''))
        return name
