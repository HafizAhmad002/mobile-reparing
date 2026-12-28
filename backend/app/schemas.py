"""Everything the website may send. JSON is camelCase, like the website's own data."""

import datetime as dt
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, model_validator
from pydantic.alias_generators import to_camel

from app.rules import PHONE_ERROR, normalise_phone


class Schema(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, str_strip_whitespace=True
    )

    def to_doc(self, **options) -> dict:
        """As saved in MongoDB and sent as JSON."""
        return self.model_dump(mode="json", by_alias=True, **options)


def _phone(value: str) -> str:
    normalised = normalise_phone(value)
    if not normalised:
        raise ValueError(PHONE_ERROR)
    return normalised


Phone = Annotated[str, Field(max_length=30), AfterValidator(_phone)]
Email = Annotated[EmailStr, AfterValidator(str.lower)]
Name = Annotated[str, Field(min_length=1, max_length=100)]
Money = Annotated[float, Field(ge=0, le=100_000), AfterValidator(lambda v: round(v, 2))]
# A new picture as "data:image/...;base64,..." or the current link. files.py checks it.
Photo = Annotated[str, Field(max_length=400_000)]
Password = Annotated[str, Field(min_length=8, max_length=128)]
HHMM = Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
# The end of a working day may be midnight at the end of the day ("24:00" = open until midnight)
DayEnd = Annotated[str, Field(pattern=r"^(([01]\d|2[0-3]):[0-5]\d|24:00)$")]
CustomerId = Annotated[str, Field(min_length=3, max_length=260)]


class Point(Schema):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class Device(Schema):
    kind: Literal["phone", "tablet"] = "phone"
    brand: str = Field(min_length=1, max_length=60)
    model: str = Field(min_length=1, max_length=80)


# ---------------------------------------------------------------- accounts


class Login(Schema):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class SignUp(Schema):
    """A customer account. Admins are never made here."""

    name: Name
    email: Email
    password: Password
    phone: Phone | Literal[""] = ""


class ChangePassword(Schema):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ChangeEmail(Schema):
    current_password: str = Field(min_length=1, max_length=128)
    new_email: Email


class ForgotPassword(Schema):
    email: Email


class ResetPassword(Schema):
    token: str = Field(min_length=20, max_length=200)
    new_password: str = Field(min_length=8, max_length=128)


# ---------------------------------------------------------------- ordering


class Customer(Schema):
    name: Name
    phone: Phone
    email: Email | Literal[""] = ""
    address: str = Field(min_length=1, max_length=300)
    postcode: str = Field(default="", max_length=10)  # optional


class SlotChoice(Schema):
    date: dt.date
    start: HHMM


class RepairBooking(Schema):
    """Prices, travel time and status are decided by the server, never by the browser."""

    customer: Customer
    device: Device
    issues: list[Annotated[str, Field(max_length=40)]] = Field(default_factory=list, max_length=15)
    issue_note: str = Field(default="", max_length=2000)
    notes: str = Field(default="", max_length=1000)
    location: Point | None = None
    location_source: Literal["gps", "address", "pin", "postcode"] | None = None
    slot: SlotChoice

    @model_validator(mode="after")
    def tidy_issues(self):
        self.issues = list(dict.fromkeys(self.issues)) or ["Other"]
        return self


class CartLine(Schema):
    id: str = Field(max_length=40)
    qty: int = Field(ge=1, le=20)


class AccessoryOrder(Schema):
    customer: Customer
    device: Device
    items: list[CartLine] = Field(min_length=1, max_length=20)


class Lookup(Schema):
    ref: str = Field(min_length=5, max_length=12)
    phone: str = Field(default="", max_length=30)  # no longer needed; accepted and ignored


# ---------------------------------------------------------------- order actions


class Completion(Schema):
    price: Money
    parts: str = Field(default="", max_length=300)
    parts_cost: Money | None = None
    payment: Literal["cash", "card", "bank", "unpaid"]
    warranty_months: int = Field(ge=0, le=36)
    notes: str = Field(default="", max_length=1000)
    thank_you: str = Field(default="", max_length=1000)  # shown and emailed to the customer
    discount: Money = 0  # taken off the price: `price` is what the customer pays after it


class StatusChange(Schema):
    status: Literal["confirmed", "on-the-way", "repairing", "completed", "cancelled"]
    reason: str = Field(default="", max_length=200)
    completion: Completion | None = None


class OrderPatch(Schema):
    price: Money | None = None
    paid: bool | None = None
    pay_method: Literal["cash", "card", "bank"] | None = None
    admin_note: str | None = Field(default=None, max_length=4000)
    review_requested: bool | None = None
    review_hidden: bool | None = None  # take a review off the website


class CustomerReview(Schema):
    rating: int = Field(ge=1, le=5)
    text: str = Field(default="", max_length=1000)


class Reason(Schema):
    reason: str = Field(min_length=1, max_length=200)


class Quote(Schema):
    amount: Money
    note: str = Field(default="", max_length=500)


class QuoteAnswer(Schema):
    approve: bool


class WarrantyClaim(Schema):
    text: str = Field(min_length=3, max_length=2000)


class ChatMessage(Schema):
    text: str = Field(default="", max_length=2000)
    photo: Photo | None = None

    @model_validator(mode="after")
    def not_empty(self):
        if not self.text and not self.photo:
            raise ValueError("Write a message or add a photo.")
        return self


class TechLocation(Point):
    accuracy: float | None = None
    heading: float | None = None
    speed: float | None = None


# ---------------------------------------------------------------- website forms


class Estimate(Schema):
    device: Device
    issues: list[str] = Field(min_length=1, max_length=15)


class AreaCheck(Schema):
    text: str = Field(default="", max_length=100)
    location: Point | None = None


class Contact(Schema):
    name: Name
    contact: str = Field(min_length=3, max_length=254)  # email or phone
    phone: Phone | Literal[""] = ""
    topic: str = Field(min_length=1, max_length=120)
    phone_model: str = Field(default="", max_length=80)
    message: str = Field(min_length=1, max_length=4000)
    website: str = Field(default="", max_length=200)  # spam trap: real people leave it empty


class NoteText(Schema):
    text: str = Field(min_length=1, max_length=4000)


# ---------------------------------------------------------------- admin settings


class BaseLocation(Point):
    label: str = Field(default="", max_length=100)


class TimeOff(Schema):
    id: str = Field(max_length=40)
    start: dt.date
    end: dt.date
    reason: str = Field(default="", max_length=100)

    @model_validator(mode="after")
    def in_order(self):
        if self.end < self.start:
            raise ValueError("The end date is before the start date.")
        return self


class Schedule(Schema):
    day_start: HHMM
    day_end: DayEnd
    service_min: int = Field(ge=15, le=480)
    step_min: int = Field(ge=5, le=240)
    lead_min: int = Field(ge=0, le=1440)
    work_days: list[Annotated[int, Field(ge=0, le=6)]] = Field(max_length=7)
    time_off: list[TimeOff] = Field(default_factory=list, max_length=200)
    base: BaseLocation = Field(alias="BASE")

    @model_validator(mode="after")
    def sensible(self):
        if self.day_end <= self.day_start:
            raise ValueError("The working day must end after it starts.")
        return self


class District(Schema):
    code: str = Field(min_length=2, max_length=4)
    fee: Money = 0


class ServiceArea(Point):
    radius_km: float = Field(gt=0, le=200)
    districts: list[District] = Field(default_factory=list, max_length=100)


class Business(Schema):
    tech_name: str = Field(max_length=60)
    tech_photo: Photo = ""
    warranty_months: int = Field(ge=0, le=36)
    review_link: str = Field(default="", max_length=300, pattern=r"^(https?://\S+)?$")
    # Shown to customers (contact page, footer, receipts)
    phone: Phone | Literal[""] = ""
    whatsapp: Phone | Literal[""] = ""
    email: Email | Literal[""] = ""
    hours: str = Field(default="", max_length=100)
    instagram: str = Field(default="", max_length=300, pattern=r"^(https?://\S+)?$")
    facebook: str = Field(default="", max_length=300, pattern=r"^(https?://\S+)?$")


class PriceChange(Schema):
    free: bool | None = None
    min: Money | None = None
    max: Money | None = None
    fixed: Money | None = None
    from_: Money | None = Field(default=None, alias="from")
    hidden: bool | None = None


class PriceDoc(Schema):
    """One price: free, fixed, a range (min-max, `plus` for "£280+"), "from", or none = quoted."""

    free: bool | None = None
    min: Money | None = None
    max: Money | None = None
    fixed: Money | None = None
    from_: Money | None = Field(default=None, alias="from")
    plus: bool | None = None

    @model_validator(mode="after")
    def sensible(self):
        if self.min is not None and self.max is not None and self.max < self.min:
            raise ValueError("The highest price is lower than the lowest price.")
        return self


# "phone|apple|iphone 13|screen": the price of one repair on one model (written in lower case)
ModelKey = Annotated[
    str, Field(pattern=r"^(phone|tablet)\|[^|]{1,60}\|[^|]{1,80}\|[A-Za-z0-9-]{1,40}$")
]


class ServiceModel(Schema):
    kind: Literal["phone", "tablet"]
    brand: str = Field(min_length=1, max_length=60)
    model: str = Field(min_length=1, max_length=80)
    fee: Money | None = None  # this model's own price for the service


class ServiceDiscount(Schema):
    type: Literal["percent", "amount"]
    value: float = Field(gt=0, le=100_000)
    label: str = Field(default="", max_length=40)  # e.g. "Summer offer"
    until: dt.date | None = None  # the last day the discount runs

    @model_validator(mode="after")
    def percent_is_small(self):
        if self.type == "percent" and self.value > 100:
            raise ValueError("A discount can't be more than 100%.")
        return self


class ServiceExtra(Schema):
    label: str = Field(default="", max_length=40)  # e.g. "Urgent fee"
    amount: Money


class CustomService(Schema):
    """A service the owner adds in Admin -> Settings -> Prices."""

    id: str = Field(pattern=r"^svc-[a-z0-9]{4,24}$")
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=300)
    active: bool = True
    price: PriceDoc = Field(default_factory=PriceDoc)
    discount: ServiceDiscount | None = None
    extra: ServiceExtra | None = None
    only_models: bool = False  # offered only for the models listed below
    models: list[ServiceModel] = Field(default_factory=list, max_length=400)

    @model_validator(mode="after")
    def models_needed(self):
        if self.only_models and not self.models:
            raise ValueError("Choose at least one model, or offer the service for every device.")
        return self


class SettingsChange(Schema):
    """Send only the parts you want to change."""

    schedule: Schedule | None = None
    area: ServiceArea | None = None
    business: Business | None = None
    prices: dict[str, PriceChange] | None = None
    model_prices: dict[ModelKey, PriceDoc] | None = Field(default=None, max_length=6000)
    services: list[CustomService] | None = Field(default=None, max_length=100)

    @model_validator(mode="after")
    def unique_services(self):
        ids = [s.id for s in self.services or []]
        if len(ids) != len(set(ids)):
            raise ValueError("Two services have the same id.")
        return self


AccessoryGroup = Literal[
    "cases", "chargers", "cables", "earphones", "powerbanks", "protectors", "other"
]


class AccessoryPatch(Schema):
    """Any field can be sent alone. `photo`: a new picture, or "" to go back to the usual one."""

    name: str | None = Field(default=None, min_length=1, max_length=80)
    text: str | None = Field(default=None, max_length=200)
    group: AccessoryGroup | None = None
    photo: Photo | None = None
    price: Money | None = None
    stock: int | None = Field(default=None, ge=0, le=100_000)
    low: int | None = Field(default=None, ge=0, le=1000)


class NewAccessory(AccessoryPatch):
    name: str = Field(min_length=1, max_length=80)
    group: AccessoryGroup = "other"
    text: str = Field(default="", max_length=200)
    low: int = Field(default=2, ge=0, le=1000)


BlogSlug = Annotated[str, Field(max_length=80, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]


class BlogPostPatch(Schema):
    """Any field can be sent alone. `slug: ""` on a new post means "make it from the title"."""

    title: str | None = Field(default=None, min_length=1, max_length=120)
    slug: BlogSlug | Literal[""] | None = None
    meta_title: str | None = Field(default=None, max_length=70)
    meta_description: str | None = Field(default=None, max_length=160)
    excerpt: str | None = Field(default=None, max_length=300)
    body: str | None = Field(default=None, max_length=60_000)  # Markdown
    category: str | None = Field(default=None, max_length=40)
    image: str | None = Field(default=None, max_length=300)  # link from the picture upload
    image_alt: str | None = Field(default=None, max_length=200)
    related_service: BlogSlug | Literal[""] | None = None
    status: Literal["draft", "published"] | None = None
    published_at: dt.datetime | None = None
    author: str | None = Field(default=None, max_length=100)


class NewBlogPost(BlogPostPatch):
    title: str = Field(min_length=1, max_length=120)
    status: Literal["draft", "published"] = "draft"


class BlogPreview(Schema):
    body: str = Field(default="", max_length=60_000)


class Template(Schema):
    id: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=120)
    type: Literal["service", "marketing"]
    text: str = Field(min_length=1, max_length=1000)


class Preferences(Schema):
    desktop: bool = False
    sound: bool = False
    email_orders: bool = True  # on unless the admin switches it off


# ---------------------------------------------------------------- admin customers
# Customer ids contain emails and phone numbers, so they travel in the body, not the URL.


class CustomerKey(Schema):
    id: CustomerId


class CustomerMeta(CustomerKey):
    tags: list[Literal["VIP", "Follow up", "Business", "Repeat", "Difficult"]] | None = None
    follow_up_date: dt.date | None = None
    seen: bool | None = None


class CustomerNote(CustomerKey):
    text: str = Field(min_length=1, max_length=4000)


class FollowUp(CustomerKey):
    channel: str = Field(default="", max_length=30)
    outcome: str = Field(default="", max_length=100)
    note: str = Field(default="", max_length=2000)
