
from datetime import date

from django.test import SimpleTestCase

from .forms import (
    BookingForm,
    HallSearchForm,
    ReviewForm,
    PaymentForm,
    CustomerProfileForm,
)


# ==========================================================
# LAMA - AUTOMATED FORM TESTS
# IT7405 Web Development with Non-Relational Databases
# ==========================================================


class HallSearchFormTests(SimpleTestCase):
    """Tests for the hall search and filtering form."""

    def test_empty_search_is_valid(self):
        form = HallSearchForm(data={})
        self.assertTrue(form.is_valid())

    def test_valid_search_filters(self):
        form = HallSearchForm(data={
            "search": "Royal Hall",
            "area": "Manama",
            "event_type": "Wedding",
            "max_price": "500",
            "min_capacity": "100",
        })

        self.assertTrue(form.is_valid())

    def test_negative_max_price_is_rejected(self):
        form = HallSearchForm(data={
            "max_price": "-100",
        })

        self.assertFalse(form.is_valid())
        self.assertIn("max_price", form.errors)

    def test_zero_minimum_capacity_is_rejected(self):
        form = HallSearchForm(data={
            "min_capacity": "0",
        })

        self.assertFalse(form.is_valid())
        self.assertIn("min_capacity", form.errors)

    def test_invalid_price_value_is_rejected(self):
        form = HallSearchForm(data={
            "max_price": "invalid",
        })

        self.assertFalse(form.is_valid())


class BookingFormTests(SimpleTestCase):
    """Tests for booking dates and event type validation."""

    def get_booking_data(self, start_date, end_date):
        return {
            "event_type": "Wedding",
            "start_date": start_date,
            "end_date": end_date,
            "event_package": "",
            "additional_services": [],
        }

    def test_valid_one_day_booking(self):
        form = BookingForm(
            data=self.get_booking_data(
                "2027-01-10",
                "2027-01-10",
            ),
            event_types=["Wedding", "Birthday"],
        )

        self.assertTrue(form.is_valid(), form.errors)

    def test_valid_five_day_booking(self):
        form = BookingForm(
            data=self.get_booking_data(
                "2027-01-10",
                "2027-01-14",
            ),
            event_types=["Wedding", "Birthday"],
        )

        self.assertTrue(form.is_valid(), form.errors)

    def test_six_day_booking_is_rejected(self):
        form = BookingForm(
            data=self.get_booking_data(
                "2027-01-10",
                "2027-01-15",
            ),
            event_types=["Wedding", "Birthday"],
        )

        self.assertFalse(form.is_valid())
        self.assertIn("end_date", form.errors)

    def test_end_date_before_start_date_is_rejected(self):
        form = BookingForm(
            data=self.get_booking_data(
                "2027-01-15",
                "2027-01-10",
            ),
            event_types=["Wedding", "Birthday"],
        )

        self.assertFalse(form.is_valid())
        self.assertIn("end_date", form.errors)

    def test_invalid_event_type_is_rejected(self):
        form = BookingForm(
            data=self.get_booking_data(
                "2027-01-10",
                "2027-01-11",
            ),
            event_types=["Wedding", "Birthday"],
        )

        form.data = {
            **form.data,
            "event_type": "Invalid Event",
        }

        self.assertFalse(form.is_valid())
        self.assertIn("event_type", form.errors)

    def test_missing_start_date_is_rejected(self):
        form = BookingForm(
            data={
                "event_type": "Wedding",
                "start_date": "",
                "end_date": "2027-01-11",
                "event_package": "",
                "additional_services": [],
            },
            event_types=["Wedding", "Birthday"],
        )

        self.assertFalse(form.is_valid())
        self.assertIn("start_date", form.errors)


class ReviewFormTests(SimpleTestCase):
    """Tests for customer hall reviews."""

    def test_valid_review_is_accepted(self):
        form = ReviewForm(data={
            "rating": "5",
            "comment": "Excellent hall and great service!",
        })

        self.assertTrue(form.is_valid(), form.errors)

    def test_lowest_valid_rating_is_accepted(self):
        form = ReviewForm(data={
            "rating": "1",
            "comment": "The service could be improved.",
        })

        self.assertTrue(form.is_valid())

    def test_invalid_rating_is_rejected(self):
        form = ReviewForm(data={
            "rating": "6",
            "comment": "Good experience.",
        })

        self.assertFalse(form.is_valid())
        self.assertIn("rating", form.errors)

    def test_review_exceeding_500_characters_is_rejected(self):
        form = ReviewForm(data={
            "rating": "5",
            "comment": "A" * 501,
        })

        self.assertFalse(form.is_valid())
        self.assertIn("comment", form.errors)

    def test_empty_review_comment_is_rejected(self):
        form = ReviewForm(data={
            "rating": "5",
            "comment": "",
        })

        self.assertFalse(form.is_valid())
        self.assertIn("comment", form.errors)


class PaymentFormTests(SimpleTestCase):
    """Tests for payment method selection."""

    def test_benefitpay_is_accepted(self):
        form = PaymentForm(data={
            "payment_method": "BenefitPay",
        })

        self.assertTrue(form.is_valid())

    def test_credit_card_is_accepted(self):
        form = PaymentForm(data={
            "payment_method": "Credit Card",
        })

        self.assertTrue(form.is_valid())

    def test_invalid_payment_method_is_rejected(self):
        form = PaymentForm(data={
            "payment_method": "Bitcoin",
        })

        self.assertFalse(form.is_valid())
        self.assertIn("payment_method", form.errors)

    def test_missing_payment_method_is_rejected(self):
        form = PaymentForm(data={})

        self.assertFalse(form.is_valid())
        self.assertIn("payment_method", form.errors)


class CustomerProfileFormTests(SimpleTestCase):
    """Tests for customer account information."""

    def test_valid_customer_profile_is_accepted(self):
        form = CustomerProfileForm(data={
            "email": "customer@example.com",
            "phone": "12345678",
        })

        self.assertTrue(form.is_valid(), form.errors)

    def test_invalid_email_is_rejected(self):
        form = CustomerProfileForm(data={
            "email": "invalid-email",
            "phone": "12345678",
        })

        self.assertFalse(form.is_valid())
        self.assertIn("email", form.errors)

    def test_phone_number_is_optional(self):
        form = CustomerProfileForm(data={
            "email": "customer@example.com",
            "phone": "",
        })

        self.assertTrue(form.is_valid(), form.errors)

    def test_phone_number_over_30_characters_is_rejected(self):
        form = CustomerProfileForm(data={
            "email": "customer@example.com",
            "phone": "1" * 31,
        })

        self.assertFalse(form.is_valid())
        self.assertIn("phone", form.errors)


# ==========================================================
# END OF LAMA AUTOMATED FORM TESTS
# ==========================================================
