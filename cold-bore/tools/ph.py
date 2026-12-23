# usage: ph.py model:<id>[:res] tex:<id>[:res] hdri:<id>[:res]   -> downloads CC0 assets from Poly Haven
import sys,json,os,urllib.request,concurrent.futures as cf
S=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/ph/'
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=60).read()
def save(u,p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); b=get(u); open(p,'wb').write(b)
def one(a):
    k,i,*r=a.split(':'); 
    try:
        f=json.loads(get('https://api.polyhaven.com/files/'+i)); jobs=[]
        if k=='thumb':
            save(f'https://cdn.polyhaven.com/asset_img/thumbs/{i}.png?width=256&height=256',f'{S}thumb/{i}.png'); return 'ok'
        if k=='model':
            r=r[0] if r else '1k'; g=f['gltf'][r]['gltf']; jobs.append((g['url'],f'{S}models/{i}/{i}.gltf')); jobs+=[(v['url'],f'{S}models/{i}/{n}') for n,v in g['include'].items()]
        elif k=='tex':
            r=r[0] if r else '1k'
            for m,n in(('Diffuse','d'),('nor_gl','n'),('Rough','r'),('AO','a'),('Displacement','h')):
                if m in f: jobs.append((f[m][r]['jpg']['url'],f'{S}tex/{i}/{n}.jpg'))
        else: r=r[0] if r else '2k'; jobs.append((f['hdri'][r]['hdr']['url'],f'{S}hdri/{i}.hdr'))
        for u,p in jobs: save(u,p)
        return f'ok {a} {sum(os.path.getsize(p) for _,p in jobs)//1024}KB'
    except Exception as e: return f'FAIL {a} {e!r}'
with cf.ThreadPoolExecutor(8) as x:
    for m in x.map(one,sys.argv[1:]): print(m,flush=True)
