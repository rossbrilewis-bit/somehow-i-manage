"""Floors, walls, trims and outside finishes. key | name | use | picture set | styles | NZ$ per square metre | pattern | options
use: f floor, w wall, c worktop, x outside wall, o outside floor. Patterns are listed in src/fx/surface.gdshader."""
ROWS = """
paint | Paint | w | paint | mi mo co ad ab sc mc in cs cl | 14 | 0 | rough=.85 bump=.35 own
lime | Limewash | w | plaster | mi mo co cs | 38 | 0 | rough=1 bump=.7 own
satin | Satin paint | w | paint | cl ad co | 18 | 0 | rough=.45 bump=.25 own
grasscloth | Grasscloth | w | grass | co cs mc | 72 | 0 | rough=1 own
ribbed | Ribbed panelling | w | paint | co mo mi ad | 145 | 7 | piece=.032,1 rough=.7 bump=.2 own
beadboard | Tongue and groove | w | paint | cs cl sc | 95 | 8 | piece=.1,3 gap=.003 bevel=.006 rough=.55 bump=.2 vary=0 own joint=self
shiplap | Shiplap | w | paint | cs sc cl | 90 | 8 | piece=.14,3 gap=.004 bevel=.002 rough=.6 bump=.2 vary=0 turn=90 own joint=self
brickwhite | Painted brick | w | brick | in sc co | 110 | 0 | rough=1 own
brickred | Red brick | wx | redbrick | in cl | 120 | 0 | rough=1
concrete | Bare concrete | wfc | concrete | in mo mi | 98 | 0 | rough=.9
oakslat | Oak slats | w | oak | mc mo sc co | 210 | 1 | piece=.045,2.7 gap=.014 bevel=.004 joint=#120d0a rough=.9
walnutslat | Walnut slats | w | walnut | mc ad mo | 240 | 1 | piece=.045,2.7 gap=.014 bevel=.004 joint=#0a0705 rough=.9 tint=#fcc488
marblewall | Marble slabs | wc | marble | ad co mo | 420 | 4 | piece=1.2,2.4 gap=.0015 bevel=.001 joint=#b8b4ac rough=.35
schist | Queenstown schist | wx | schist | cs co in cl | 260 | 0 | rough=1
subway | Subway tiles | w | zellige | cl in sc co | 85 | 5 | piece=.2,.1 gap=.003 bevel=.004 joint=#c9c5bd rough=.22 vary=.04 own
zellige | Handmade square tiles | w | zellige | co cs ab ad | 165 | 4 | piece=.1,.1 gap=.002 bevel=.006 joint=#b7b0a4 rough=.16 vary=.16 own
hextile | Hexagon tiles | wf | zellige | ad cl co | 120 | 6 | piece=.12,.12 gap=.003 bevel=.003 joint=#8f8b84 rough=.3 vary=.07 own
oakwide | Wide oak boards | f | oak | sc mi co cs mo | 165 | 1 | piece=.22,2.4 gap=.0012 bevel=.002 rough=1
oakpale | Pale oak boards | f | whiteoak | sc mi cs | 175 | 1 | piece=.19,2.2 gap=.0012 bevel=.002 rough=1.05
oakherring | Oak herringbone | f | oak | cl co ad sc | 215 | 2 | piece=.09,.54 gap=.001 bevel=.0015 turn=45 rough=.95 vary=.1
oakchevron | Oak chevron | f | whiteoak | cl ad co | 235 | 3 | piece=.11,.75 gap=.001 bevel=.0015 rough=.95 vary=.09
walnutboard | Walnut boards | f | walnut | mc ad mo | 240 | 1 | piece=.15,1.8 gap=.001 bevel=.0015 rough=.85 tint=#fcc488
walnutherring | Walnut herringbone | f | walnut | ad cl mc | 270 | 2 | piece=.09,.45 gap=.001 bevel=.0015 turn=45 rough=.8 tint=#fcc488
ashboard | Ash boards | f | ash | sc mi mo | 155 | 1 | piece=.16,2 gap=.0012 bevel=.002 rough=1
smokeboard | Smoked oak boards | f | smoked | mo in ad co | 225 | 1 | piece=.2,2.2 gap=.0012 bevel=.002 rough=.95
greyboard | Washed grey oak | f | greyoak | cs co sc | 170 | 1 | piece=.19,2 gap=.0012 bevel=.002 rough=1.05
blackboard | Ebonised boards | f | blackoak | mo in ad mi | 230 | 1 | piece=.16,2 gap=.0012 bevel=.0015 rough=.9
parquet | Oak chequer parquet | f | oak | cl mc ab | 195 | 4 | piece=.3,.3 gap=.001 bevel=.0015 vary=.16 rough=.95
marblefloor | White marble tiles | fc | marble | ad mo cl co | 290 | 4 | piece=.6,.6 gap=.002 bevel=.001 joint=#a9a59d rough=.3
chequer | Marble chequerboard | f | zellige | ad cl | 310 | 9 | piece=.4,.4 gap=.002 bevel=.001 joint=#77736c rough=.25 tint=#f1ede4 tint2=#1c1c1d
noir | Black marble tiles | fc | noir | ad mo | 330 | 4 | piece=.6,.6 gap=.0015 bevel=.001 joint=#222222 rough=.25
travertine | Travertine tiles | fwc | travertine | co mi cs cl | 210 | 5 | piece=.8,.4 gap=.002 bevel=.0015 joint=#b9a88c rough=.8
porcelain | Stone porcelain | f | plaster | mo mi in | 130 | 4 | piece=.9,.9 gap=.002 bevel=.001 joint=#8f8a82 rough=.55 bump=.4 tint=#d3ccc0
rustslate | Rust slate | f | porcelain | in ab cs | 145 | 0 | rough=1
terrazzo | Pale terrazzo | fc | terrazzo | mc ab co mo | 190 | 0 | rough=.6
terranoir | Dark terrazzo | fc | terranoir | ab mo ad | 195 | 0 | rough=.6
terracolor | Confetti terrazzo | fc | terracolor | ab mc | 205 | 0 | rough=.6
wool | Wool carpet | f | pile | co cl cs mi mo | 88 | 0 | rough=1 bump=1.2 own
loop | Loop pile carpet | f | loop | sc cs mi | 76 | 0 | rough=1 own
shag | Deep pile carpet | f | shag | mc co ab | 120 | 0 | rough=1 bump=1.3 own
sisal | Sisal | f | sisal | cs cl sc | 92 | 0 | rough=1
weatherboard | Painted weatherboard | x | weatherboard | cs cl sc | 140 | 8 | piece=.18,3 gap=.005 bevel=.012 turn=90 vary=0 rough=.7 own joint=self
cedar | Black-stained cedar | x | smoked | mo mi co in | 210 | 8 | piece=.14,3 gap=.006 bevel=.003 rough=1 tint=#4a4542 joint=#050505
render | Smooth render | x | plaster | mo mi co cs ad | 120 | 0 | rough=1 bump=.8 own
deck | Timber deck | o | teakdeck | mi mo co sc cs mc cl in ab ad | 230 | 1 | piece=.14,3.6 gap=.006 bevel=.004 joint=#0c0a08 rough=1 vary=.13
grass | Lawn | o | lawn | mi mo co ad ab sc mc in cs cl | 12 | 0 | rough=1
paving | Large pavers | o | plaster | mo mi in co | 150 | 4 | piece=.9,.9 gap=.006 bevel=.002 joint=#5a5751 rough=1 tint=#b3aea4
"""
PAINT = """Alpine White #f2f0ea|Half Tea #e4dccb|Quarter Linen #ece5d8|Oat Milk #ddd0ba|Sheepskin #cfc2ac|Mushroom #b8a998|Putty #a89c8a|Warm Stone #8f8475|Clay Pot #b9795a|Terracotta #a85c3f|Rosehip #8c3f38|Blush #dcb9a8|Plaster Pink #cfa391|Apricot #dfa878|Mustard #c4953d|Butter #ead9a0|Sage #a3ab8f|Fern #6f7f5c|Olive #6b6a45|Bush Green #3c4a38|Forest #26352c|Pounamu #2f5a4c|Eucalypt #8fa79b|Duck Egg #b9cdc6|Sea Glass #a5c4c0|Lake #5e8790|Teal #1f5a5e|Harbour #3e5c76|Denim #5a708a|Midnight #1f2a3d|Ink #20242b|Lavender Grey #b3b0bd|Plum #55394b|Dove #c9c9c5|Pebble #a3a39e|Slate #62676b|Charcoal #3a3c3e|Black Sand #1f1f1f"""
def rows():
    out = []
    for l in ROWS.strip().split("\n"):
        p = [x.strip() for x in l.split("|")]; o = dict((w.partition("=")[0], w.partition("=")[2] or "1") for w in p[7].split())
        out.append(dict(key=p[0], name=p[1], use=p[2], set=p[3], styles=p[4].split(), price=int(p[5]), pattern=int(p[6]), o=o))
    return out
