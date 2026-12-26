"""Puts under each game in games/README.md when its APK was last uploaded, and prints the same page for the "games" release.
Reads the repository's releases as JSON on stdin (gh api repos/OWNER/REPO/releases). Running it twice changes nothing."""
import json, re, sys
from datetime import datetime
from zoneinfo import ZoneInfo

FILE = "games/README.md"
uploaded = {a["browser_download_url"]: a["updated_at"] for r in json.load(sys.stdin) for a in r["assets"]}

def stamp(row):
    link = re.search(r"\((https://\S+\.apk)\)", row)
    if not (row.startswith("|") and link): return row
    if link[1] not in uploaded: sys.exit(f"No published file for {link[1]}")
    t = datetime.fromisoformat(uploaded[link[1]].replace("Z", "+00:00")).astimezone(ZoneInfo("Europe/Stockholm"))
    # the name is the first cell; an older time in it is replaced
    return re.sub(r"^\| *(.*?)(?:<br>Updated [^|]*?)? *\|", lambda m: f"| {m[1]}<br>Updated {t.day} {t:%b %Y, %H:%M} |", row, count=1)

page = "\n".join(map(stamp, open(FILE, encoding="utf-8").read().rstrip().split("\n"))) + "\n"
open(FILE, "w", encoding="utf-8").write(page)
print(page.split("\n", 2)[2].rstrip())  # the release has its own title
print('\n_Ignore the "Source code" files below. You do not need them to play._')
