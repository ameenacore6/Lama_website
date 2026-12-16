from django.apps import AppConfig


# Main application configuration for Lama
class CoreConfig(AppConfig):
    default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"
    name = "core"
    verbose_name = "Lama Event Platform"