"""Floors, walls, trims and outside finishes. key | name | use | picture set | styles | NZ$ per square metre | pattern | options
use: f floor, w wall, c worktop, x outside wall, r roof, o outside floor. Patterns are listed in src/fx/surface.gdshader."""
ROWS = """
paint | Paint | w | paint | mi mo co ad ab sc mc in cs cl | 14 | 0 | rough=.85 bump=.35 own
lime | Limewash | w | plaster | mi mo co cs | 38 | 0 | rough=1 bump=.7 own
satin | Satin paint | w | paint | cl ad co | 18 | 0 | rough=.62 bump=.25 own
grasscloth | Grasscloth | w | grass | co cs mc | 72 | 0 | rough=1 own
ribbed | Ribbed panelling | w | paint | co mo mi ad | 145 | 7 | piece=.032,1 rough=.7 bump=.2 own
beadboard | Tongue and groove | w | paint | cs cl sc | 95 | 8 | piece=.1,3 gap=.003 bevel=.006 rough=.55 bump=.2 vary=0 own joint=self
shiplap | Shiplap | w | paint | cs sc cl | 90 | 8 | piece=.14,3 gap=.004 bevel=.002 rough=.6 bump=.2 vary=0 turn=90 own joint=self
p_fans | Deco fans | w | p_fans | ad co | 118 | 10 | rough=.8 own ways=#17363a/#c9a55c/#e6cf98,#f3ead9/#2f5d50/#c08f3e,#f0d9cf/#9a4d42/#c9a55c,#1c1c1e/#d9b978/#8a7a58,#e9e6df/#8f9490/#4a5250 tile=1.0
p_arches | Little arches | w | p_arches | mc mo ab | 92 | 10 | rough=.85 own ways=#f0e8da/#b0603f/#dca14a,#e9e3d6/#5f7a66/#c9b98f,#2e3f4a/#d9c7a2/#b0603f,#f3efe8/#c9beb0/#9b8f80 tile=.75
p_botanic | Trailing leaves | w | p_botanic | co cs cl sc | 105 | 10 | rough=.88 own ways=#efe8dc/#8b9a7c/#c2a87c,#26352e/#8ea07f/#c8a96a,#f4efe6/#a9b3b8/#6f8088,#e8d8c8/#a86b4e/#5c4a3e tile=1.05
p_fern | Silver fern | w | p_fern | co sc mo cs | 112 | 10 | rough=.88 own ways=#1e2b28/#b9c4ba/#b9c4ba,#eef0ea/#6f8a72/#6f8a72,#e8e0d0/#b9a988/#b9a988,#243447/#a9b8c4/#a9b8c4 tile=1.0
p_atomic | Starburst | w | p_atomic | mc ad | 88 | 10 | rough=.85 own ways=#ece4d2/#2f5a62/#c96f3b,#1f3540/#d9c48f/#e08a4a,#d8a24a/#3a2c22/#f3ead6,#7fa39a/#f3ead6/#c65f3c tile=.8
p_ogee | Seventies ogee | w | p_ogee | mc ab | 96 | 10 | rough=.85 own ways=#efe4cd/#b8703c/#d9a24c,#e9e2d3/#4e6e62/#a9bba4,#2b2a33/#7c5a70/#c98f7c,#f2eee6/#c4b8a6/#9d907e tile=.8
p_sprig | Sprigs | w | p_sprig | sc cl cs | 84 | 10 | rough=.88 own ways=#f5f2ea/#5d6e62/#c98a6a,#dfe5df/#3f5a50/#f7f4ee,#f1ddd3/#8c5a50/#fbf6ef,#2d3b4a/#c3cdd3/#e6c78e tile=.6
p_stripe | Awning stripe | w | p_stripe | cs cl ad | 80 | 10 | rough=.85 own ways=#f6f3ec/#a9bcc8/#6f8fa3,#f6f3ec/#d8cbb4/#b8a47e,#f4efe6/#3d5a4e/#3d5a4e,#efe6da/#c98f7f/#8c4f42 tile=.62
p_damask | Damask | w | p_damask | cl ad | 135 | 10 | rough=.6 own ways=#d9d2c3/#efe9dd/#c2ab7a,#2c3b36/#4a5f56/#c2a35f,#6a2f33/#8d4a4a/#cfa75f,#c9d3d6/#e6ecec/#9fb0b6 tile=.72
p_brush | Brush marks | w | p_brush | ab co mo | 110 | 10 | rough=.88 own ways=#f2eee6/#3f4a4f/#c08a5c,#e6ddd0/#8d9b88/#d0a98a,#23262b/#c9c2b4/#b0603f,#f4f0ea/#c5b9aa/#8f8578 tile=1.2
p_lines | Drawn lines | w | p_lines | mi mo sc | 78 | 10 | rough=.88 own ways=#f1ece2/#b9ae9d/#7c7468,#3a3f3e/#6f7673/#a9b0ab,#e5dccb/#a08f74/#5f5342,#f5f4f0/#c9cbc8/#8d918e tile=.9
p_grid | Windowpane | w | p_grid | mi in mo sc | 76 | 10 | rough=.88 own ways=#f3f0e8/#3b3f3e/#b9b6ad,#2a3436/#9aa39e/#5b6664,#e9e2d2/#8b7a5e/#c9bda3,#dfe6e4/#5f7f7a/#a9bdb8 tile=.8
p_facets | Facets | w | p_facets | ab mo | 104 | 10 | rough=.7 own ways=#ece6dc/#c4b8a8/#8f8578,#dfe6e6/#7f9ca3/#33505a,#f1e0d2/#d08f6c/#7a3e33,#2b2f36/#4d5663/#c2a35f tile=1.3
p_flax | Harakeke | w | p_flax | co cs sc | 112 | 10 | rough=.88 own ways=#eeeadd/#6f8262/#a9713f,#22302b/#6a8069/#b58a4e,#e6e9e4/#9fb0a6/#6d837b,#f1e7d6/#c2a477/#8a6a45 tile=1.2
p_kowhai | Kowhai | w | p_kowhai | cl cs co | 122 | 10 | rough=.88 own ways=#eef0ea/#6d7f63/#dba92f,#24333c/#7d9080/#e3b53d,#f6f1e4/#8a8468/#d99c2b,#dfe5df/#4f6b5c/#f0d070 tile=.95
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
v_oak | Oak | j | oak | co sc mi mc cs | 260 | 0 | rough=1 veneer
v_pale | Pale oak | j | whiteoak | sc mi co cs | 270 | 0 | rough=1 veneer
v_walnut | Walnut | j | walnut | mc ad cl mo | 340 | 0 | rough=.9 veneer tint=#fcc488
v_ash | Ash | j | ash | sc mi | 240 | 0 | rough=1 veneer
v_smoked | Smoked oak | j | smoked | mo ad in cl | 300 | 0 | rough=1 veneer
v_black | Black oak | j | blackoak | mo ad in ab | 310 | 0 | rough=1 veneer
top_calacatta | Calacatta marble | c | calacatta | ad co mo cl | 980 | 0 | rough=.32
top_viola | Viola marble | c | viola | ad ab co | 1150 | 0 | rough=.32
top_marble | Soft white marble | c | marble | co cl cs | 760 | 0 | rough=.35
top_cream | Cream marble | c | cream | cl cs | 690 | 0 | rough=.35
top_noir | Black marble | c | noir | ad mo | 880 | 0 | rough=.28
top_verde | Forest green marble | c | verde | ad ab co | 960 | 0 | rough=.28
top_soap | Soapstone | c | soap | in cl mo | 720 | 0 | rough=.75
top_quartz | White quartz | c | quartz | mi mo sc co | 540 | 0 | rough=.4
top_granite | Speckled granite | c | granite | cl cs | 480 | 0 | rough=.35
top_travertine | Honed travertine | c | travertine | co mi cs | 640 | 0 | rough=.75
top_engineered | Engineered stone, any colour | c | paint | mi mo sc co | 430 | 0 | rough=.42 bump=.05 own
top_oak | Oak butcher block | c | oak | sc cs cl co | 390 | 1 | piece=.042,.7 gap=.0004 bevel=.0004 vary=.13 joint=#5b3d22 rough=.8 turn=90
top_walnut | Walnut butcher block | c | walnut | mc cl ad | 460 | 1 | piece=.042,.7 gap=.0004 bevel=.0004 vary=.13 joint=#2b1a10 rough=.75 tint=#fcc488 turn=90
top_steel | Stainless steel | c | paint | in mo | 620 | 0 | rough=.42 bump=.12 metal=1 tint=#76767a
glaze | Gloss | m | paint | mo | 0 | 0 | rough=.09 bump=0 own
metal | Metal | m | paint | mo | 0 | 0 | rough=.42 bump=0 metal=1 own
weatherboard | Painted weatherboard | x | weatherboard | cs cl sc | 140 | 8 | piece=.18,3 gap=.005 bevel=.012 turn=90 vary=0 rough=.7 own joint=self
cedar | Black-stained cedar | x | smoked | mo mi co in | 210 | 8 | piece=.14,3 gap=.006 bevel=.003 rough=1 tint=#4a4542 joint=#050505
render | Smooth render | x | plaster | mo mi co cs ad | 120 | 0 | rough=1 bump=.8 own
cedarnat | Oiled cedar | x | oak | mo co sc cs mc | 230 | 8 | piece=.135,3 gap=.006 bevel=.003 rough=1 tint=#b5764a joint=#1a0f08
boardbatten | Board and batten | x | weatherboard | cs cl sc co | 150 | 8 | piece=.3,3 gap=.012 bevel=.02 vary=0 rough=.75 own joint=self
steelroof | Corrugated steel | r | paint | mo co cs in sc mi | 95 | 7 | piece=.076,1 rough=.62 bump=.2 own
seamroof | Standing seam steel | r | paint | mo mi in co | 140 | 8 | piece=.42,9 gap=.012 bevel=.012 vary=0 rough=.6 bump=.2 own joint=self
tileroof | Concrete tiles | r | plaster | cl ad mc co | 110 | 5 | piece=.33,.32 gap=.012 bevel=.03 vary=.10 rough=1 own joint=self
shingleroof | Cedar shingles | r | smoked | cs cl sc | 165 | 5 | piece=.14,.19 gap=.006 bevel=.01 vary=.28 rough=1 tint=#a8907a joint=#120d09
deck | Timber deck | o | teakdeck | mi mo co sc cs mc cl in ab ad | 230 | 1 | piece=.14,3.6 gap=.006 bevel=.004 joint=#0c0a08 rough=1 vary=.13
grass | Lawn | o | lawn | mi mo co ad ab sc mc in cs cl | 12 | 0 | rough=1
deckdark | Dark-stained boards | yo | teakdeck | mo in mi co | 260 | 1 | piece=.14,3.6 gap=.006 bevel=.004 joint=#050505 rough=1 vary=.10 tint=#5a4a40
decksilver | Weathered boards | yo | teakdeck | cs sc co | 240 | 1 | piece=.14,3.6 gap=.006 bevel=.004 joint=#0c0a08 rough=1 vary=.12 tint=#c9c6bf desat=1
deckcedar | Cedar boards | yo | oak | sc co cs | 280 | 1 | piece=.14,3.6 gap=.005 bevel=.004 joint=#1a0f08 rough=1 vary=.14 tint=#c08a5a
bluestone | Bluestone | y | concrete | mo mi co cl | 190 | 5 | piece=.8,.4 gap=.005 bevel=.002 joint=#3c3f42 rough=1 vary=.08 tint=#8d9399
brickpave | Brick paving | y | paint | cl cs co | 130 | 2 | piece=.11,.22 gap=.005 bevel=.005 joint=#6d6258 rough=1.1 vary=.26 tint=#a35f45
pebble | Gravel | y | gravel | cs co cl | 45 | 0 | rough=1
soil | Soil | n | gravel | co | 10 | 0 | rough=1 tint=#4a3626
terra | Terracotta | y | plaster | cl cs co | 60 | 0 | rough=1 tint=#b8714e
poolblue | Blue mosaic | y | zellige | co cs mo | 190 | 4 | piece=.05,.05 gap=.003 bevel=.004 joint=#cfe0e2 rough=.3 vary=.22 tint=#7fc0d2
poolgreen | Green mosaic | y | zellige | co cs ab | 190 | 4 | piece=.05,.05 gap=.003 bevel=.004 joint=#a9c3b4 rough=.3 vary=.24 tint=#6fae96
poolsand | Sand mosaic | y | zellige | cs cl | 190 | 4 | piece=.05,.05 gap=.003 bevel=.004 joint=#e3d9c4 rough=.3 vary=.14 tint=#ddceb0
poolwhite | White mosaic | y | zellige | mi mo | 190 | 4 | piece=.05,.05 gap=.003 bevel=.004 joint=#d5dadb rough=.3 vary=.07 tint=#eef2f1
poolnight | Midnight mosaic | y | zellige | mo in ad | 210 | 4 | piece=.05,.05 gap=.003 bevel=.004 joint=#1d2a33 rough=.3 vary=.3 tint=#2c4a5c
paving | Large pavers | o | plaster | mo mi in co | 150 | 4 | piece=.9,.9 gap=.006 bevel=.002 joint=#5a5751 rough=1 tint=#b3aea4
"""
PAINT = """Alpine White #f2f0ea|Half Tea #e4dccb|Quarter Linen #ece5d8|Oat Milk #ddd0ba|Sheepskin #cfc2ac|Mushroom #b8a998|Putty #a89c8a|Warm Stone #8f8475|Clay Pot #b9795a|Terracotta #a85c3f|Rosehip #8c3f38|Blush #dcb9a8|Plaster Pink #cfa391|Apricot #dfa878|Mustard #c4953d|Butter #ead9a0|Sage #a3ab8f|Fern #6f7f5c|Olive #6b6a45|Bush Green #3c4a38|Forest #26352c|Pounamu #2f5a4c|Eucalypt #8fa79b|Duck Egg #b9cdc6|Sea Glass #a5c4c0|Lake #5e8790|Teal #1f5a5e|Harbour #3e5c76|Denim #5a708a|Midnight #1f2a3d|Ink #20242b|Lavender Grey #b3b0bd|Plum #55394b|Dove #c9c9c5|Pebble #a3a39e|Slate #62676b|Charcoal #3a3c3e|Black Sand #1f1f1f"""
def rows():
    out = []
    for l in ROWS.strip().split("\n"):
        p = [x.strip() for x in l.split("|")]; o = dict((w.partition("=")[0], w.partition("=")[2] or "1") for w in p[7].split())
        out.append(dict(key=p[0], name=p[1], use=p[2], set=p[3], styles=p[4].split(), price=int(p[5]), pattern=int(p[6]), o=o))
    return out
