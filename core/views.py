
from datetime import datetime, time, timedelta
from decimal import Decimal

from django.contrib import messages
from django.contrib.auth import login, logout
from django.core.files.storage import default_storage
from django.shortcuts import render, redirect, get_object_or_404
from django.utils import timezone
from django.views.decorators.http import require_POST

from .models import (
    Hall,
    UserProfile,
    HallReview,
    Booking,
    HallBlockedDate,
    Payment,
    HallImage,
    ReportedIssue,
    AdditionalService,
    EventPackage,
)

from .forms import (
    RegistrationForm,
    LoginForm,
    HallSearchForm,
    BookingForm,
    ReviewForm,
    PaymentForm,
    HallForm,
    OwnerBlockedDateForm,
    BusinessProfileForm,
    HallImageForm,
    ReportIssueForm,
)


# --------------------------------------------------
# PUBLIC PAGES
# --------------------------------------------------

def home(request):
    halls = Hall.objects.filter(approval_status="Approved")

    # Find the primary image for each hall.
    for hall in halls:
        hall.primary_image = HallImage.objects.filter(
            hall_id=hall.pk,
            is_primary=True
        ).first()

    services = AdditionalService.objects.filter(
        is_available=True
    ).order_by("name")

    context = {
        "halls": halls,
        "services": services,
    }

    return render(request, "core/home.html", context)


def services(request):
    available_services = AdditionalService.objects.filter(
        is_available=True
    ).order_by("name")

    available_packages = EventPackage.objects.filter(
        is_available=True
    ).order_by("price")

    context = {
        "services": available_services,
        "packages": available_packages,
    }

    return render(request, "core/services.html", context)


def about(request):
    return render(request, "core/about.html")


# --------------------------------------------------
# USER ACCESS CHECKS
# --------------------------------------------------

def owner_access(request):
    """
    Check whether the current user is a hall owner.

    Return the user's profile if access is allowed.
    Otherwise, return None.
    """

    if not request.user.is_authenticated:
        return None

    profile = UserProfile.objects.filter(
        user_id=request.user.pk
    ).first()

    if profile is None or profile.role != "hall_owner":
        return None

    return profile


def admin_access(request):
    """
    Check whether the current user is a Django superuser.
    """

    if not request.user.is_authenticated:
        return redirect("login")

    if not request.user.is_superuser:
        messages.error(
            request,
            "You are not authorized to access this page."
        )
        return redirect("home")

    return None


# --------------------------------------------------
# REGISTRATION AND LOGIN
# --------------------------------------------------

def register(request):
    if request.method == "POST":
        form = RegistrationForm(request.POST)

        if form.is_valid():
            user = form.save()

            # Save the email address entered during registration.
            user.email = form.cleaned_data["email"]
            user.save()

            # Create a profile for the new user.
            UserProfile.objects.create(
                user_id=user.pk,
                role=form.cleaned_data["account_type"],
                is_active_account=True
            )

            login(request, user)

            messages.success(
                request,
                "Your account has been created successfully."
            )

            return redirect("home")

    else:
        form = RegistrationForm()

    return render(request, "core/register.html", {"form": form})


def user_login(request):
    if request.method == "POST":
        form = LoginForm(request, data=request.POST)

        if form.is_valid():
            user = form.get_user()
            login(request, user)

            return redirect("home")

    else:
        form = LoginForm()

    return render(request, "core/login.html", {"form": form})


def user_logout(request):
    logout(request)
    return redirect("home")


# --------------------------------------------------
# HALL SEARCH AND DETAILS
# --------------------------------------------------

def hall_search(request):
    form = HallSearchForm(request.GET or None)

    halls = Hall.objects.filter(approval_status="Approved")

    if form.is_valid():
        search = form.cleaned_data.get("search")
        area = form.cleaned_data.get("area")
        event_type = form.cleaned_data.get("event_type")
        max_price = form.cleaned_data.get("max_price")
        min_capacity = form.cleaned_data.get("min_capacity")

        if search:
            halls = halls.filter(name__icontains=search)

        if area:
            halls = halls.filter(area__icontains=area)

        if event_type:
            halls = halls.filter(
                event_types__contains=[event_type]
            )

        if max_price is not None:
            halls = halls.filter(price__lte=max_price)

        if min_capacity is not None:
            halls = halls.filter(max_capacity__gte=min_capacity)

    # Add the primary image to each hall.
    for hall in halls:
        hall.primary_image = HallImage.objects.filter(
            hall_id=hall.pk,
            is_primary=True
        ).first()

    context = {
        "form": form,
        "halls": halls,
    }

    return render(request, "core/hall_search.html", context)


def hall_details(request, hall_id):
    hall = get_object_or_404(
        Hall,
        pk=hall_id,
        approval_status="Approved"
    )

    reviews = HallReview.objects.filter(
        hall_id=hall.pk
    ).order_by("-created_at")

    hall_images = HallImage.objects.filter(
        hall_id=hall.pk
    ).order_by("-is_primary", "uploaded_at")

    context = {
        "hall": hall,
        "reviews": reviews,
        "hall_images": hall_images,
    }

    return render(request, "core/hall_details.html", context)


# --------------------------------------------------
# CUSTOMER BOOKINGS
# --------------------------------------------------

def create_booking(request, hall_id):
    hall = get_object_or_404(
        Hall,
        pk=hall_id,
        approval_status="Approved"
    )

    if not request.user.is_authenticated:
        return redirect("login")

    form = BookingForm(
        request.POST or None,
        event_types=hall.event_types
    )

    if request.method == "POST" and form.is_valid():

        start_date = form.cleaned_data["start_date"]
        end_date = form.cleaned_data["end_date"]

        num_days = (end_date - start_date).days + 1

        selected_package = form.cleaned_data["event_package"]
        selected_services = form.cleaned_data["additional_services"]

        # Convert the selected dates into timezone-aware datetimes.
        start_datetime = timezone.make_aware(
            datetime.combine(start_date, time.min)
        )

        end_datetime = timezone.make_aware(
            datetime.combine(
                end_date + timedelta(days=1),
                time.min
            )
        )

        # Check that the booking does not start in the past.
        if start_date < timezone.localdate():

            form.add_error(
                "start_date",
                "Choose a future date."
            )

        else:
            existing_bookings = Booking.objects.filter( hall_id=hall.pk,status="Confirmed")
            overlapping = False

            # Check whether any existing booking overlaps.
            for booking in existing_bookings:

                booking_end = booking.event_date + timedelta(
                    days=booking.num_days
                )

                if (
                    start_datetime < booking_end
                    and end_datetime > booking.event_date
                ):
                    overlapping = True
                    break

            # Check whether any selected date is blocked.
            blocked_dates = HallBlockedDate.objects.filter(
                hall_id=hall.pk,
                blocked_date__gte=start_datetime,
                blocked_date__lt=end_datetime
            )

            if overlapping:

                form.add_error(
                    None,
                    "This hall is already booked for those dates."
                )

            elif blocked_dates.exists():

                form.add_error(
                    None,
                    "The hall is unavailable on one or more selected dates."
                )

            else:

                # Calculate the hall price.
                hall_total = hall.price * num_days

                # Calculate the selected package price.
                package_price = (
                    selected_package.price
                    if selected_package
                    else Decimal("0.00")
                )

                # Find the services already included in the package.
                included_services = (
                    selected_package.included_services
                    if selected_package
                    else []
                )

                # Only charge for additional services not included
                # in the selected package.
                extra_services = [
                    service
                    for service in selected_services
                    if service.name not in included_services
                ]

                services_total = sum(
                    (
                        service.price
                        for service in extra_services
                    ),
                    Decimal("0.00")
                )

                final_total = (
                    hall_total
                    + package_price
                    + services_total
                )

                # Save the selected package details.
                package_data = None

                if selected_package:
                    package_data = {
                        "package_id": str(selected_package.pk),
                        "name": selected_package.name,
                        "description": selected_package.description,
                        "price": str(selected_package.price),
                        "included_services": list(
                            selected_package.included_services
                        ),
                    }

                # Save the selected additional services.
                services_data = []

                for service in extra_services:
                    services_data.append({
                        "service_id": str(service.pk),
                        "name": service.name,
                        "category": service.category,
                        "price": str(service.price),
                    })

                # Create the booking in MongoDB.
                booking = Booking.objects.create(
                    booking_code=(
                        f"LAMA-{timezone.now().strftime('%Y%m%d%H%M%S')}"
                    ),
                    hall_id=hall.pk,
                    customer_name=request.user.username,
                    event_type=form.cleaned_data["event_type"],
                    event_date=start_datetime,
                    num_days=num_days,
                    total_price=final_total,
                    status="Pending",
                    payment_status="Unpaid",
                    package_details=package_data,
                    selected_services=services_data,
                )

                messages.success(
                    request,
                    "Your booking has been created. Please continue to payment."
                )

                return redirect(
                    "make_payment",
                    booking_id=booking.pk
                )

    context = {
        "form": form,
        "hall": hall,
        "packages": form.fields["event_package"].queryset,
        "services": form.fields["additional_services"].queryset,
        "selected_package_id": request.POST.get("event_package", ""),
        "selected_service_ids": request.POST.getlist(
            "additional_services"
        ),
    }

    return render(
        request,
        "core/create_booking.html",
        context
    )


def booking_success(request, booking_id):
    if not request.user.is_authenticated:
        return redirect("login")

    booking = get_object_or_404(
        Booking,
        pk=booking_id,
        customer_name=request.user.username
    )

    return render(
        request,
        "core/booking_success.html",
        {"booking": booking}
    )



def my_bookings(request):
    if not request.user.is_authenticated:
        return redirect("login")

    bookings = Booking.objects.filter(
        customer_name=request.user.username,
        status__in=["Confirmed", "Completed", "Cancelled"]
    ).order_by("-event_date")

    for booking in bookings:

        # Find the payment for this booking.
        booking.payment_record = Payment.objects.filter(
            booking_id=booking.pk,
            payment_status="Paid"
        ).first()

        # Mark a paid booking as Completed after its event ends.
        event_end = booking.event_date + timedelta(
            days=booking.num_days
        )

        if (
            booking.status == "Confirmed"
            and booking.payment_status == "Paid"
            and event_end <= timezone.now()
        ):
            booking.status = "Completed"
            booking.save()

        # Check whether this specific booking has a review.
        booking.has_review = HallReview.objects.filter(
            booking_id=booking.pk
        ).exists()

        # Allow reviews only for completed, paid bookings.
        booking.can_review = (
            booking.status == "Completed"
            and booking.payment_status == "Paid"
            and booking.payment_record is not None
            and not booking.has_review
        )

    return render(
        request,
        "core/my_bookings.html",
        {"bookings": bookings}
    )



@require_POST
def cancel_booking(request, booking_id):
    if not request.user.is_authenticated:
        return redirect("login")

    booking = get_object_or_404(
        Booking,
        pk=booking_id,
        customer_name=request.user.username
    )

    if (
        booking.status == "Confirmed"
        and booking.payment_status == "Paid"
    ):
        booking.status = "Cancelled"
        booking.save()

        messages.warning(
            request,
            "Your booking has been cancelled. "
            "Please note that payments are non-refundable."
        )

    else:
        messages.error(
            request,
            "Only confirmed and paid bookings can be cancelled."
        )

    return redirect("my_bookings")


# --------------------------------------------------
# HALL REVIEWS
# --------------------------------------------------


def submit_review(request, hall_id):
    if not request.user.is_authenticated:
        return redirect("login")

    profile = UserProfile.objects.filter(
        user_id=request.user.pk
    ).first()

    if profile is None or profile.role != "customer":
        return redirect("home")

    hall = get_object_or_404(
        Hall,
        pk=hall_id,
        approval_status="Approved"
    )

    # Get the booking ID.
    if request.method == "POST":
        booking_id = request.POST.get("booking_id")
    else:
        booking_id = request.GET.get("booking_id")

    if not booking_id:
        messages.error(
            request,
            "Please select a valid booking."
        )
        return redirect("my_bookings")

    # Find a booking belonging to this customer and hall.
    booking = get_object_or_404(
        Booking,
        pk=booking_id,
        hall_id=hall.pk,
        customer_name=request.user.username,
        status__in=["Confirmed", "Completed"],
        payment_status="Paid"
    )

    # Verify that payment was actually recorded.
    payment_exists = Payment.objects.filter(
        booking_id=booking.pk,
        payment_status="Paid"
    ).exists()

    # Check that the event has finished.
    event_end = booking.event_date + timedelta(
        days=booking.num_days
    )

    if not payment_exists or event_end > timezone.now():
        messages.error(
            request,
            "You can only review a hall after your paid event has finished."
        )
        return redirect("my_bookings")

    # Mark the booking as Completed if necessary.
    if booking.status == "Confirmed":
        booking.status = "Completed"
        booking.save()

    # Prevent duplicate reviews for the same booking.
    existing_review = HallReview.objects.filter(
        booking_id=booking.pk
    ).first()

    if existing_review:
        messages.error(
            request,
            "You have already reviewed this booking."
        )
        return redirect("my_bookings")

    if request.method == "POST":
        form = ReviewForm(request.POST)

        if form.is_valid():

            HallReview.objects.create(
                hall_id=hall.pk,
                booking_id=booking.pk,
                customer_name=request.user.username,
                rating=int(form.cleaned_data["rating"]),
                comment=form.cleaned_data["comment"],
                created_at=timezone.now()
            )

            # Recalculate the hall's average rating.
            ratings = HallReview.objects.filter(
                hall_id=hall.pk
            ).values_list("rating", flat=True)

            ratings = list(ratings)

            if ratings:
                hall.rating_avg = sum(ratings) / len(ratings)
                hall.save()

            messages.success(
                request,
                "Your review has been submitted successfully."
            )

            return redirect(
                "hall_details",
                hall_id=hall.pk
            )

    else:
        form = ReviewForm()

    context = {
        "form": form,
        "hall": hall,
        "booking_id": booking.pk,
    }

    return render(
        request,
        "core/submit_review.html",
        context
    )


# --------------------------------------------------
# SIMULATED PAYMENT
# --------------------------------------------------


def make_payment(request, booking_id):
    if not request.user.is_authenticated:
        return redirect("login")

    booking = get_object_or_404(
        Booking,
        pk=booking_id,
        customer_name=request.user.username
    )

    if booking.status == "Cancelled":
        messages.error(request, "This booking has been cancelled.")
        return redirect("my_bookings")

    if booking.payment_status == "Paid":
        return redirect(
            "booking_success",
            booking_id=booking.pk
        )

    hall = get_object_or_404(
        Hall,
        pk=booking.hall_id
    )

    form = PaymentForm(request.POST or None)

    if request.method == "POST" and form.is_valid():

        # Check whether another confirmed booking overlaps.
        booking_end = booking.event_date + timedelta(
            days=booking.num_days
        )

        existing_bookings = Booking.objects.filter(
            hall_id=booking.hall_id,
            status="Confirmed"
        ).exclude(pk=booking.pk)

        overlapping = False

        for existing_booking in existing_bookings:

            existing_end = existing_booking.event_date + timedelta(
                days=existing_booking.num_days
            )

            if (
                booking.event_date < existing_end
                and booking_end > existing_booking.event_date
            ):
                overlapping = True
                break

        # Check whether the hall has since been blocked.
        blocked_dates = HallBlockedDate.objects.filter(
            hall_id=booking.hall_id,
            blocked_date__gte=booking.event_date,
            blocked_date__lt=booking_end
        )

        if overlapping or blocked_dates.exists():

            booking.status = "Cancelled"
            booking.save()

            messages.error(
                request,
                "Sorry, this hall is no longer available for your selected dates. Your booking has been cancelled and payment was not processed."
            )

            return redirect("my_bookings")

        # Only pending unpaid bookings can proceed to payment.
        if booking.status != "Pending":
            messages.error(
                request,
                "This booking cannot be paid."
            )
            return redirect("my_bookings")

        # Check whether a payment record already exists.
        payment = Payment.objects.filter(
            booking_id=booking.pk
        ).first()

        if payment is None:

            Payment.objects.create(
                booking_id=booking.pk,
                booking_reference=booking.booking_code,
                payer_name=request.user.username,
                amount=booking.total_price,
                payment_method=form.cleaned_data["payment_method"],
                payment_status="Paid",
                payment_date=timezone.now()
            )

        else:

            payment.booking_reference = booking.booking_code
            payment.payer_name = request.user.username
            payment.amount = booking.total_price
            payment.payment_method = form.cleaned_data["payment_method"]
            payment.payment_status = "Paid"
            payment.payment_date = timezone.now()
            payment.save()

        booking.payment_status = "Paid"
        booking.status = "Confirmed"
        booking.save()

        messages.success(
            request,
            "Your payment has been recorded successfully."
        )

        return redirect(
            "booking_success",
            booking_id=booking.pk
        )

    context = {
        "form": form,
        "booking": booking,
        "hall": hall,
        "daily_price": hall.price,
        "hall_total": hall.price * booking.num_days,
        "package_details": booking.package_details,
        "selected_services": booking.selected_services or [],
        "total_price": booking.total_price,
    }

    return render(
        request,
        "core/make_payment.html",
        context
    )


# --------------------------------------------------
# HALL OWNER DASHBOARD
# --------------------------------------------------

def owner_dashboard(request):
    profile = owner_access(request)

    if profile is None:
        return redirect(
            "login" if not request.user.is_authenticated else "home"
        )

    halls = Hall.objects.filter(
        owner_id=request.user.pk
    )

    hall_ids = halls.values_list("id", flat=True)

    bookings = Booking.objects.filter(
        hall_id__in=hall_ids
    ).order_by("-event_date")

    booking_ids = bookings.values_list("id", flat=True)

    payments = Payment.objects.filter(
        booking_id__in=booking_ids
    ).order_by("-payment_date")

    blocked_dates = HallBlockedDate.objects.filter(
        hall_id__in=hall_ids
    ).order_by("blocked_date")

    images = HallImage.objects.filter(
        hall_id__in=hall_ids
    )

    upcoming_bookings = bookings.filter(
        event_date__gte=timezone.now(),
        status__in=["Pending", "Confirmed"]
    )

    context = {
        "profile": profile,
        "halls": halls,
        "bookings": bookings,
        "payments": payments,
        "blocked_dates": blocked_dates,
        "images": images,
        "blocked_form": OwnerBlockedDateForm(halls=halls),
        "total_halls": halls.count(),
        "pending_halls": halls.filter(
            approval_status="Pending"
        ).count(),
        "approved_halls": halls.filter(
            approval_status="Approved"
        ).count(),
        "total_bookings": bookings.count(),
        "upcoming_bookings": upcoming_bookings.count(),
    }

    return render(
        request,
        "core/owner_dashboard.html",
        context
    )


def add_hall(request):
    profile = owner_access(request)

    if profile is None:
        return redirect(
            "login" if not request.user.is_authenticated else "home"
        )

    if request.method == "POST":
        form = HallForm(request.POST)

        if form.is_valid():

            hall = form.save(commit=False)

            hall.owner_id = request.user.pk
            hall.approval_status = "Pending"
            hall.rating_avg = 0
            hall.is_featured = False
            hall.created_at = timezone.now()

            hall.save()

            messages.success(
                request,
                "Your hall has been submitted for approval."
            )

            return redirect("owner_dashboard")

    else:
        form = HallForm()

    return render(
        request,
        "core/add_hall.html",
        {"form": form}
    )


def edit_hall(request, hall_id):
    profile = owner_access(request)

    if profile is None:
        return redirect(
            "login" if not request.user.is_authenticated else "home"
        )

    hall = get_object_or_404(
        Hall,
        pk=hall_id,
        owner_id=request.user.pk
    )

    if request.method == "POST":
        form = HallForm(request.POST, instance=hall)

        if form.is_valid():

            updated_hall = form.save(commit=False)

            # Send edited hall details for approval again.
            updated_hall.approval_status = "Pending"
            updated_hall.save()

            messages.success(
                request,
                "Hall details updated and sent for approval."
            )

            return redirect("owner_dashboard")

    else:
        form = HallForm(instance=hall)

    context = {
        "form": form,
        "hall": hall,
    }

    return render(
        request,
        "core/edit_hall.html",
        context
    )


# --------------------------------------------------
# HALL IMAGE GALLERY
# --------------------------------------------------

def manage_hall_gallery(request, hall_id):
    profile = owner_access(request)

    if profile is None:
        return redirect(
            "login" if not request.user.is_authenticated else "home"
        )

    hall = get_object_or_404(
        Hall,
        pk=hall_id,
        owner_id=request.user.pk
    )

    if request.method == "POST":
        form = HallImageForm(
            request.POST,
            request.FILES
        )

        if form.is_valid():

            uploaded_file = form.cleaned_data["image"]

            file_path = default_storage.save(
                f"halls/{hall.pk}/{uploaded_file.name}",
                uploaded_file
            )

            # If the new image is primary, remove the primary
            # setting from the other images.
            if form.cleaned_data["is_primary"]:
                HallImage.objects.filter(
                    hall_id=hall.pk
                ).update(is_primary=False)

            HallImage.objects.create(
                hall_id=hall.pk,
                image_path=file_path,
                alt_text=form.cleaned_data["alt_text"],
                is_primary=form.cleaned_data["is_primary"],
                uploaded_at=timezone.now()
            )

            messages.success(
                request,
                "Image uploaded successfully."
            )

            return redirect(
                "manage_hall_gallery",
                hall_id=hall.pk
            )

    else:
        form = HallImageForm()

    images = HallImage.objects.filter(
        hall_id=hall.pk
    )

    context = {
        "hall": hall,
        "form": form,
        "images": images,
    }

    return render(
        request,
        "core/hall_gallery.html",
        context
    )


@require_POST
def delete_hall_image(request, image_id):
    profile = owner_access(request)

    if profile is None:
        return redirect(
            "login" if not request.user.is_authenticated else "home"
        )

    image = get_object_or_404(
        HallImage,
        pk=image_id
    )

    # Make sure the image belongs to a hall owned by this user.
    hall = get_object_or_404(
        Hall,
        pk=image.hall_id,
        owner_id=request.user.pk
    )

    default_storage.delete(image.image_path)
    image.delete()

    messages.success(
        request,
        "Image deleted."
    )

    return redirect(
        "manage_hall_gallery",
        hall_id=hall.pk
    )


# --------------------------------------------------
# BLOCKED DATES
# --------------------------------------------------

@require_POST
def block_hall_date(request):
    profile = owner_access(request)

    if profile is None:
        return redirect(
            "login" if not request.user.is_authenticated else "home"
        )

    halls = Hall.objects.filter(
        owner_id=request.user.pk
    )

    form = OwnerBlockedDateForm(
        request.POST,
        halls=halls
    )

    if form.is_valid():

        hall = form.cleaned_data["hall"]
        selected_date = form.cleaned_data["blocked_date"]

        if selected_date < timezone.localdate():

            messages.error(
                request,
                "You cannot block a past date."
            )

        elif HallBlockedDate.objects.filter(
            hall_id=hall.pk,
            blocked_date__date=selected_date
        ).exists():

            messages.error(
                request,
                "That date is already blocked."
            )

        else:

            blocked_datetime = timezone.make_aware(
                datetime.combine(selected_date, time.min)
            )

            HallBlockedDate.objects.create(
                hall_id=hall.pk,
                blocked_date=blocked_datetime,
                reason=form.cleaned_data["reason"]
            )

            messages.success(
                request,
                "Date blocked successfully."
            )

    else:
        messages.error(
            request,
            "Please check the blocked-date form."
        )

    return redirect("owner_dashboard")


@require_POST
def remove_blocked_date(request, blocked_id):
    profile = owner_access(request)

    if profile is None:
        return redirect(
            "login" if not request.user.is_authenticated else "home"
        )

    hall_ids = Hall.objects.filter(
        owner_id=request.user.pk
    ).values_list("id", flat=True)

    blocked = get_object_or_404(
        HallBlockedDate,
        pk=blocked_id,
        hall_id__in=hall_ids
    )

    blocked.delete()

    messages.success(
        request,
        "Blocked date removed."
    )

    return redirect("owner_dashboard")


# --------------------------------------------------
# BUSINESS PROFILE
# --------------------------------------------------

def edit_business_profile(request):
    profile = owner_access(request)

    if profile is None:
        return redirect(
            "login" if not request.user.is_authenticated else "home"
        )

    if request.method == "POST":
        form = BusinessProfileForm(
            request.POST,
            instance=profile
        )

        if form.is_valid():
            form.save()

            messages.success(
                request,
                "Business profile updated."
            )

            return redirect("owner_dashboard")

    else:
        form = BusinessProfileForm(instance=profile)

    return render(
        request,
        "core/edit_business_profile.html",
        {"form": form}
    )


# --------------------------------------------------
# REPORT AN ISSUE
# --------------------------------------------------

def report_issue(request):
    if not request.user.is_authenticated:
        return redirect("login")

    if request.method == "POST":
        form = ReportIssueForm(request.POST)

        if form.is_valid():

            hall = form.cleaned_data["hall"]

            ReportedIssue.objects.create(
                reporter_name=request.user.username,
                reporter_email=request.user.email,
                subject=form.cleaned_data["subject"],
                description=form.cleaned_data["description"],
                hall_id=hall.pk if hall else None,
                status="Open",
                created_at=timezone.now()
            )

            messages.success(
                request,
                "Your issue has been submitted successfully."
            )

            return redirect("report_issue")

    else:
        form = ReportIssueForm()

    return render(
        request,
        "core/report_issue.html",
        {"form": form}
    )


# --------------------------------------------------
# ADMIN DASHBOARD
# --------------------------------------------------

def admin_dashboard(request):
    access = admin_access(request)

    if access:
        return access

    pending_halls = Hall.objects.filter(
        approval_status="Pending"
    ).order_by("-created_at")

    issues = ReportedIssue.objects.all().order_by(
        "-created_at"
    )

    context = {
        "pending_halls": pending_halls,
        "issues": issues,
        "total_halls": Hall.objects.count(),
        "pending_count": Hall.objects.filter(
            approval_status="Pending"
        ).count(),
        "approved_count": Hall.objects.filter(
            approval_status="Approved"
        ).count(),
        "rejected_count": Hall.objects.filter(
            approval_status="Rejected"
        ).count(),
        "total_issues": issues.count(),
        "open_issues": ReportedIssue.objects.filter(
            status="Open"
        ).count(),
    }

    return render(
        request,
        "core/admin_dashboard.html",
        context
    )


@require_POST
def approve_hall(request, hall_id):
    access = admin_access(request)

    if access:
        return access

    hall = get_object_or_404(
        Hall,
        pk=hall_id,
        approval_status="Pending"
    )

    hall.approval_status = "Approved"
    hall.save()

    messages.success(
        request,
        f"{hall.name} has been approved."
    )

    return redirect("admin_dashboard")


@require_POST
def reject_hall(request, hall_id):
    access = admin_access(request)

    if access:
        return access

    hall = get_object_or_404(
        Hall,
        pk=hall_id,
        approval_status="Pending"
    )

    hall.approval_status = "Rejected"
    hall.save()

    messages.warning(
        request,
        f"{hall.name} has been rejected."
    )

    return redirect("admin_dashboard")


@require_POST
def update_reported_issue(request, issue_id):
    access = admin_access(request)

    if access:
        return access

    issue = get_object_or_404(
        ReportedIssue,
        pk=issue_id
    )

    new_status = request.POST.get("status")

    allowed_statuses = [
        "Open",
        "In Progress",
        "Resolved",
        "Closed"
    ]

    if new_status in allowed_statuses:

        issue.status = new_status
        issue.save()

        messages.success(
            request,
            "Issue status updated."
        )

    else:
        messages.error(
            request,
            "Invalid issue status."
        )

    return redirect("admin_dashboard")


# --------------------------------------------------
# CUSTOMER ACCOUNT
# --------------------------------------------------

def customer_account(request):
    if not request.user.is_authenticated:
        return redirect("login")

    # Superusers should use the admin dashboard.
    if request.user.is_superuser:
        return redirect("admin_dashboard")

    profile = UserProfile.objects.filter(
        user_id=request.user.pk
    ).first()

    if profile is None:
        messages.error(
            request,
            "Your account profile could not be found. "
            "Please contact the administrator."
        )
        return redirect("home")

    # Hall owners should use their owner dashboard.
    if profile.role == "hall_owner":
        return redirect("owner_dashboard")

    bookings = Booking.objects.filter(
        customer_name=request.user.username
    ).order_by("-event_date")

    payments = Payment.objects.filter(
        payer_name=request.user.username
    ).order_by("-payment_date")

    context = {
        "profile": profile,
        "bookings": bookings,
        "payments": payments,
        "total_bookings": bookings.count(),
        "upcoming_bookings": bookings.filter(
            status__in=["Pending", "Confirmed"],
            event_date__gte=timezone.now()
        ).count(),
        "cancelled_bookings": bookings.filter(
            status="Cancelled"
        ).count(),
    }

    return render(
        request,
        "core/customer_account.html",
        context
    )
