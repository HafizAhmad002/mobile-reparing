"""Starting values, copied from the website (frontend/src/data).

The owner changes them in Admin -> Settings; only the changes are saved in MongoDB.
"""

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
    "techName": "[Your first name]",
    "techPhoto": "",
    "warrantyMonths": 3,
    "reviewLink": "",
    "phone": "",
    "whatsapp": "",
    "email": "",
    "hours": "",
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


def _screen(row_id: str, label: str, low: int, high: int, models: str) -> dict:
    return _row(row_id, label, min=low, max=high, issue="screen", models=models.split("|"))


IPHONE_ROWS = [
    _screen("ip-screen-8", "Screen replacement — iPhone 8 / 8 Plus / X", 35, 45,
            "iPhone 8|iPhone 8 Plus|iPhone X"),
    _screen("ip-screen-xr", "Screen replacement — iPhone XR / XS / XS Max", 45, 55,
            "iPhone XR|iPhone XS|iPhone XS Max"),
    _screen("ip-screen-11", "Screen replacement — iPhone 11 / 11 Pro / 11 Pro Max", 50, 65,
            "iPhone 11|iPhone 11 Pro|iPhone 11 Pro Max"),
    _screen("ip-screen-12",
            "Screen replacement — iPhone 12 / 12 Mini / 12 Pro / 12 Pro Max", 60, 80,
            "iPhone 12|iPhone 12 mini|iPhone 12 Pro|iPhone 12 Pro Max"),
    _screen("ip-screen-13",
            "Screen replacement — iPhone 13 / 13 Mini / 13 Pro / 13 Pro Max", 75, 95,
            "iPhone 13|iPhone 13 mini|iPhone 13 Pro|iPhone 13 Pro Max"),
    _screen("ip-screen-14",
            "Screen replacement — iPhone 14 / 14 Plus / 14 Pro / 14 Pro Max", 90, 130,
            "iPhone 14|iPhone 14 Plus|iPhone 14 Pro|iPhone 14 Pro Max"),
    _screen("ip-screen-15", "Screen replacement — iPhone 15 series", 110, 160,
            "iPhone 15|iPhone 15 Plus|iPhone 15 Pro|iPhone 15 Pro Max"),
    _row("ip-battery", "Battery replacement — all models", min=25, max=40, issue="battery"),
    _row("ip-back", "Back glass replacement", min=40, max=85, issue="back-glass"),
    _row("ip-port", "Charging port / audio jack", min=25, max=45, issue="charging-port"),
    _row("ip-camera", "Camera lens / rear camera", min=30, max=60, issue="camera"),
    _row("ip-water", "Water damage diagnosis", free=True, issue="water-damage"),
    _row("ip-labour", "Labour only (no parts needed)", fixed=15),
]

ANDROID_ROWS = [
    _row("an-screen-a", "Screen — Samsung A series (A1x–A5x)", min=35, max=60, issue="screen",
         pattern=r"^Galaxy A\d"),
    _row("an-screen-s", "Screen — Samsung S20 / S21 / S22 / S23 series", min=60, max=140,
         issue="screen", pattern=r"^Galaxy S2[0-3]"),
    _row("an-screen-note", "Screen — Samsung Note series", min=65, max=110, issue="screen",
         pattern=r"^Galaxy Note"),
    _row("an-screen-budget", "Screen — budget Android phones", min=25, max=45, issue="screen",
         brands=["Infinix", "Tecno", "Itel", "Redmi", "Realme", "Nokia"]),
    _row("an-battery", "Battery replacement", min=22, max=35, issue="battery"),
    _row("an-port", "Charging port", min=25, max=40, issue="charging-port"),
    _row("an-back", "Back cover / camera glass", min=20, max=45, issue="back-glass"),
    _row("an-diag", "Diagnosis & software update", free=True, issue="software-data"),
]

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
}


def issue_name(issue: str) -> str:
    if issue in SERVICE_NAMES:
        return SERVICE_NAMES[issue]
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
        "Hi {first_name}, thanks for joining FixPoint! If your phone needs a repair, we come to "
        "you anywhere in Manchester. Book in a minute: {booking_link}",
    ),
    _template(
        "confirmed", "Booking confirmed", "service",
        "Hi {first_name}, your repair {order_ref} for your {device} is confirmed. "
        "See you soon! FixPoint",
    ),
    _template(
        "checkin", "Check-in 7 days after repair", "service",
        "Hi {first_name}, just checking your {device} is working well since the repair. "
        "Any problems, reply here. FixPoint",
    ),
    _template(
        "review", "Review request", "service",
        "Hi {first_name}, thanks for choosing FixPoint for your {device}. Could you leave us a "
        "quick review? It really helps: {review_link}",
    ),
    _template(
        "battery", "Battery health reminder after 6 months", "marketing",
        "Hi {first_name}, it has been 6 months since your repair. If your {device} battery drains "
        "fast, we can replace it at your door: {booking_link}",
    ),
]
