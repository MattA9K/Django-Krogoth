from rest_framework import serializers
from kapp_notes.models import AKNote
from django.contrib.auth.models import User
from django.utils import timezone



class AKNoteSerializer(serializers.ModelSerializer):

    class Meta:
        model = AKNote
        fields = ('id', 'title', 'author', 'body', 'date_created', 'date_modified')
        read_only_fields = ('id', 'author', 'date_created', 'date_modified')

    def create(self, validated_data):
        validated_data['date_created'] = timezone.now()
        validated_data['date_modified'] = timezone.now()
        validated_data['author'] = User.objects.get(id=self.context['request'].user.id)
        return AKNote.objects.create(**validated_data)

    def update(self, instance, validated_data):
        instance.title = validated_data.get('title', instance.title)
        instance.body = validated_data.get('body', instance.body)
        instance.date_modified = timezone.now()
        instance.save()
        return instance

