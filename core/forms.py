from django import forms
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.forms import AuthenticationForm
from django.contrib.auth.models import User
from .models import Hall, UserProfile, EventPackage, AdditionalService



class RegistrationForm(UserCreationForm):
    email = forms.EmailField(required=True)

    account_type = forms.ChoiceField(
        choices=[ ("customer", "Customer"), ("hall_owner", "Hall Owner"),],
        label="Account Type" )

    class Meta:
        model = User
        fields = ["username", "email", "password1", "password2"]

class LoginForm(AuthenticationForm):
    pass

class HallSearchForm(forms.Form):
    search = forms.CharField(required=False,label="Search by hall name")
    area = forms.CharField(required=False, label="Area")
    event_type = forms.CharField(required=False, label="Event type" )
    max_price = forms.DecimalField(required=False, min_value=0,label="Maximum price BHD")
    min_capacity = forms.IntegerField(required=False,min_value=1,label="Minimum guest capacity")


class BookingForm(forms.Form):
    event_type = forms.ChoiceField(choices=[], label="Event Type")
    event_date = forms.DateField( widget=forms.DateInput(attrs={"type": "date"}), label="Event Date")
    num_days = forms.IntegerField(min_value=1, max_value=5, initial=1, label="Number of Days")
    event_package = forms.ModelChoiceField(queryset=EventPackage.objects.filter(is_available=True),required=False,label="Event Package",empty_label="No package")
    additional_services = forms.ModelMultipleChoiceField( queryset=AdditionalService.objects.filter(is_available=True),required=False,
        label="Additional Services", widget=forms.CheckboxSelectMultiple)

    def __init__(self, *args, **kwargs):
        event_types = kwargs.pop("event_types", [])
        super().__init__(*args, **kwargs)

        self.fields["event_type"].choices = [(event, event) for event in event_types]


class ReviewForm(forms.Form):
    rating = forms.ChoiceField(
        choices=[ (5, "5 - Excellent"), (4, "4 - Very Good"),(3, "3 - Good"),(2, "2 - Fair"),(1, "1 - Poor"),],
        label="Rating"
    )
    comment = forms.CharField(widget=forms.Textarea,max_length=500,label="Your Review")


class PaymentForm(forms.Form):
    payment_method = forms.ChoiceField(choices=[("BenefitPay", "BenefitPay"),("Credit Card", "Credit Card"), ],label="Payment Method" )

class HallForm(forms.ModelForm):
    class Meta:
        model = Hall
        fields = ["name", "area", "price",  "max_capacity",  "event_types",  "facilities",  "location", ]



class OwnerBlockedDateForm(forms.Form):
    hall = forms.ModelChoiceField(queryset=Hall.objects.none(), label="Select Hall" )
    blocked_date = forms.DateField( widget=forms.DateInput(attrs={"type": "date"}),label="Blocked Date")
    reason = forms.CharField( max_length=200,label="Reason" )

    def __init__(self, *args, **kwargs):
        halls = kwargs.pop("halls", Hall.objects.none())
        super().__init__(*args, **kwargs)
        self.fields["hall"].queryset = halls

class BusinessProfileForm(forms.ModelForm):
    class Meta:
        model = UserProfile
        fields = ["business_name", "phone", "primary_area"]
        labels = {"business_name": "Business Name","phone": "Contact Phone", "primary_area": "Primary Area", }

class HallImageForm(forms.Form):
    image = forms.ImageField(label="Choose an image")
    alt_text = forms.CharField(max_length=250,label="Image description")
    is_primary = forms.BooleanField( required=False,label="Set as primary image")

    def clean_image(self):
        image = self.cleaned_data["image"]
        if image.size > 5 * 1024 * 1024:
            raise forms.ValidationError("The image must be smaller than 5 MB.")

        return image


class ReportIssueForm(forms.Form):
    subject = forms.CharField(max_length=200, label="Subject")
    hall = forms.ModelChoiceField(queryset=Hall.objects.filter(approval_status="Approved"),required=False,label="Related Hall")
    description = forms.CharField( widget=forms.Textarea(attrs={"rows": 5}),label="Describe the Issue")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for field in self.fields.values():
            field.widget.attrs["class"] = "form-control"