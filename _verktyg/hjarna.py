"""Kopierar Limna-hjärnans filer till app/hjarna/, oförändrade.

Körs när hjärnan har fått en ny version:
    python3 _verktyg/hjarna.py ../limna-ber-kningsmodell
Med --osparat till slut kopieras också filer som inte är sparade i en commit, för att prova. KALLA.json säger det då ("osparat"). Kör om utan innan något skickas in.

Filerna är de som hjärnans egen instruktion räknar upp (hjarna/js/APPKOPPLING.md, steg 1).
Vilken commit de kommer från skrivs i app/hjarna/KALLA.json. Appen läser också fillistan där
för att spara filerna så att rådet går att räkna utan nät. Ändra aldrig filerna i app/hjarna/ för hand.
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

FILER = [
    "modeller/v7_alla.json", "data/konstanter.json", "data/framat.json", "data/kansel.json",
    *(f"js/{f}.mjs" for f in (
        "appbro_arbetare", "appbro", "kvallsrad", "lage", "gard", "hjarna", "granser", "forklara",
        "jamfor", "framat", "rimligt", "sakerhet", "vader", "kansel", "provsida/sasong")),
]
MAL = Path(__file__).resolve().parent.parent / "app" / "hjarna"


def git(repo, *args):
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True).stdout.strip()


def main():
    osparat = sys.argv[2:] == ["--osparat"]
    if len(sys.argv) != 2 and not osparat:
        sys.exit("Säg var hjärnans repo ligger: python3 _verktyg/hjarna.py ../limna-ber-kningsmodell")
    repo = Path(sys.argv[1]).resolve()
    kalla = repo / "hjarna"
    saknas = [f for f in FILER if not (kalla / f).is_file()]
    if saknas:
        sys.exit("Saknas i hjärnans repo: " + ", ".join(saknas))
    andrade = git(repo, "status", "--porcelain", "--", *(f"hjarna/{f}" for f in FILER))
    if andrade and not osparat:
        sys.exit("De här filerna är ändrade men inte sparade i en commit, så källan går inte att ange:\n" + andrade)

    if MAL.exists():
        shutil.rmtree(MAL)
    for f in FILER:
        (MAL / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(kalla / f, MAL / f)
    # Den senaste commit som rörde någon av filerna: då ändras inte KALLA.json av annat i hjärnans repo.
    commit, datum = git(repo, "log", "-1", "--format=%H %cs", "--", *(f"hjarna/{f}" for f in FILER)).split()
    (MAL / "KALLA.json").write_text(json.dumps(
        {"om": "Skapad av _verktyg/hjarna.py. Ändra inte för hand.", "commit": commit, "datum": datum, **({"osparat": True} if andrade else {}), "filer": FILER},
        ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(FILER)} filer från {commit[:7]} ({datum}) till {MAL}")


if __name__ == "__main__":
    main()
