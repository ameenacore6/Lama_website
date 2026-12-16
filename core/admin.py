
from django.contrib import admin

from .models import (
    AdditionalService, Booking,
    EventPackage, Hall,
    HallBlockedDate,HallImage,
    HallReview,Payment,
    ReportedIssue, UserProfile,)

admin.site.register([
    AdditionalService,Booking,
    EventPackage,Hall,
    HallBlockedDate,HallImage, HallReview,
    Payment, ReportedIssue,
    UserProfile,])

# this imports all models and registers them with admin