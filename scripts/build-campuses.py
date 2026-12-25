"""Build src/data/campuses.json from public U.S. Department of Education files.

Download HD2023 and EFFY2023 from the IPEDS data center (nces.ed.gov/ipeds), then:
    python3 scripts/build-campuses.py hd2023.csv effy2023.csv zones.json

zones.json maps an IPEDS UNITID to its IANA time zone. scripts/campus-zones.mjs makes it.
"""
import csv, json, re, sys

hd, effy, zones = sys.argv[1:4]
MIN_STUDENTS = 500
CORNELL = "190415"

def rows(path):
    raw = open(path, "rb").read()
    try: text = raw.decode("utf-8-sig")
    except UnicodeDecodeError: text = raw.decode("cp1252")
    return csv.DictReader(text.splitlines())

students = {}
for r in rows(effy):
    if r.get("EFFYALEV", "").strip() == "1":
        students[r["UNITID"].strip()] = int(r["EFYTOTLT"] or 0)

def clean(name):
    name = re.sub(r"\s+", " ", name).strip().replace(" A & M", " A&M").replace(" & ", " and ").replace("A and M", "A&M")
    name = re.sub(r"(-| )(Main Campus|Campus Immersion|Main)$", "", name)
    # "University of Michigan-Ann Arbor", but not "Wilkes-Barre" or "Randolph-Macon College".
    return re.sub(r"^((?:The )?(?:University of|.+ (?:University|College|System|Institute|A&M)).*?)-(?=[A-Z])", r"\1, ", name)

# Online programs have no campus weather to dress for.
ONLINE = re.compile(r"Online|World Campus|Worldwide|Global|Digital Immersion|System$|Virtual")
NO_CAMPUS = {"433387", "449339", "413413", "125231"}  # WGU, American Public, Capella, Walden

def tidy(name):
    name = name.replace("Urbana, Champaign", "Urbana-Champaign")
    head, _, tail = name.rpartition(", ")
    if head and tail.endswith(" Campus"):
        tail = tail[:-7]
        name = head if tail in head else f"{head}, {tail}"
    return name

def aliases(text):
    out = []
    for a in re.split(r"[|;,]", text or ""):
        a = a.strip()
        if 1 < len(a) <= 14 and a not in out: out.append(a)
    return " ".join(out[:3])

zone_of = json.load(open(zones))
zone_list = sorted(set(zone_of.values()))
found = []
for r in rows(hd):
    r = {k.strip().lstrip("\ufeff"): (v or "").strip() for k, v in r.items()}
    uid = r["UNITID"]
    if r["DEGGRANT"] != "1" or r["CYACTIVE"] != "1" or students.get(uid, 0) < MIN_STUDENTS: continue
    if uid in NO_CAMPUS or ONLINE.search(r["INSTNM"]): continue
    if not re.search(r"\d", r["LATITUDE"]) or uid not in zone_of: continue
    lat, lon = round(float(r["LATITUDE"]), 4), round(float(r["LONGITUD"]), 4)
    if uid == CORNELL: lat, lon = 42.4534, -76.4735  # Keep the central point Layer has always used.
    found.append((students[uid], [int(uid), tidy(clean(r["INSTNM"])), r["CITY"], r["STABBR"], lat, lon, zone_list.index(zone_of[uid]), aliases(r["IALIAS"])]))
found.sort(key=lambda x: -x[0])
json.dump({"source": "IPEDS HD2023 and EFFY2023, National Center for Education Statistics", "zones": zone_list,
           "campuses": [c for _, c in found]}, open("src/data/campuses.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(found), "campuses")
