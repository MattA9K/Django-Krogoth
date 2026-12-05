from django.contrib import admin
from krogoth_gantry.models.gantry_models import KrogothGantryMasterViewController, KrogothGantryService, KrogothGantryDirective, \
    KrogothGantrySlaveViewController, KrogothGantryCategory, \
    AKGantryMasterViewController


class KrogothGantryMasterViewControllerAdmin(admin.ModelAdmin):
    """KApps. The KApp Studio (/studio in the site, for staff users) is the better
    place to edit their code; it has syntax highlighting and a live preview."""
    list_display = ('name', 'title', 'category', 'is_enabled', 'access', 'show_in_navigation', 'weight',
                    'icon_as_html', 'date_modified')
    list_filter = ('is_enabled', 'access', 'category')
    search_fields = ['name', 'title']

    fieldsets = (
        ('Properties',
         {
             'fields': (('name', 'title',),
                        ('category', 'icon', 'weight'),
                        ('is_enabled', 'show_in_navigation', 'access'),
                        ('themestyle_is_enabled',),)
         }
         ),
        ('View (Angular template)',
         {
             'fields': ('view_html',)
         }
         ),
        ('Controller (export default class)',
         {
             'fields': ('controller_js',)
         }
         ),
        ('Styles',
         {
             'fields': ('style_css', 'themestyle',)
         }
         ),
        ('Krogoth 1.x (AngularJS)',
         {
             'classes': ('collapse',),
             'fields': ('module_js', 'djangular_service', 'djangular_directive', 'djangular_slave_vc',
                        'path_to_static', 'is_lazy',)
         }
         ),
    )


class KrogothGantryServiceAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'name',)

    class Media:
        js = (
            '/static/fixtures/lib/codemirror.js',

            '/static/fixtures/mode/xml/xml.js',
            '/static/fixtures/mode/htmlmixed/htmlmixed.js',
            '/static/fixtures/mode/javascript/javascript.js',

            '/static/fixtures/addon/edit/matchtags.js',
            '/static/fixtures/addon/edit/closebrackets.js',
            '/static/fixtures/addon/edit/continuelist.js',
            '/static/fixtures/addon/edit/matchbrackets.js',
            '/static/fixtures/addon/edit/matchtags.js',
            '/static/fixtures/addon/edit/trailingspace.js',

            '/static/fixtures/addon/hint/javascript-hint.js',

            '/static/code_mirror_run_djangular_service.js',
        )
        css = {
            'all': ('/static/fixtures.css',
                    '/static/colorforth.css',
                    '/static/dracula.css',)
        }


class KrogothGantryDirectiveAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'name',)

    class Media:
        js = (
            '/static/fixtures/lib/codemirror.js',

            '/static/fixtures/mode/xml/xml.js',
            '/static/fixtures/mode/htmlmixed/htmlmixed.js',
            '/static/fixtures/mode/javascript/javascript.js',

            '/static/fixtures/addon/edit/matchtags.js',
            '/static/fixtures/addon/edit/closebrackets.js',
            '/static/fixtures/addon/edit/continuelist.js',
            '/static/fixtures/addon/edit/matchbrackets.js',
            '/static/fixtures/addon/edit/matchtags.js',
            '/static/fixtures/addon/edit/trailingspace.js',

            '/static/fixtures/addon/hint/javascript-hint.js',

            '/static/code_mirror_run_djangular_directive.js',
        )
        css = {
            'all': ('/static/fixtures.css',
                    '/static/colorforth.css',
                    '/static/dracula.css',)
        }


class KrogothGantrySlaveViewControllerAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'name',)

    class Media:
        js = (
            '/static/fixtures/lib/codemirror.js',

            '/static/fixtures/mode/xml/xml.js',
            '/static/fixtures/mode/htmlmixed/htmlmixed.js',
            '/static/fixtures/mode/javascript/javascript.js',

            '/static/fixtures/addon/edit/matchtags.js',
            '/static/fixtures/addon/edit/closebrackets.js',
            '/static/fixtures/addon/edit/continuelist.js',
            '/static/fixtures/addon/edit/matchbrackets.js',
            '/static/fixtures/addon/edit/matchtags.js',
            '/static/fixtures/addon/edit/trailingspace.js',

            '/static/fixtures/addon/hint/javascript-hint.js',

            '/static/code_mirror_run_djangular_slave.js',
        )
        css = {
            'all': ('/static/fixtures.css',
                    '/static/colorforth.css',
                    '/static/dracula.css',)
        }


class KrogothGantryCategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'title', 'parent', 'weight', 'icon',)
    list_filter = ('parent',)



admin.site.register(KrogothGantryCategory, KrogothGantryCategoryAdmin)

admin.site.register(KrogothGantryMasterViewController, KrogothGantryMasterViewControllerAdmin)
admin.site.register(KrogothGantryService, KrogothGantryServiceAdmin)
admin.site.register(KrogothGantryDirective, KrogothGantryDirectiveAdmin)
admin.site.register(KrogothGantrySlaveViewController, KrogothGantrySlaveViewControllerAdmin)
admin.site.register(AKGantryMasterViewController)
