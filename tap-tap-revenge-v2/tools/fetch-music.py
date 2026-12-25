#!/usr/bin/env python3
"""Downloads the default tracks, trims and levels them into music/, and writes js/songs.js with full credits.

Needs ffmpeg. Usage: python3 tools/fetch-music.py [cache-folder]
Only CC0 and CC BY tracks are allowed; the OpenGameArt licences are read from the source page and checked on every run.
"""
import html, json, os, re, subprocess, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '.cache'))
OUT = os.path.join(HERE, 'music')
MAX = 120
BY3, BY4, CC0 = ('CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'), ('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), ('CC0', 'https://creativecommons.org/publicdomain/zero/1.0/')

# Kevin MacLeod, incompetech.com, CC BY 4.0
MACLEOD = {
    'Internet famous': 'Monkeys Spinning Monkeys|Sneaky Snitch|Fluffing a Duck|Local Forecast - Elevator|Carefree|Scheming Weasel (faster version)|Investigations|The Builder|Pixel Peeker Polka - faster|Spazzmatica Polka|Merry Go|Hitman|Cipher|Volatile Reaction|Movement Proposition|Thatched Villagers|Wallpaper|Quirky Dog|Killing Time|Life of Riley|Hyperfun',
    'Classics remade': 'Hall of the Mountain King|The Entertainer|Maple Leaf Rag|Canon In D For 8 Bit Synths|Dance of the Sugar Plum Fairy|Habanera|Danse Macabre|Toccata and Fugue in D Minor|Jingle Bells|We Wish you a Merry Christmas',
    'House & dance': 'Raving Energy|Realizer|Voxel Revolution|Club Diver|EDM Detection Mode|Werq|Enter the Party|Dance Monster|Latin Industries|Shiny Tech II|Rhinoceros|Laserpack|Ethernight Club|Digital Lemonade|Exit the Premises|Blip Stream',
    'Disco & funk': 'Disco Medusae|Disco con Tutti|Who Likes to Party|Electro Cabello|Funkorama|Miami Viceroy|Ether Disco|Stringed Disco|Boogie Party|Glitter Blast',
    'Chiptune': 'Itty Bitty 8 Bit|8bit Dungeon Boss|8bit Dungeon Level|Pixelland',
    'Rock': 'Metalmania',
}
# OpenGameArt page, part of the file name to pick, title ('' = page title), genre
OGA = [
    ('funky-house', '.mp3', '', 'House & dance'), ('the-sax-house-loop', '.mp3', 'The Sax', 'House & dance'), ('atmospheric-house-ii', '.mp3', '', 'House & dance'),
    ('slampe-synthwave-house', '.ogg', 'Slampe', 'House & dance'), ('ring-me-bell-electro-dance-version', '.mp3', 'Ring Me Bell', 'House & dance'), ('private-party-edm-disco', '.mp3', 'Private Party', 'House & dance'),
    ('onwards-and-upwards', '.wav', '', 'House & dance'), ('a-day', '.mp3', '', 'House & dance'), ('pacific-ocean', '.mp3', '', 'House & dance'), ('subtlety', '.mp3', '', 'House & dance'),
    ('escape-album-14-tracks-deep-massive', '01 - Rush', 'Rush', 'House & dance'), ('escape-album-14-tracks-deep-massive', '02 - Deep Care', 'Deep Care', 'House & dance'), ('escape-album-14-tracks-deep-massive', '03 - Nectar', 'Nectar', 'House & dance'),
    ('escape-album-14-tracks-deep-massive', '06 - Evolution', 'Evolution', 'House & dance'), ('escape-album-14-tracks-deep-massive', '08 - Gain', 'Gain', 'House & dance'), ('electric-dream', '.mp3', '', 'House & dance'),
    ('dance-music-pack', 'cant_resist', "Can't Resist the Groove", 'House & dance'), ('dance-music-pack', 'silent_dance', 'Silent Dance Floor', 'House & dance'), ('technomania101-2000s-europop-electronic-dance-music', 'technomania101_0.ogg', 'Technomania101', 'House & dance'),
    ('sky-trance', '.ogg', '', 'Techno & trance'), ('trance-city', '.mp3', '', 'Techno & trance'), ('trance-battle', '.mp3', '', 'Techno & trance'), ('bitten-by-the-rave-spider', '.ogg', '', 'Techno & trance'), ('party-sector', '.mp3', '', 'Techno & trance'),
    ('awake-megawall-10', '.mp3', 'Awake! (Megawall-10)', 'Techno & trance'), ('night-prowler', '.ogg', '', 'Techno & trance'), ('sewer-nightclub', '.ogg', '', 'Techno & trance'), ('last-cyber-dance', '.ogg', '', 'Techno & trance'), ('chocolate-addiction', '.mp3', '', 'Techno & trance'), ('edm-is-not-my-thing', '.mp3', 'EDM Is Not My Thing', 'Techno & trance'),
    ('cyberpunk-moonlight-sonata', 'v2', '', 'Classics remade'), ('battle-theme-a', '.mp3', '', 'Games'), ('space-boss-battle-theme', '.mp3', 'Orbital Colossus', 'Games'), ('tower-defense-theme', '.mp3', '', 'Games'),
    ('hoverwhip', '.mp3', 'HoverWhip', 'House & dance'), ('breathe', '.mp3', '', 'House & dance'), ('arbitrary', '.mp3', 'Arbitrary', 'House & dance'), ('droogy-doog', '.mp3', '', 'House & dance'),
]
def curl(url, dest=None):
    if dest and os.path.exists(dest) and os.path.getsize(dest) > 2000: return dest
    cmd = ['curl', '-sSfgL', '--retry', '3', '-m', '180', url] + (['-o', dest + '.part'] if dest else [])
    r = subprocess.run(cmd, capture_output=True)
    if r.returncode: raise RuntimeError(f'{url}: {r.stderr.decode()[:160]}')
    if dest: os.replace(dest + '.part', dest); return dest
    return r.stdout.decode('utf-8', 'replace')

def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def macleod():
    cat = {}
    for t in json.loads(curl('https://incompetech.com/music/royalty-free/pieces.json')): cat.setdefault(t['title'].lower(), t)
    for genre, names in MACLEOD.items():
        for n in names.split('|'):
            t = cat[n.lower()]
            yield dict(title=t['title'], artist='Kevin MacLeod', genre=genre, lic=BY4, page='https://incompetech.com/music/royalty-free/music.html', url='https://incompetech.com/music/royalty-free/mp3-royaltyfree/' + urllib.parse.quote(t['filename']))

def oga():
    pages = {}
    for s, pick, title, genre in OGA:
        page = 'https://opengameart.org/content/' + s
        h = pages[s] = pages.get(s) or curl(page)
        names = set(re.findall(r"license-name'>([^<]*)", h))
        lic = next((v for k, v in (('CC0', CC0), ('CC-BY 4.0', BY4), ('CC-BY 3.0', BY3)) if k in names), None)
        if not lic: raise RuntimeError(f'{s}: licence {names} is not CC0 or CC BY')
        files = dict.fromkeys(re.findall(r'href="(https://opengameart\.org/sites/default/files/[^"]*\.(?:mp3|ogg|wav|flac))"', h))
        url = next(u for u in files if pick.lower() in urllib.parse.unquote(u).lower())
        who = html.unescape(re.search(r'field-name-author-submitter.*?<a href="/users/[^>]*>([^<]*)', h, re.S)[1])
        if s == 'last-cyber-dance': who = 'neocrey'  # submitted by someone else on the author's behalf
        name = title or html.unescape(re.search(r'<title>([^<]*?) \| OpenGameArt', h)[1])
        yield dict(title=name, artist=who, genre=genre, lic=lic, page=page, url=html.unescape(url))

def build(t):
    name = slug(t['artist'] + ' ' + t['title']); ext = os.path.splitext(urllib.parse.urlparse(t['url']).path)[1]
    try:
        src = curl(t['url'], os.path.join(CACHE, name + ext)); dst = os.path.join(OUT, name + '.mp3')
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True, check=True).stdout)
        cut = dur > MAX + 8; f = 'silenceremove=start_periods=1:start_threshold=-55dB,loudnorm=I=-14:TP=-1.5:LRA=11' + (f',atrim=0:{MAX},afade=t=out:st={MAX - 4}:d=4' if cut else '')
        if not os.path.exists(dst): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-map', '0:a:0', '-map_metadata', '-1', '-af', f, '-ar', '44100', '-ac', '2', '-b:a', '96k', dst], check=True, capture_output=True)
        return dict(id=name, title=t['title'], artist=t['artist'], genre=t['genre'], src=f'music/{name}.mp3', licence=t['lic'][0], licenceUrl=t['lic'][1], page=t['page'], edited='shortened' if cut else 'volume levelled', dur=round(min(dur, MAX) if cut else dur))
    except Exception as e:
        print('SKIPPED', t['title'], '-', getattr(e, 'stderr', None) or e, file=sys.stderr)

if __name__ == '__main__':
    os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    tracks = [*macleod(), *oga()]
    with ThreadPoolExecutor(4) as ex: done = [s for s in ex.map(build, tracks) if s]
    old = {}
    try: old = {s['id']: s.get('bpm') for s in json.loads(open(os.path.join(HERE, 'js/songs.js')).read().split('window.SONGS = ')[1].rstrip().rstrip(';'))}
    except Exception: pass
    for s in done: s['bpm'] = old.get(s['id'])
    with open(os.path.join(HERE, 'js/songs.js'), 'w') as f:
        f.write('// Recorded tracks in music/, written by tools/fetch-music.py. BPMs are filled in by tools/bpm.js.\nwindow.SONGS = [\n' + ',\n'.join(json.dumps(s, ensure_ascii=False) for s in done) + '\n];\n')
    print(len(done), 'tracks,', sum(os.path.getsize(os.path.join(HERE, s['src'])) for s in done) // 2**20, 'MB'); print('short:', [(s['title'], s['dur']) for s in done if s['dur'] < 50])
