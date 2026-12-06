from rest_framework.permissions import IsAdminUser
from rest_framework.views import APIView
from rest_framework.response import Response
from krogoth_gantry.models.gantry_models import KrogothGantrySlaveViewController, KrogothGantryMasterViewController



class MasterViewControllerEditorListView(APIView):
    # Reads and replaces KApp source code: staff only.
    permission_classes = (IsAdminUser,)

    def get(self, request, format=None):
        query = KrogothGantryMasterViewController.objects.all()
        list = []

        print('\n\nGET - MasterViewControllerEditorListView \n\n')

        for mvc in query:
            obj = {}
            obj['id'] = mvc.id
            obj['name'] = mvc.name
            obj['title'] = mvc.title
            list.append(obj)

        return Response(list)

class MasterViewControllerEditorDetailView(APIView):
    # Reads and replaces KApp source code: staff only.
    permission_classes = (IsAdminUser,)

    def get(self, request, format=None):
        query = KrogothGantryMasterViewController.objects.get(id=int(request.GET['id']))
        jsonobj = {}
        jsonobj['id'] = query.id
        jsonobj['name'] = query.name
        jsonobj['title'] = query.title
        jsonobj['view_html'] = query.view_html
        jsonobj['module_js'] = query.module_js
        jsonobj['controller_js'] = query.controller_js
        return Response(jsonobj)

    def put(self, request, *args, **kwargs):
        query = KrogothGantryMasterViewController.objects.get(id=int(request.GET['id']))
        query.name = request.data['name']
        query.title = request.data['title']
        query.controller_js = request.data['controller_js']
        query.module_js = request.data['module_js']
        query.view_html = request.data['view_html']
        query.save()
        jsonobj = {}
        jsonobj['id'] = query.id
        jsonobj['name'] = query.name
        jsonobj['title'] = query.title
        jsonobj['view_html'] = query.view_html
        jsonobj['module_js'] = query.module_js
        jsonobj['controller_js'] = query.controller_js
        return Response(jsonobj)



class SlaveViewControllerEditorListView(APIView):
    # Reads and replaces KApp source code: staff only.
    permission_classes = (IsAdminUser,)

    def get(self, request, format=None):
        query = KrogothGantryMasterViewController.objects.get(id=int(request.GET['master_id'])).djangular_slave_vc.all()
        list = []
        for svc in query:
            obj = {}
            obj['id'] = svc.id
            obj['name'] = svc.name
            obj['title'] = svc.title
            list.append(obj)
        return Response(list)

class SlaveViewControllerEditorDetailView(APIView):
    # Reads and replaces KApp source code: staff only.
    permission_classes = (IsAdminUser,)

    def get(self, request, format=None):
        query = KrogothGantrySlaveViewController.objects.get(id=int(request.GET['id']))
        jsonobj = {}
        jsonobj['id'] = query.id
        jsonobj['name'] = query.name
        jsonobj['title'] = query.title
        jsonobj['view_html'] = query.view_html
        # jsonobj['module_js'] = query.module_js
        jsonobj['controller_js'] = query.controller_js
        return Response(jsonobj)

    def put(self, request, *args, **kwargs):
        query = KrogothGantrySlaveViewController.objects.get(id=int(request.GET['id']))
        query.name = request.data['name']
        query.title = request.data['title']
        query.controller_js = request.data['controller_js']
        # query.module_js = request.data['module_js']
        query.view_html = request.data['view_html']
        query.save()
        jsonobj = {}
        jsonobj['id'] = query.id
        jsonobj['name'] = query.name
        jsonobj['title'] = query.title
        jsonobj['view_html'] = query.view_html
        # jsonobj['module_js'] = query.module_js
        jsonobj['controller_js'] = query.controller_js
        return Response(jsonobj)