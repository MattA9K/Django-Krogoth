import hashlib
import os
import re

from django.db import models
from django.utils.html import format_html
from jawn.settings import BASE_DIR
from polymorphic.models import PolymorphicModel

# New KApps start from the files in static/web/app/MiscDVC/MasterVC/.
KAPP_TEMPLATE_DIR = os.path.join(BASE_DIR, 'static', 'web', 'app', 'MiscDVC', 'MasterVC')

# Krogoth 1.x KApps registered AngularJS controllers with angular.module(...).
LEGACY_KAPP_PATTERN = re.compile(r'angular\s*\.\s*module\s*\(')


def _read_kapp_template(filename):
    try:
        with open(os.path.join(KAPP_TEMPLATE_DIR, filename), encoding='utf-8') as f:
            return f.read()
    except OSError:
        return ''


def default_kapp_view():
    return _read_kapp_template('view.html')


def default_kapp_controller():
    return _read_kapp_template('controller.js')


def default_kapp_style():
    return _read_kapp_template('style.css')


#     ___________________________________
class KrogothGantryService(models.Model):
    name = models.CharField(max_length=52, unique=True)
    title = models.CharField(max_length=55,
                             default='Untitled krogoth_gantry Service',
                             help_text='Cosmetic display name for this service in the primary navigation view')
    service_js = models.TextField(default='', blank=True,
                                  help_text='Krogoth 1.x (AngularJS) service. Not used by Krogoth 2.')

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        self.service_js = self.service_js
        super(KrogothGantryService, self).save(*args, **kwargs)


#     _____________________________________
class KrogothGantryDirective(models.Model):
    name = models.CharField(max_length=51, unique=True)
    title = models.CharField(max_length=55,
                             default='Untitled krogoth_gantry Directive',
                             help_text='Cosmetic display name for this directive in the primary navigation view')
    directive_js = models.TextField(default='', blank=True,
                                    help_text='Krogoth 1.x (AngularJS) directive. Not used by Krogoth 2.')

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        self.directive_js = self.directive_js
        super(KrogothGantryDirective, self).save(*args, **kwargs)


#     _______________________________________________
class KrogothGantrySlaveViewController(models.Model):
    name = models.CharField(max_length=56, unique=True,
                            help_text='MUST BE EXACT NAME OF MASTER VIEW CONTROLLER.')
    title = models.CharField(max_length=55,
                             default='sideNav',
                             help_text='The name for this slave VC.')
    controller_js = models.TextField(default='', blank=True,
                                     help_text='Krogoth 1.x (AngularJS) slave controller. Not used by Krogoth 2.')
    view_html = models.TextField(default='', blank=True)

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        self.controller_js = self.controller_js
        super(KrogothGantrySlaveViewController, self).save(*args, **kwargs)


#     ________________________________
ICON_TYPES = (
    ('FA', 'Font Awesome'),
    ('MDI', 'Material Design Icon'),
    ('ENTYPO', 'Entypo'),
)


#     ____________________________________
class KrogothGantryCategory(PolymorphicModel):
    name = models.CharField(max_length=50, unique=True)
    title = models.CharField(max_length=55,
                             default='Untitled krogoth_gantry Application',
                             help_text='Cosmetic display name for this app in the primary navigation view')
    weight = models.IntegerField(default=3)
    parent = models.ForeignKey('KrogothGantryCategory', on_delete=models.CASCADE, null=True, blank=True)
    icon = models.CharField(max_length=64, default='', blank=True,
                            help_text='Lucide icon name (https://lucide.dev/icons/) shown in the navigation.')
    description = models.CharField(max_length=200, default='', blank=True,
                                   help_text='Shown under the category title in the navigation.')

    def __str__(self):
        return self.name

    @classmethod
    def get_or_create_catagory(cls, named: str, titled: str):
        catagory_exists = cls.objects.filter(name=named, title=titled)
        if len(catagory_exists) > 0:
            return catagory_exists.first()
        else:
            cat = cls.objects.create(name=named.replace('.', ''), title=titled)
            cat.save()
            return cat


#     ________________________________________________


class KrogothGantryMasterViewController(PolymorphicModel):
    """A KApp: an Angular template, a controller class and CSS, stored in the database.

    The Angular frontend downloads these fields from /krogoth_gantry/api/kapps/<name>/
    and compiles them in the browser (see krogoth_frontend/src/app/domains/kapps/).
    """
    ACCESS_PUBLIC = 'public'
    ACCESS_AUTHENTICATED = 'authenticated'
    ACCESS_STAFF = 'staff'
    ACCESS_CHOICES = (
        (ACCESS_PUBLIC, 'Everyone'),
        (ACCESS_AUTHENTICATED, 'Signed-in users'),
        (ACCESS_STAFF, 'Staff only'),
    )

    name = models.CharField(max_length=50, unique=True,
                            help_text='Used in the URL: https://your.site/<name>')
    title = models.CharField(max_length=55,
                             default='Untitled krogoth_gantry Application',
                             help_text='Cosmetic display name for this app in the primary navigation view')
    category = models.ForeignKey(KrogothGantryCategory,
                                 on_delete=models.CASCADE)
    icon = models.CharField(max_length=64, default='app-window', blank=True,
                            help_text='Lucide icon name (https://lucide.dev/icons/) shown in the navigation.')
    weight = models.IntegerField(default=5, help_text='Order in the navigation (lowest first).')
    show_in_navigation = models.BooleanField(default=True,
                                             help_text='Detail pages (opened from other KApps) can be hidden '
                                                       'from the navigation.')
    access = models.CharField(max_length=16, choices=ACCESS_CHOICES, default=ACCESS_PUBLIC,
                              help_text='Who can open this KApp.')
    module_js = models.TextField(default='', blank=True,
                                 help_text='Krogoth 1.x (AngularJS) module code. Not used by Krogoth 2.')
    controller_js = models.TextField(default=default_kapp_controller, blank=True,
                                     help_text='ES module: export default class { ... }')
    view_html = models.TextField(default=default_kapp_view, blank=True,
                                 help_text='Angular template.')
    style_css = models.TextField(default=default_kapp_style, blank=True,
                                 help_text='CSS scoped to this KApp.')
    themestyle_is_enabled = models.BooleanField(default=True)
    themestyle = models.TextField(default='', blank=True,
                                  help_text='Global CSS, added to the page while this KApp is open.')
    is_enabled = models.BooleanField(default=True,
                                     help_text='When disabled, this javascript code and html code will not be loaded.')
    djangular_service = models.ManyToManyField(KrogothGantryService,
                                               blank=True,
                                               related_name='provider')
    djangular_directive = models.ManyToManyField(KrogothGantryDirective,
                                                 blank=True,
                                                 related_name='displayer')
    djangular_slave_vc = models.ManyToManyField(KrogothGantrySlaveViewController,
                                                blank=True,
                                                related_name='owner')

    path_to_static = models.CharField(default='NOT_SET', max_length=125)
    is_lazy = models.BooleanField(default=False,
                                  help_text='If lazy, this master view controller will not load until accessed.')
    date_modified = models.DateTimeField(auto_now=True, null=True)
    source_hash = models.CharField(max_length=64, default='', blank=True, editable=False,
                                   help_text='Hash of the code last loaded from static/web/app by collectdvc. '
                                             'collectdvc only updates KApps whose code still matches it, so '
                                             'changes made in the KApp Studio are not overwritten.')

    @property
    def is_legacy(self):
        """True for Krogoth 1.x KApps whose controller is still AngularJS code."""
        return bool(LEGACY_KAPP_PATTERN.search(self.controller_js or ''))

    @property
    def is_from_filesystem(self):
        return bool(self.path_to_static) and self.path_to_static != 'NOT_SET'

    def code_hash(self):
        return kapp_code_hash(self.view_html, self.controller_js, self.style_css, self.themestyle)

    def can_be_opened_by(self, user):
        if not self.is_enabled:
            return bool(user and user.is_authenticated and user.is_staff)
        if self.access == self.ACCESS_STAFF:
            return bool(user and user.is_authenticated and user.is_staff)
        if self.access == self.ACCESS_AUTHENTICATED:
            return bool(user and user.is_authenticated)
        return True

    @property
    def get_theme_style(self):
        if self.themestyle_is_enabled == True:
            return self.themestyle
        else:
            return '/*THEMESTYLE_DISABLED*/'

    def icon_as_html(self):
        return format_html('<code>{}</code>', self.icon)
    icon_as_html.short_description = 'Icon'

    def __str__(self):
        return self.title

    def get_module_js_compiled(self, old_module: str):
        subcat = ''
        cat = ''
        if self.category is not None:
            if self.category.parent is not None:
                cat = self.category.parent.name
            subcat = self.category.name

        # if cat == "NO_CAT":
        #     cat_set = old_module.replace('AK_NAVCAT_KROGOTH.', "")
        # else:
        #     cat_set = old_module.replace('AK_NAVCAT_KROGOTH', cat)
        # if subcat == "NO_SUBCAT":
        #     subcat_set = cat_set.replace('AK_SUBCATAGORY_KROGOTH.', "")
        # else:
        #     subcat_set = cat_set.replace('AK_SUBCATAGORY_KROGOTH', subcat)

        cat_set = old_module.replace('AK_NAVCAT_KROGOTH', cat)
        subcat_set = cat_set.replace('AK_SUBCATAGORY_KROGOTH', subcat)
        return subcat_set

    @property
    def compileModuleSlaves(self):
        djangular_slaves = self.djangular_slave_vc.all()
        slave_controllers_js = ''
        slave__states = []
        msApiProviders = []
        for slave in djangular_slaves:
            CRUD_MODEL = 'SampleModelOneView'
            # slave.name = self.name
            STATE_IDENTIFIER = 'FUSE_APP_NAME.' + slave.name
            STATE_URI = slave.name
            print('dude... wtf...')
            slave_identifier = slave.name + '.' + slave.name  # FUSE_APP_NAME._SLAVE_NAME_
            state_pt_1 = ".state('app." + self.name + "." + slave.name + "', {url: '/" + STATE_URI + "/:id', views: { "
            state_pt_2 = "'content@app': { templateUrl: '/krogoth_gantry/DynamicHTMLSlaveInjector/?name=" + str(
                slave.name) + "', "
            state_pt_3 = " controller: '" + slave.name + "Controller as vm' } "
            state_pt_4 = "  }, resolve: { Model" + slave.name + ": function (msApi) { "
            state_pt_5 = " return msApi.resolve('app." + STATE_IDENTIFIER + "REST@get' "
            state_pt_6 = " ); } } })  "
            msApiStateItem = state_pt_1 + state_pt_2 + state_pt_3 + state_pt_4 + state_pt_5 + state_pt_6
            msApiProvider = "msApiProvider.register('app." + STATE_IDENTIFIER + "REST', ['"
            msApiProvider += "/krogoth_gantry/CRUD/" + CRUD_MODEL + "/:id']);\n"
            slave__states.append(msApiStateItem)
            msApiProviders.append(msApiProvider)
            slave_controllers_js += slave.controller_js.replace('_SLAVE_NAME_', slave.name).replace('FUSE_APP_NAME',
                                                                                                    self.name)
            slave_controllers_js += '\n'

        statesAsString = ''
        providersAsString = ''
        for state in slave__states:
            statesAsString += state

        for provider in msApiProviders:
            providersAsString += provider

        module_with_injected_msApi = self.module_js.replace('_DJANGULAR_SLAVE_VC_INJECTION_POINT_', statesAsString)
        module_with_injected_msApi_2 = module_with_injected_msApi.replace('_DJANGULAR_SLAVE_MSAPI_INJECTION_POINT_',
                                                                          providersAsString)

        newMsNavSrv = ''
        for slave in djangular_slaves:
            parse_1 = "msNavigationServiceProvider.saveItem('FUSE_APP_NAME." + slave.name + "', { "
            parse_2 = "	title: '" + slave.title + "', "
            parse_3 = " icon: 'icon-bullet', "
            parse_4 = " state: 'app.FUSE_APP_NAME." + slave.name + "', "
            parse_5 = " weight: 3 }); "
            newMsNavSrv += parse_1 + parse_2 + parse_3 + parse_4 + parse_5
            newMsNavSrv += '\n'
            print(newMsNavSrv)

        module_with_injected_navigation = module_with_injected_msApi_2.replace(
            '_DJANGULAR_SLAVE_NAV_SERVICE_INJECTIONS_', newMsNavSrv)
        return_obj = {}
        return_obj['slave_controllers_js'] = slave_controllers_js
        return_obj['module_with_injected_navigation'] = self.get_module_js_compiled(
            old_module=module_with_injected_navigation)
        return return_obj

    def save(self, *args, **kwargs):
        # self.module_js = self.module_js
        # self.controller_js = self.controller_js
        super(KrogothGantryMasterViewController, self).save(*args, **kwargs)


class AKGantryMasterViewController(KrogothGantryMasterViewController):
    class Meta:
        proxy = True


def kapp_code_hash(view_html, controller_js, style_css, themestyle):
    digest = hashlib.sha256()
    for part in (view_html, controller_js, style_css, themestyle):
        digest.update((part or '').encode('utf-8'))
        digest.update(b'\0')
    return digest.hexdigest()
