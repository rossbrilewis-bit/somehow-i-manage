"""Prints the shareable games page: games/README.md plus when each APK was last uploaded.
Reads the repository's releases as JSON on stdin (gh api repos/OWNER/REPO/releases)."""
import json, re, sys
from datetime import datetime
from zoneinfo import ZoneInfo

uploaded = {a["browser_download_url"]: a["updated_at"] for r in json.load(sys.stdin) for a in r["assets"]}

def stamp(row):
    link = re.search(r"\((https://\S+\.apk)\)", row)
    if not (row.startswith("|") and link): return row
    if link[1] not in uploaded: sys.exit(f"No published file for {link[1]}")
    t = datetime.fromisoformat(uploaded[link[1]].replace("Z", "+00:00")).astimezone(ZoneInfo("Pacific/Auckland"))
    return row.rstrip(" |") + f"<br>Updated {t.day} {t:%b %Y, %H:%M} |"

page = open("games/README.md", encoding="utf-8").read().split("\n", 2)[2]  # the release has its own title
print("\n".join(map(stamp, page.rstrip().split("\n"))))
print('\n_Update times are New Zealand time. Ignore the "Source code" files below. You do not need them to play._')
