"""Starting values, copied from the website (frontend/src/data).

The owner changes them in Admin -> Settings; only the changes are saved in MongoDB.
"""

import json
from pathlib import Path

SCHEDULE = {
    "dayStart": "08:00",
    "dayEnd": "17:00",
    "serviceMin": 60,
    "stepMin": 30,
    "leadMin": 45,
    "workDays": [0, 1, 2, 3, 4, 5, 6],  # 0 = Sunday ... 6 = Saturday
    "timeOff": [],
    "BASE": {"lat": 53.4808, "lon": -2.2426, "label": "Manchester city centre"},
}

TRAVEL = {"roadFactor": 1.35, "speedKmh": 25, "parkMin": 10}

SERVICE_AREA = {"lat": 53.4808, "lon": -2.2426, "radiusKm": 15, "districts": []}

BUSINESS = {
    "techName": "Ali Azzad",
    "techPhoto": "",
    "warrantyMonths": 3,
    "reviewLink": "",
    "phone": "",
    "whatsapp": "",
    "email": "",
    "hours": "",
    "instagram": "",
    "facebook": "",
}

AREAS = (
    # City centre
    "City Centre|Northern Quarter|Ancoats|Deansgate|Castlefield|Piccadilly|Ardwick|Chinatown|"
    # South
    "Didsbury|West Didsbury|Withington|Fallowfield|Chorlton|Whalley Range|Rusholme|Moss Side|"
    "Hulme|Levenshulme|Longsight|Burnage|Heaton Moor|Northenden|Wythenshawe|Baguley|"
    "Heald Green|Cheadle|"
    # North
    "Cheetham Hill|Crumpsall|Blackley|Harpurhey|Moston|Collyhurst|Newton Heath|Miles Platting|"
    "Prestwich|Whitefield|"
    # East
    "Gorton|Openshaw|Clayton|Beswick|Droylsden|Failsworth|Denton|Ashton-under-Lyne|Stockport|"
    # West
    "Salford|Salford Quays|MediaCityUK|Eccles|Old Trafford|Stretford|Urmston|Sale|Altrincham"
).split("|")

PRICE_FIELDS = ("free", "min", "max", "fixed", "from", "hidden")


def _row(row_id: str, label: str, **fields) -> dict:
    return {"id": row_id, "label": label, **fields}


# The client's price spreadsheets, written by tools/import_prices.py (the website has the same file)
PRICE_LIST = json.loads(Path(__file__).with_name("price_list.json").read_text(encoding="utf-8"))
_PHONES = PRICE_LIST["phone"]

# Phone price groups: the spreadsheet's brands, plus the rows for repairs it doesn't list
IPHONE_ROWS = [
    *_PHONES["iphone"],
    _row("ip-camera", "Camera lens / rear camera", min=30, max=60, issue="camera"),
    _row("ip-water", "Water damage diagnosis", free=True, issue="water-damage"),
    _row("ip-labour", "Labour only (no parts needed)", fixed=15),
]

# Back glass and diagnosis for every Android; the rest only for brands with no list of their own
ANDROID_ROWS = [
    _row("an-screen-budget", "Screen — budget Android phones", min=25, max=45, issue="screen",
         brands=["Infinix", "Tecno", "Itel", "Realme", "Nokia"]),
    _row("an-battery", "Battery replacement", min=22, max=35, issue="battery"),
    _row("an-port", "Charging port", min=25, max=40, issue="charging-port"),
    _row("an-back", "Back cover / camera glass", min=20, max=45, issue="back-glass"),
    _row("an-diag", "Diagnosis & software update", free=True, issue="software-data"),
]

TABLET_ROWS = PRICE_LIST["tablet"]

PHONE_GROUPS = {
    "iphone": IPHONE_ROWS,
    **{name: _PHONES[name] for name in
       ("samsung", "pixel", "oneplus", "oppo", "motorola", "xiaomi", "honor")},
    "android": ANDROID_ROWS,
}

EXTRA_ROWS = [
    _row("ex-health", "Full phone health check", free=True),
    _row("ex-backup", "Data backup / transfer", fixed=10),
    _row("ex-unlock", "Phone unlocking", min=15, max=30),
    _row("ex-protector", "Screen protector installation", min=5, max=10),
    {"id": "ex-minor", "label": "Minor repair / quick fix", "from": 15},
    _row("ex-collect", "Collection & delivery (local)", free=True),
]

SERVICE_NAMES = {
    "screen": "Screen repair",
    "battery": "Battery replacement",
    "charging-port": "Charging port",
    "camera": "Camera repair",
    "back-glass": "Back glass",
    "water-damage": "Water damage",
    "speaker-mic": "Speaker and microphone",
    "software-data": "Software and data",
    # "Extra services" on the booking page without a fixed price (frontend/src/data/moreRepairs.js)
    "power-button": "Power or volume button",
    "face-id": "Face ID or fingerprint",
    "no-power": "Phone won’t turn on",
    "wifi": "Wi-Fi or Bluetooth",
    "signal": "Signal or antenna",
    "sim-reader": "SIM reader",
    "vibration": "Vibration",
}


def issue_name(issue: str, custom_names: dict | None = None) -> str:
    if issue in SERVICE_NAMES:
        return SERVICE_NAMES[issue]
    if custom_names and issue in custom_names:
        return custom_names[issue]
    extra = next((r for r in EXTRA_ROWS if r["id"] == issue), None)
    if extra:
        return extra["label"]
    return {"unsure": "Not sure (free check)", "Other": "Other problem"}.get(issue, issue)


ACCESSORIES = [
    ("glass", "protection", "Tempered glass screen protector"),
    ("case-clear", "protection", "Clear phone case"),
    ("case-rugged", "protection", "Shock-proof phone case"),
    ("case-wallet", "protection", "Flip wallet case"),
    ("cable-usbc", "charging", "USB-C charging cable"),
    ("cable-lightning", "charging", "Lightning charging cable"),
    ("charger-wall", "charging", "Wall charger plug (UK)"),
    ("charger-car", "charging", "Car charger"),
    ("powerbank", "charging", "Power bank"),
    ("earphones", "audio", "Wired earphones"),
    ("holder", "extras", "Phone stand / holder"),
    ("cleaning", "extras", "Screen cleaning kit"),
]


def _template(template_id: str, name: str, kind: str, text: str) -> dict:
    return {"id": template_id, "name": name, "type": kind, "text": text}


# type "marketing" may only be sent to customers who agreed to marketing.
TEMPLATES = [
    _template(
        "welcome", "Welcome - not booked yet", "marketing",
        "Hi {first_name}, thanks for joining FixZeno! If your phone needs a repair, we come to "
        "you anywhere in Manchester. Book in a minute: {booking_link}",
    ),
    _template(
        "confirmed", "Booking confirmed", "service",
        "Hi {first_name}, your repair {order_ref} for your {device} is confirmed. "
        "See you soon! FixZeno",
    ),
    _template(
        "checkin", "Check-in 7 days after repair", "service",
        "Hi {first_name}, just checking your {device} is working well since the repair. "
        "Any problems, reply here. FixZeno",
    ),
    _template(
        "review", "Review request", "service",
        "Hi {first_name}, thanks for choosing FixZeno for your {device}. Could you leave us a "
        "quick review? It really helps: {review_link}",
    ),
    _template(
        "battery", "Battery health reminder after 6 months", "marketing",
        "Hi {first_name}, it has been 6 months since your repair. If your {device} battery drains "
        "fast, we can replace it at your door: {booking_link}",
    ),
]
