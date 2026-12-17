
from django.db import models
from django_mongodb_backend.fields import ArrayField
from django_mongodb_backend.fields import ObjectIdField


class Hall(models.Model):
    name = models.CharField(max_length=200)
    area = models.CharField(max_length=100)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    max_capacity = models.SmallIntegerField()
    rating_avg = models.FloatField()
    is_featured = models.BooleanField()
    approval_status = models.CharField(max_length=50)
    event_types = ArrayField(models.CharField(max_length=100))
    facilities = ArrayField(models.CharField(max_length=100))
    location = models.JSONField()
    created_at = models.DateTimeField()
    owner_id = ObjectIdField(null=True, blank=True)

    class Meta:
        db_table = "halls"
        managed = False

    def __str__(self):
        return self.name


class AdditionalService(models.Model):
    name = models.CharField(max_length=200)
    category = models.CharField(max_length=100)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    description = models.TextField()
    is_available = models.BooleanField()

    class Meta:
        db_table = "services"
        managed = False

    def __str__(self):
        return self.name


class Booking(models.Model):
    booking_code = models.CharField(max_length=50)
    hall_id = ObjectIdField()
    customer_name = models.CharField(max_length=200)
    event_type = models.CharField(max_length=100)
    event_date = models.DateTimeField()
    num_days = models.SmallIntegerField()
    total_price = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=50)
    payment_status = models.CharField(max_length=50)
    package_details = models.JSONField(null=True, blank=True)
    selected_services = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = "bookings"
        managed = False

    def __str__(self):
        return self.booking_code


class Payment(models.Model):
    booking_id = ObjectIdField()
    booking_reference = models.CharField(max_length=50)
    payer_name = models.CharField(max_length=200)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    payment_method = models.CharField(max_length=50)
    payment_status = models.CharField(max_length=50)
    payment_date = models.DateTimeField()

    class Meta:
        db_table = "payments"
        managed = False

    def __str__(self):
        return self.booking_reference



class HallBlockedDate(models.Model):
    hall_id = ObjectIdField()
    blocked_date = models.DateTimeField()
    reason = models.CharField(max_length=200)

    class Meta:
        db_table = "blocked_dates"
        managed = False

    def __str__(self):
        return self.reason


class HallReview(models.Model):
    hall_id = ObjectIdField()
    booking_id = ObjectIdField(null=True, blank=True)
    customer_name = models.CharField(max_length=200)
    rating = models.IntegerField()
    comment = models.TextField()
    created_at = models.DateTimeField()

    class Meta:
        db_table = "reviews"
        managed = False

class UserProfile(models.Model):
    user_id = ObjectIdField(unique=True)
    role = models.CharField(max_length=30)
    phone = models.CharField(max_length=30, blank=True)
    is_active_account = models.BooleanField(default=True)
    business_name = models.CharField(max_length=200, blank=True)
    primary_area = models.CharField(max_length=100, blank=True)

    class Meta:
        db_table = "user_profiles"
        managed = False

    def __str__(self):
        return f"{self.role} profile"


class EventPackage(models.Model):
    name = models.CharField(max_length=200)
    description = models.TextField()
    price = models.DecimalField(max_digits=10, decimal_places=2)
    included_services = ArrayField(models.CharField(max_length=200))
    is_available = models.BooleanField()

    class Meta:
        db_table = "event_packages"
        managed = False

    def __str__(self):
        return self.name


class HallImage(models.Model):
    hall_id = ObjectIdField()
    image_path = models.CharField(max_length=500)
    alt_text = models.CharField(max_length=250)
    is_primary = models.BooleanField()
    uploaded_at = models.DateTimeField()

    class Meta:
        db_table = "hall_images"
        managed = False

    def __str__(self):
        return self.image_path


class ReportedIssue(models.Model):
    reporter_name = models.CharField(max_length=200)
    reporter_email = models.EmailField()
    subject = models.CharField(max_length=200)
    description = models.TextField()
    hall_id = ObjectIdField(null=True, blank=True)
    status = models.CharField(max_length=30)
    created_at = models.DateTimeField()

    class Meta:
        db_table = "reported_issues"
        managed = False

    def __str__(self):
        return self.subject

