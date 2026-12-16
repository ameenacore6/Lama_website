from django.shortcuts import render
from .models import Hall


def home(request):
    halls = Hall.objects.filter(approval_status="Approved")
    return render(request, "core/home.html", { "halls": halls})

    
    # data to display in web 