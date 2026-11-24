
import csv
import json
from pathlib import Path
from collections import defaultdict

# --------------------------------------------------
# CHEMINS
# --------------------------------------------------

# Dossier src/
ROOT = Path(__file__).resolve().parent.parent

# Fichiers sources
CSV_FILE = ROOT / "assets" / "geo" / "ortschaftenverzeichnis_plz_2056.csv"
GEOJSON_FILE = ROOT / "assets" / "geo" / "swiss-municipalities.geojson"

# Fichiers générés
OUTPUT_DIR = ROOT / "data"

OUTPUT_CSV_JSON = OUTPUT_DIR / "postcode-municipality.json"
OUTPUT_GEOJSON = OUTPUT_DIR / "communes.geojson"

# --------------------------------------------------
# 1. LECTURE DU CSV
# --------------------------------------------------

print("Lecture du CSV...")

# Une entrée par combinaison code postal / commune.
# On conserve la plus grande part d'adresses rencontrée
# pour une même combinaison, plutôt que de sommer les lignes.
postcode_municipalities = {}

with open(CSV_FILE, "r", encoding="utf-8-sig", newline="") as file:
    reader = csv.DictReader(file, delimiter=";")

    required_columns = {
        "PLZ4",
        "Gemeindename",
        "BFS-Nr",
        "Adressenanteil",
    }

    missing = required_columns - set(reader.fieldnames or [])

    if missing:
        raise ValueError(
            f"Colonnes manquantes dans le CSV : {missing}"
        )

    for row in reader:
        postcode = row["PLZ4"].strip()
        municipality_name = row["Gemeindename"].strip()
        bfs_number = row["BFS-Nr"].strip()
        share_text = row["Adressenanteil"].strip()

        if not postcode or not bfs_number:
            continue

        # Conversion "84.138 %" en 0.84138
        share = float(
            share_text.replace("%", "").replace(",", ".").strip()
        ) / 100

        key = (postcode, bfs_number)

        entry = {
            "postcode": postcode,
            "municipalityId": bfs_number,
            "municipalityName": municipality_name,
            "share": share,
        }

        # Plusieurs localités peuvent référencer la même commune.
        # On évite ainsi de compter plusieurs fois la même pondération.
        if key not in postcode_municipalities:
            postcode_municipalities[key] = entry
        else:
            postcode_municipalities[key]["share"] = max(
                postcode_municipalities[key]["share"],
                share
            )


# Regroupement par code postal
postcode_mapping = defaultdict(list)

for entry in postcode_municipalities.values():
    postcode_mapping[entry["postcode"]].append({
        "municipalityId": entry["municipalityId"],
        "municipalityName": entry["municipalityName"],
        "share": round(entry["share"], 6),
    })


# Normalisation des pondérations pour chaque code postal.
# Cela garantit que la somme des parts vaut 1 lorsqu'il existe
# plusieurs communes associées au même code postal.
for postcode, municipalities in postcode_mapping.items():
    total = sum(item["share"] for item in municipalities)

    if total > 0:
        for item in municipalities:
            item["share"] = round(item["share"] / total, 6)


# --------------------------------------------------
# 2. EXPORT DU MAPPING
# --------------------------------------------------

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

with open(OUTPUT_CSV_JSON, "w", encoding="utf-8") as file:
    json.dump(
        dict(postcode_mapping),
        file,
        ensure_ascii=False,
        separators=(",", ":")
    )

print(f"Mapping créé : {OUTPUT_CSV_JSON}")


# --------------------------------------------------
# 3. LECTURE DU GEOJSON
# --------------------------------------------------

print("Lecture du GeoJSON...")

with open(GEOJSON_FILE, "r", encoding="utf-8") as file:
    geojson = json.load(file)

features = []

for feature in geojson["features"]:
    properties = feature.get("properties", {})

    bfs_number = properties.get("GDENR")

    if bfs_number is None:
        continue

    features.append({
        "type": "Feature",
        "geometry": feature["geometry"],
        "properties": {
            "municipalityId": str(bfs_number),
            "name": properties.get("GDENAME", ""),
            "canton": properties.get("KTKZ", ""),
        }
    })


optimized_geojson = {
    "type": "FeatureCollection",
    "features": features
}


# --------------------------------------------------
# 4. EXPORT DU GEOJSON
# --------------------------------------------------

with open(OUTPUT_GEOJSON, "w", encoding="utf-8") as file:
    json.dump(
        optimized_geojson,
        file,
        ensure_ascii=False,
        separators=(",", ":")
    )

print(f"GeoJSON créé : {OUTPUT_GEOJSON}")


# --------------------------------------------------
# 5. BILAN
# --------------------------------------------------

print("\nPréparation terminée !")

print(f"Codes postaux : {len(postcode_mapping)}")
print(f"Communes GeoJSON : {len(features)}")

print(
    f"Taille du mapping : "
    f"{OUTPUT_CSV_JSON.stat().st_size / 1024:.1f} Ko"
)

print(
    f"Taille du GeoJSON : "
    f"{OUTPUT_GEOJSON.stat().st_size / (1024 * 1024):.2f} Mo"
)

print("\nExemple de correspondance :")

print(json.dumps(
    postcode_mapping.get("1015", []),
    ensure_ascii=False,
    indent=2
))
