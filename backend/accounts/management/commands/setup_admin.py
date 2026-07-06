from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

class Command(BaseCommand):
    """
    Django management command to seed the default admin superuser.
    Run with: python manage.py setup_admin
    """
    help = 'Seeds the database with the default admin superuser account'

    def handle(self, *args, **options):
        User = get_user_model()
        email = 'admin@gmail.com'
        password = 'admin123'
        
        if not User.objects.filter(email=email).exists():
            self.stdout.write(self.style.WARNING(f'Creating superuser for {email}...'))
            User.objects.create_superuser(
                email=email,
                password=password,
                name='System Admin',
                phone='0000000000',
                role='admin'
            )
            self.stdout.write(self.style.SUCCESS(f'Superuser {email} created successfully.'))
        else:
            self.stdout.write(self.style.SUCCESS(f'Superuser {email} already exists.'))
