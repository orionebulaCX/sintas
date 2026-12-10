#!/usr/bin/env python3
"""Build data/orchids.json: every accepted orchid species native to Indonesia's islands.

Source: World Checklist of Vascular Plants (WCVP, Royal Botanic Gardens, Kew; CC BY 4.0).
Input, either:
  --rda DIR   the data/ folder of the rWCVPdata package (wcvp_names.rda, wcvp_distributions.rda)
  --csv DIR   the files from Kew's wcvp.zip (wcvp_names.csv, wcvp_distribution.csv; '|' separated)

    python3 scripts/build-orchids.py --rda /tmp/rwcvp/data

WCVP records distribution by TDWG level-3 area. Borneo (BOR) and New Guinea (NWG) are
shared with Malaysia, Brunei and Papua New Guinea, so each species gets a confidence code
from its areas plus WCVP's range text ("Borneo (Sabah)", "W. New Guinea", ...):
  1 = recorded in Indonesia
  2 = recorded for Borneo / New Guinea, side not stated
  3 = recorded only on the Malaysian, Bruneian or Papua New Guinea side
Notes: TDWG "Lesser Sunda Is." (LSI) includes Bali and Timor-Leste; "Jawa" excludes Bali.
"""
import argparse, json, re, sys
from datetime import date
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
AREA_TO_ISLAND = {"SUM": "SUM", "JAW": "JAW", "BOR": "KAL", "SUL": "SUL", "LSI": "NT", "MOL": "MAL", "NWG": "PAP"}
ISLAND_BITS = {"SUM": 1, "JAW": 2, "KAL": 4, "SUL": 8, "NT": 16, "MAL": 32, "PAP": 64}
ID_AREAS = set(AREA_TO_ISLAND)

# Permen LHK P.106/MENLHK/SETJEN/KUM.1/12/2018 — the 28 protected orchids.
PROTECTED = {
    "Cymbidium hartinahianum", "Paphiopedilum gigantifolium", "Paphiopedilum glanduliferum",
    "Paphiopedilum glaucophyllum", "Paphiopedilum kolopakingii", "Paphiopedilum liemianum",
    "Paphiopedilum mastersianum", "Paphiopedilum nataschae", "Paphiopedilum primulinum",
    "Paphiopedilum robinsonianum", "Paphiopedilum sangii", "Paphiopedilum supardii",
    "Paphiopedilum victoria-mariae", "Paphiopedilum victoria-regina", "Paphiopedilum violascens",
    "Paphiopedilum wilhelminae", "Paraphalaenopsis denevei", "Paraphalaenopsis labukensis",
    "Paraphalaenopsis laycockii", "Paraphalaenopsis serpentilingua", "Phalaenopsis bellina",
    "Phalaenopsis celebensis", "Phalaenopsis floresensis", "Phalaenopsis gigantea",
    "Phalaenopsis javanica", "Phalaenopsis sumatrana", "Vanda celebica", "Vanda sumatrana",
}
# Names in the regulation that WCVP now treats differently (regulation name → WCVP name).
PROTECTED_ALIASES = {"Paphiopedilum violacens": "Paphiopedilum violascens"}
CITES_I_GENERA = {"Paphiopedilum", "Phragmipedium"}  # all other orchids: CITES Appendix II

F_PROTECTED, F_CITES_I, F_EXTINCT, F_DOUBTFUL, F_ENDEMIC = 1, 2, 4, 8, 16


def load(args):
    if args.rda:
        import pyreadr
        names = next(iter(pyreadr.read_r(str(Path(args.rda) / "wcvp_names.rda")).values()))
        dist = next(iter(pyreadr.read_r(str(Path(args.rda) / "wcvp_distributions.rda")).values()))
    else:
        names = pd.read_csv(Path(args.csv) / "wcvp_names.csv", sep="|", low_memory=False)
        dist = pd.read_csv(Path(args.csv) / "wcvp_distribution.csv", sep="|", low_memory=False)
    return names, dist


def side(area, text):
    """Confidence code (1/2/3) for one shared island from WCVP's range text."""
    t = text or ""
    if area == "BOR":
        if re.search(r"Kalimantan|Indonesia", t):
            return 1
        m = re.search(r"Borneo \(([^)]*)\)", t)
        if m:
            return 1 if "Kalimantan" in m.group(1) else 3  # only Sabah/Sarawak/Brunei/Kinabalu listed
        if re.search(r"\b(N\.|NW\.|NE\.|N\. & NW\.)\s*Borneo", t):
            return 3
        return 2
    if area == "NWG":
        if re.search(r"\b(W\.|WC\.|W\. & C\.|SW\.|NW\.)\s*New Guinea|Irian|Papua \(Indonesia\)", t):
            return 1
        rest = re.sub(r"Papua New Guinea|\b(E|NE|SE|EC)\.\s*New Guinea", "", t)
        if rest != t and "New Guinea" not in rest and "Papuasia" not in rest:
            return 3  # only the PNG / eastern side is named
        return 2
    return 1


def main():
    ap = argparse.ArgumentParser()
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--rda"); src.add_argument("--csv")
    ap.add_argument("--version", default="", help="WCVP version label for credits")
    args = ap.parse_args()
    names, dist = load(args)

    sp = names[(names.family == "Orchidaceae") & (names.taxon_rank == "Species") & (names.taxon_status == "Accepted")]
    d = dist[dist.plant_name_id.isin(sp.plant_name_id)].copy()
    d["introduced"] = d["introduced"].fillna(0).astype(int)
    native = d[d.introduced == 0]
    in_id = native[native.area_code_l3.isin(ID_AREAS)]
    by_id = in_id.groupby("plant_name_id")
    all_native = native.groupby("plant_name_id").area_code_l3.apply(set)

    sp = sp.set_index("plant_name_id")
    wcvp_names = set(sp.taxon_name)
    for n in PROTECTED:
        if n not in wcvp_names and n not in PROTECTED_ALIASES.values():
            print(f"note: protected name not accepted in WCVP: {n}", file=sys.stderr)

    rows = []
    for pid, g in by_id:
        r = sp.loc[pid]
        name = str(r.taxon_name).strip()
        text = "" if pd.isna(r.geographic_area) else str(r.geographic_area)
        areas = set(g.area_code_l3)
        codes = [side(a, text) for a in areas]
        conf = min(codes)
        islands = 0
        for a in areas:
            islands |= ISLAND_BITS[AREA_TO_ISLAND[a]]
        life = "" if pd.isna(r.lifeform_description) else str(r.lifeform_description).lower()
        lf = "".join(c for c, pat in (("E", r"epiphyt"), ("L", r"lithophyt"), ("T", r"terrest|geophyt|tuber|rhizom"),
                                      ("C", r"climb|liana|scrambl"), ("M", r"holomyco|saprophyt|mycohetero")) if re.search(pat, life))
        flags = 0
        if name in PROTECTED or name in PROTECTED_ALIASES.values():
            flags |= F_PROTECTED
        if r.genus in CITES_I_GENERA:
            flags |= F_CITES_I
        if g.extinct.fillna(0).astype(int).all():
            flags |= F_EXTINCT
        if g.location_doubtful.fillna(0).astype(int).all():
            flags |= F_DOUBTFUL
        if all_native.get(pid, set()) <= ID_AREAS:
            flags |= F_ENDEMIC
        authors = "" if pd.isna(r.taxon_authors) else str(r.taxon_authors).strip()
        ipni = "" if pd.isna(r.ipni_id) else str(r.ipni_id)
        rows.append([name, authors, islands, lf, conf, flags, ipni, text])

    rows.sort(key=lambda x: x[0])
    counts = {c: sum(1 for x in rows if x[4] == c) for c in (1, 2, 3)}
    out = {
        "source": "World Checklist of Vascular Plants (WCVP), Royal Botanic Gardens, Kew — CC BY 4.0",
        "wcvpVersion": args.version,
        "built": date.today().isoformat(),
        "fields": ["name", "authors", "islandBits", "lifeform", "confidence", "flags", "ipni", "range"],
        "islandBits": ISLAND_BITS,
        "flagBits": {"protected": F_PROTECTED, "citesI": F_CITES_I, "extinct": F_EXTINCT, "doubtful": F_DOUBTFUL, "endemicToRegion": F_ENDEMIC},
        "counts": {"total": len(rows), "inIndonesia": counts[1], "sideUnknown": counts[2], "neighbourOnly": counts[3],
                   "genera": len({x[0].split()[0] for x in rows}), "protected": sum(1 for x in rows if x[5] & F_PROTECTED)},
        "items": rows,
    }
    path = ROOT / "data" / "orchids.json"
    path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"✔ {path.relative_to(ROOT)}: {out['counts']}  ({path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
