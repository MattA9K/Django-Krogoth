from rest_framework import viewsets, filters
from rest_framework.permissions import IsAuthenticated, AllowAny
from kapp_notes.models import AKNote
from kapp_notes.serializers import AKNoteSerializer



class AKNoteViewSet(viewsets.ModelViewSet):
    """The signed-in user's own notes."""
    serializer_class = AKNoteSerializer
    permission_classes = (IsAuthenticated,)
    pagination_class = None

    def get_queryset(self):
        return AKNote.objects.filter(author=self.request.user)


