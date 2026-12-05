from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    """Lets a user have more than one note, and notes with an empty body."""

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('kapp_notes', '0001_initial'),
    ]

    operations = [
        migrations.AlterField(
            model_name='aknote',
            name='author',
            field=models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='published_by',
                                    to=settings.AUTH_USER_MODEL),
        ),
        migrations.AlterField(
            model_name='aknote',
            name='body',
            field=models.TextField(blank=True, default=''),
        ),
        migrations.AlterModelOptions(
            name='aknote',
            options={'ordering': ('-date_modified', '-date_created')},
        ),
    ]
