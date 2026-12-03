"""Turns the two price spreadsheets in `vieod/` into the website's price list.

    python tools/import_prices.py

Writes the same list to frontend/src/data/priceList.json and backend/app/price_list.json,
so the website and the server always agree. Run it again after changing a spreadsheet.
Only the Python standard library is needed.
"""

import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "vieod"
TARGETS = [ROOT / "frontend/src/data/priceList.json", ROOT / "backend/app/price_list.json"]

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
RID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"

# Spreadsheet heading -> (group on the website, brand names in frontend/src/data/catalog.js)
PHONE_GROUPS = {
    "APPLE / IPHONE": ("iphone", ["Apple"]),
    "SAMSUNG": ("samsung", ["Samsung"]),
    "GOOGLE PIXEL": ("pixel", ["Google Pixel"]),
    "ONEPLUS": ("oneplus", ["OnePlus"]),
    "OPPO": ("oppo", ["Oppo"]),
    "MOTOROLA": ("motorola", ["Motorola"]),
    "XIAOMI / REDMI / POCO": ("xiaomi", ["Xiaomi", "Redmi", "Poco"]),
    "HONOR / HUAWEI": ("honor", ["Honor", "Huawei"]),
}
PHONE_REPAIRS = {
    "Screen Replacement": ("screen", "Screen replacement"),
    "Battery Replacement": ("battery", "Battery replacement"),
    "Charging Port Repair": ("charging-port", "Charging port repair"),
    "Back Glass Replacement": ("back-glass", "Back glass replacement"),
}
# Tablet repair -> (id, repair on the booking page or None, name shown)
TABLET_REPAIRS = {
    "Screen Replacement": ("screen", "screen", "Screen replacement"),
    "Battery Replacement": ("battery", "battery", "Battery replacement"),
    "Charging Port Repair": ("port", "charging-port", "Charging port repair"),
    "Liquid Damage Diagnostics / Treatment": (
        "liquid",
        "water-damage",
        "Liquid damage check & treatment",
    ),
    "Camera Repair": ("camera", "camera", "Camera repair"),
    "Software Diagnosis / Repair": ("software", "software-data", "Software diagnosis & repair"),
    "Speaker / Audio Repair": ("speaker", "speaker-mic", "Speaker / audio repair"),
    "Microphone Repair": ("mic", "speaker-mic", "Microphone repair"),
    "Back Glass / Housing Repair": ("back", "back-glass", "Back glass / housing repair"),
    "Power / Volume Button Repair": ("buttons", None, "Power / volume button repair"),
    "Wi-Fi / Connectivity Repair": ("wifi", None, "Wi-Fi / connectivity repair"),
}
# Names written differently in the spreadsheet than in the website's model list
SAME_PHONE = {
    "iPhone 17 Air": "iPhone Air",
    "iPhone SE 3rd Gen": "iPhone SE (2022)",
    "iPhone SE 2nd Gen": "iPhone SE (2020)",
    "OnePlus Nord": "Nord",
    "Nord CE4": "Nord CE 4",
    "Y6 2019": "Y6",
    "iPhone 13 Mini": "iPhone 13 mini",
    "iPhone 12 Mini": "iPhone 12 mini",
}


def column(ref):
    number = 0
    for letter in re.match(r"[A-Z]+", ref).group():
        number = number * 26 + ord(letter) - 64
    return number - 1


def read_sheet(path, name):
    """The rows of one sheet as lists of strings."""
    with zipfile.ZipFile(path) as book:
        shared = []
        if "xl/sharedStrings.xml" in book.namelist():
            for item in ET.fromstring(book.read("xl/sharedStrings.xml")).findall("m:si", NS):
                shared.append("".join(t.text or "" for t in item.iter(f"{{{NS['m']}}}t")))
        links = {
            r.get("Id"): r.get("Target")
            for r in ET.fromstring(book.read("xl/_rels/workbook.xml.rels"))
        }
        for sheet in ET.fromstring(book.read("xl/workbook.xml")).find("m:sheets", NS):
            if sheet.get("name") != name:
                continue
            target = links[sheet.get(RID)].lstrip("/")
            root = ET.fromstring(book.read(target if target.startswith("xl/") else f"xl/{target}"))
            rows = []
            for row in root.iter(f"{{{NS['m']}}}row"):
                cells = {}
                for cell in row.findall("m:c", NS):
                    value = cell.find("m:v", NS)
                    if cell.get("t") == "s" and value is not None:
                        text = shared[int(value.text)]
                    elif cell.get("t") == "inlineStr":
                        text = "".join(t.text or "" for t in cell.iter(f"{{{NS['m']}}}t"))
                    else:
                        text = value.text if value is not None else ""
                    cells[column(cell.get("r"))] = (text or "").strip()
                rows.append([cells.get(i, "") for i in range(3)])
            return rows
    sys.exit(f"{path.name}: there is no sheet called {name!r}")


def priced_rows(path, sheet):
    """(brand heading, repair, models, price) for every priced line."""
    heading = None
    for first, models, price in read_sheet(path, sheet):
        if first == "Repairing Services" or not first:
            continue
        if not models and not price:
            heading = first
        elif models and price:
            yield heading, first, [m.strip() for m in models.split(" / ")], price
        else:
            sys.exit(f"{path.name}: incomplete line: {first} | {models} | {price}")


def phone_name(brand, name, listed):
    """The website's name for a model. `listed`: every name in the spreadsheet."""
    # "Galaxy S22 Ultra 5G" is the website's "Galaxy S22 Ultra", unless the spreadsheet
    # prices the 5G and the other one separately (e.g. Galaxy A52 and Galaxy A52 5G)
    if name.endswith(" 5G") and name[:-3] not in listed:
        name = name[:-3]
    name = SAME_PHONE.get(name, name)
    name = re.sub(r"^POCO\b", "Poco", name)
    if brand == "samsung":
        name = re.sub(r"\s+Plus\b", "+", name)
    if brand == "honor":
        name = re.sub(r"^Honor\s+", "", name)
    return name


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower().replace("+", " plus")).strip("-")


def number(text):
    value = round(float(text), 2)
    return int(value) if value == int(value) else value


def phones(path):
    groups = {key: [] for key, _ in PHONE_GROUPS.values()}
    lines = list(priced_rows(path, "Grouped Phone Prices"))
    listed = {m for _, _, models, _ in lines for m in models}
    for heading, repair, models, price in lines:
        if heading not in PHONE_GROUPS or repair not in PHONE_REPAIRS:
            sys.exit(f"{path.name}: unknown brand or repair: {heading} / {repair}")
        key, brands = PHONE_GROUPS[heading]
        issue, label = PHONE_REPAIRS[repair]
        names = [phone_name(key, m, listed) for m in models]
        groups[key].append(
            {
                "id": f"{key}-{issue}-{slug(names[0])}",
                "label": f"{label} — {' / '.join(names)}",
                "issue": issue,
                "fixed": number(price),
                "brands": brands,
                "models": names,
            }
        )
    return groups


def tablet_price(text):
    if text.lower() == "quote required":
        return {}
    found = re.fullmatch(r"£(\d+(?:\.\d+)?)\s*[–-]\s*£(\d+(?:\.\d+)?)(\+?)\s*\(estimate\)", text)
    if not found:
        sys.exit(f"Tablet price not understood: {text!r}")
    price = {"min": number(found[1]), "max": number(found[2])}
    return {**price, "plus": True} if found[3] else price


def tablets(path):
    """The tablet list has the same price for every brand: one row per repair."""
    prices = {}
    for heading, repair, _models, price in priced_rows(path, "Grouped Tablet Prices"):
        if repair not in TABLET_REPAIRS:
            sys.exit(f"{path.name}: unknown repair: {repair}")
        if prices.setdefault(repair, price) != price:
            sys.exit(
                f"{path.name}: {repair} now differs by brand ({heading}). The website needs a change for that."
            )
    rows = []
    for repair, (key, issue, label) in TABLET_REPAIRS.items():
        if repair in prices:
            row = {"id": f"tab-{key}", "label": label, **tablet_price(prices[repair])}
            rows.append({**row, "issue": issue} if issue else row)
    return rows


def find(word):
    files = sorted(SOURCE.glob(f"*{word}*.xlsx"), key=lambda p: p.stat().st_mtime)
    if not files:
        sys.exit(f"No {word} spreadsheet found in {SOURCE}")
    return files[-1]


def main():
    data = {"phone": phones(find("Phone")), "tablet": tablets(find("Tablet"))}
    ids = [r["id"] for rows in data["phone"].values() for r in rows] + [
        r["id"] for r in data["tablet"]
    ]
    if len(ids) != len(set(ids)):
        sys.exit("Two price lines got the same id.")
    seen = set()
    for rows in data["phone"].values():
        for row in rows:
            for model in row["models"]:
                key = (row["brands"][0], row["issue"], model.lower())
                if key in seen:
                    sys.exit(f"Two prices for one model: {key}")
                seen.add(key)
    text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    for target in TARGETS:
        target.write_text(text, encoding="utf-8", newline="\n")
    print(
        f"{len(ids)} price lines, {len(seen)} phone model prices, {len(data['tablet'])} tablet repairs."
    )


if __name__ == "__main__":
    main()
