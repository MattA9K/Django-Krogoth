from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.views import APIView

from krogoth_gantry.models.generic_contact_form import GenericContactForm

CONTENT_TYPE = 'application/json; charset=utf-8'

# Field name -> maximum length (None: no limit).
CONTACT_FIELDS = (('title', 255), ('sender', 120), ('body', None))


def contact_form_data(form, body=False):
    data = {
        'id': form.id,
        'title': form.title,
        'sender': form.sender,
        'pub_date': form.pub_date,
        'was_read': form.was_read,
        'is_hidden': form.is_hidden,
    }
    if body:
        data['body'] = form.body
    return data


class GenericContactViewCreate(APIView):
    """Anyone can send a message (the Contact us KApp)."""
    permission_classes = [AllowAny, ]

    def post(self, request, format=None):
        values = {}
        errors = {}
        for field, max_length in CONTACT_FIELDS:
            value = str(request.data.get(field) or '').strip()
            if not value:
                errors[field] = ['This field is required.']
            elif max_length and len(value) > max_length:
                errors[field] = ['Use at most %d characters.' % max_length]
            values[field] = value
        if errors:
            return JsonResponse(errors, status=400, content_type=CONTENT_TYPE)

        GenericContactForm.objects.create(**values)
        return JsonResponse({"result": "SUCCESS"}, content_type=CONTENT_TYPE, safe=False)


class GenericContactViewListAll(APIView):
    permission_classes = [IsAdminUser, ]

    def get(self, request, format=None):
        forms = GenericContactForm.objects.all().order_by('-pub_date')
        response = {'items': [contact_form_data(form) for form in forms]}
        return JsonResponse(response, content_type=CONTENT_TYPE, safe=False)


class GenericContactViewDetail(APIView):
    permission_classes = [IsAdminUser, ]

    def get(self, request, *args, **kwargs):
        form = get_object_or_404(GenericContactForm, id=kwargs.get('id'))
        if not form.was_read:
            form.was_read = True
            form.save(update_fields=['was_read'])
        return JsonResponse(contact_form_data(form, body=True), content_type=CONTENT_TYPE, safe=False)

    def delete(self, request, *args, **kwargs):
        """Archives the message (it is hidden from the inbox, not deleted)."""
        form = get_object_or_404(GenericContactForm, id=kwargs.get('id'))
        form.is_hidden = True
        form.save(update_fields=['is_hidden'])
        return JsonResponse({"result": "SUCCESS"}, content_type=CONTENT_TYPE, safe=False)
