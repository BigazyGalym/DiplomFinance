from django.contrib import admin
from django.urls import path, include
from accounts.views import HomeView
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('accounts.urls')),
    path('', HomeView.as_view(), name='root'),  # Fix for 404 on /
]+ static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)