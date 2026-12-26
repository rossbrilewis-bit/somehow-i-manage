"""The furniture in the game. One line each:
key | source id | name | kind | where it goes | styles | price NZ$ | options
Source: B0... is Amazon Berkeley Objects, anything else is a Poly Haven model.
Styles: mi minimalist, mo modern, co contemporary, ad art deco, ab abstract, sc scandinavian, mc mid-century, in industrial, cs coastal, cl classic.
Options: r = its main colour can be changed; f=<fabric> close-up weave; lamp=<low>-<high> the part (share of its height) that glows; lum=<lumens>; turn=<degrees>; sp = special product; h=<metres> scale to this height; w=<metres> scale to this width; node=<end of name> only those parts; pot=<planter id>,<width> stand it in this planter.
"""
ITEMS = """
sofa_dune | B07K94M78Y | Dune sofa | sofa | floor | mi mo co sc | 3490 | r f=boucle
sofa_petal | B07VLFWG25 | Petal velvet sofa | sofa | floor | mc co ad | 2890 | r f=velvet
sofa_astor | B07B4DBBPG | Astor channelled sofa | sofa | floor | ad co | 4250 | r f=velvet
sofa_fjord | B082QCW3NJ | Fjord tufted sofa | sofa | floor | sc mc | 2150 | r f=linen
sofa_saddle | B07PC1PDXG | Saddle leather sofa | sofa | floor | mc in mo | 3980 | r f=leather
sofa_block | B07JW72ZQ8 | Block low sofa | sofa | floor | mo mi in | 5200 | r f=leather
sofa_regent | B07P5LP2LQ | Regent chesterfield | sofa | floor | cl ad in | 4600 | r f=linen
sofa_harbour | B07HZ5PF5S | Harbour slipcover sofa | sofa | floor | cs cl | 2650 | r f=linen
sofa_corner | B07BW8MJR2 | Terrace corner sofa | sofa | floor | co mo cs | 5400 | r f=linen
sofa_lounge | B07JD7RFRN | Weekend deep sofa | sofa | floor | co cs cl | 3300 | r f=linen
chair_curl | B07QGSZ38G | Curl swivel chair | armchair | floor | mi mo co | 1450 | r f=boucle
chair_pod | B07QDL469L | Pod recliner | armchair | floor | mo mi co | 1890 | r f=linen
chair_beech | B075X4N3JH | Beech tub chair | armchair | floor | cl cs | 1250 | r f=linen
chair_sling | B07J2YB486 | Sling lounge chair | armchair | floor | co ad mc | 1380 | r f=velvet
chair_club | B082QDDJV9 | Little club chair | armchair | floor | mc in mo | 1190 | r f=leather
chair_garden | B075X4VWKK | Garden-room armchair | armchair | floor | cl cs | 1640 | r f=linen
chair_dansk | mid_century_lounge_chair | Dansk lounge chair | armchair | floor | mc sc | 2200 |
chair_wing | B07124WCJZ | Library wing chair | armchair | floor | cl | 1580 | r f=linen
pouf_velvet | B07B4G5SY7 | Grand buttoned ottoman | ottoman | floor | ad cl | 980 | r f=velvet
pouf_linen | B075X33SC6 | Linen cube pouf | ottoman | floor | sc cs mi co | 420 | r f=linen
pouf_ring | B082QCQ723 | Ring ottoman | ottoman | floor | mo co mi | 560 | r f=linen
pouf_drum | B07QHYD4N5 | Gilt band stool | ottoman | floor | ad co | 380 | r f=linen
bench_brass | B075QDV39B | Brass frame bench | ottoman | floor | ad co | 1150 | r f=linen
table_tray | B07QD9BBRW | Tray coffee table | coffee table | floor | sc mc cs | 890 |
table_hairpin | B072ZMVR53 | Hairpin coffee table | coffee table | floor | mc in | 540 |
table_lattice | B075Z8KXW7 | Lattice coffee table | coffee table | floor | cs cl | 1080 |
table_split | B07B7ND81Z | Marble and walnut coffee table | coffee table | floor | co mc mo | 1290 |
table_plinth | B07SNKJYZL | Low oak plinth | coffee table | floor | mi sc mo | 760 |
table_pebble | B07GDYVV9M | Pebble coffee table | coffee table | floor | mc sc ab | 620 |
table_trestle | B075Z6SHD3 | Trestle coffee table | coffee table | floor | cl cs | 1180 |
table_round | coffee_table_round_01 | Round slatted table | coffee table | floor | sc mi | 690 |
side_three | B072ZKPK7J | Three-leg side table | side table | floor | mi sc mo | 240 |
side_cross | B075Z8FV7N | Cross-base side table | side table | floor | in co | 390 |
side_nest | B07B7J8CGH | Nest of two tables | side table | floor | mi mo ad | 450 |
side_ceramic | B07MBFDHRY | Pierced ceramic stool | side table | floor | cs cl ab | 290 | r
side_branch | B072ZMK68Y | Branch side table | side table | floor | in ab mo | 260 |
side_cabinet | B071FJR46L | Dark oak side cabinet | side table | floor | co mo | 620 |
media_walnut | B07B7DPKRJ | Walnut media unit | storage | floor | mc | 980 |
media_long | B072ZRPFJL | Long media unit | storage | floor | sc co | 1150 |
media_glass | B072ZMT5SD | Glass and steel media unit | storage | floor | mo in mi | 1240 |
board_arc | B07B79WSKT | Arc sideboard | storage | floor | mc | 1790 |
board_scandi | B07H8NZH9P | Fjell sideboard | storage | floor | sc mi | 1450 |
board_two | B075X2PC3L | Two-tone dresser | storage | floor | mc ad co | 1690 |
board_wave | B07HSL4TS1 | Pearl relief chest | storage | floor | ad co ab | 1380 |
board_facet | B07HSH4WFB | Facet chest | storage | floor | ad ab co | 1460 |
shelf_steel | B07QC876WJ | Steel and oak shelves | storage | floor | in co | 890 |
shelf_tower | B074KKXLK1 | Oak tower | storage | floor | co mo | 1090 |
shelf_ladder | B075Z7SQND | A-frame shelves | storage | floor | in ab sc | 780 |
shelf_tall | B07HSCNKCT | Asymmetric bookcase | storage | floor | sc mc ab | 1320 |
shelf_brass | B07HSJX4S6 | Brass wall shelves | shelf | wall | ad co | 360 |
shelf_halo | B07HSJYKXY | Halo wall shelf | shelf | wall | co ab in | 280 |
dine_ash | B075Z9QB8P | Longroom dining table | dining | floor | in co sc | 1980 |
dine_round | B07B87J7L3 | Round walnut table | dining | floor | mc sc | 1240 |
dine_steel | B075YP4WYT | Angled steel dining table | dining | floor | mo in co | 1890 |
seat_wishbone | B07QJ1X2QB | Wishbone chair | dining | floor | sc mc mi | 520 |
seat_teak | B0857JQ3BZ | Woven teak chair | dining | floor | mc sc cs | 480 |
seat_scallop | B07HSF9ZBC | Scallop velvet chair | dining | floor | ad co | 420 | r f=velvet
seat_tub | B075DN73KR | Channel tub chair | dining | floor | sc co mc | 390 | r f=velvet
lamp_arc | B073755HVS | Arc floor lamp | lamp | floor | mo co mc | 640 | lamp=0.75-1 lum=1500
lamp_moon | B082XMFBY2 | Moon floor lamp | lamp | floor | ad mi co | 520 | lamp=0.86-1 lum=900 globe
lamp_tripod | B073P2CP5G | Tripod floor lamp | lamp | floor | mc sc | 460 | lamp=0.76-1 lum=1300
lamp_reader | B07374SBFL | Reading lamp | lamp | floor | mo in | 330 | lamp=0.88-1 lum=600 down
lamp_stone | B073755HVV | Stone table lamp | lamp | top | co cs sc | 210 | lamp=0.52-1 lum=700
lamp_marble | B075X2YJGK | Marble and brass lamp | lamp | top | ad co | 280 | lamp=0.48-1 lum=700
lamp_celadon | B0824FRXYG | Celadon table lamp | lamp | top | cs cl | 230 | lamp=0.5-1 lum=700
lamp_globe | B0825F3GC7 | Globe desk lamp | lamp | top | mo ad mc | 190 | lamp=0.4-0.86 lum=500 globe
lamp_facet | B07374SBFM | Concrete facet lamp | lamp | top | in ab mo | 180 | lamp=0.5-1 lum=700
lamp_link | B07B4YVX7P | Link table lamp | lamp | top | ad co | 260 | lamp=0.58-1 lum=700
pend_drum | B08B8TV5PR | Linen drum pendant | light | ceil | co cs cl sc | 290 | lamp=0-0.17 lum=1400
pend_cloud | B07376VCCS | Five-globe pendant | light | ceil | ad mc co | 780 | lamp=0-0.42 lum=2200 globe
pend_wicker | B082JH9VVD | Woven sphere pendant | light | ceil | cs sc | 420 | lamp=0-0.47 lum=1300 bulb cap=30000 err=.0016 cord=0.36-0.88-0.9
pend_twine | B082JH6PRL | Rattan globe pendant | light | ceil | cs sc co | 390 | lamp=0-0.47 lum=1300 bulb cap=30000 err=.0009 cord=0.36-0.88-0.9
pend_basket | B082JHJKGM | Woven bell pendant | light | ceil | cs sc cl | 360 | lamp=0-0.47 lum=1300 bulb cap=30000 err=.0022 cord=0.36-0.88-0.9
pend_dome | B082JH9VVL | Black dome pendant | light | ceil | in mo sc mi | 260 | lum=1500 bulb
pend_copper | B0716WM8TJ | Copper bowl pendant | light | ceil | in co | 390 | lum=1500 bulb
pend_brass | B07DTLWMPR | Brass globe chandelier | light | ceil | ad mc | 1250 | lamp=0-0.32 lum=2600 globe
wall_swing | B07HK3HJQK | Swing-arm wall light | light | wall | mc in mo | 220 | lum=500 bulb
rug_moor | B075Z9MQRC | Moorland tufted rug | rug | rug | sc co ab | 890 |
rug_ivory | B075Z9THYG | Ivory herringbone rug | rug | rug | mi cs sc | 1250 |
rug_persian | B075Z9CXYZ | Faded medallion rug | rug | rug | cl | 1480 |
rug_shard | B07QD6Z8SM | Shard rug | rug | rug | ab mo | 920 |
rug_tide | B07HSMHMYS | Tideline rug | rug | rug | cs ab co | 860 |
rug_line | B07HSL74YS | Fracture line rug | rug | rug | mo mi ab | 1390 |
rug_stripe | B075Z9QRRZ | Ticking stripe rug | rug | rug | cs sc | 990 |
rug_round | B07QB8JVDK | Round coral rug | rug | rug | cs cl | 640 |
rug_slate | B07QB8KFTN | Midnight weave rug | rug | rug | ad mo cl | 1290 |
rug_tri | B07HSH1VF6 | Prism rug | rug | rug | mo ab in | 1340 |
rug_jute | B075TZK7X2 | Jute herringbone rug | rug | rug | cs in cl sc | 980 |
art_gold | B075HRFFTG | Drift, gilt on canvas | art | wall | ab ad co | 420 |
art_ink | B073P1H6CG | Ink forms | art | wall | ab mi mo | 260 |
art_agate | B073P1KFX5 | Blue agate | art | wall | co cs ab | 240 |
art_dusk | B07HSLTFY6 | Pink horizon | art | wall | cs co ab | 320 |
art_slope | B07HSMVFLG | White slope | art | wall | ab co mo | 380 |
art_flower | B073P1LPHH | White tulips | art | wall | cl | 220 |
art_jetty | B075YLTFH9 | Still jetty, framed | art | wall | mi sc cs | 190 |
art_forest | B07HSM7RHS | Fog over firs | art | wall | sc mo co | 340 |
art_color | B073P19T9D | Colour field | art | wall | ab mc | 460 |
art_teal | B073P58BYS | Gilt fracture | art | wall | ad ab | 360 |
art_fern | B073P1CJKL | Pressed fern | art | wall | cl cs sc | 160 |
art_peak | B075YLTF2M | Paper peaks | art | wall | sc mi mc | 180 |
art_deco | B073P1HYBL | Gilded mosaic | art | wall | ad cl | 230 |
art_palm | B073P5FLXM | Green leaves, framed | art | wall | cs co | 250 |
art_sea | B07HSMQVLP | Evening swell | art | wall | cs ab | 390 |
mir_round | B084HV148L | Brass round mirror | mirror | wall | ad co mc | 320 |
mir_arch | B073WHKXD4 | Arched mirror | mirror | wall | cl in co | 290 |
mir_deco | B073WHB42L | Gilt frame mirror | mirror | wall | ad | 410 |
mir_steel | B07RRR2NDD | Slim black mirror | mirror | wall | mo mi in | 240 |
mir_wood | B073WJ2J8P | Timber mirror | mirror | wall | cs sc cl | 310 |
cush_green | B07JXDPKGC | Pintuck velvet cushion | cushion | top | ad co | 75 | r
cush_stripe | B07JLZJ94P | Ticking cushion | cushion | top | cs sc cl | 60 |
cush_geo | B07JL5PT1J | Diamond cushion | cushion | top | mo ab ad | 65 |
cush_round | B07JL5PNGZ | Round velvet cushion | cushion | top | mc co ad | 70 | r
cush_linen | B07JLSSYTG | Natural linen cushion | cushion | top | mi sc cs co | 60 |
cush_navy | B079V3WDY9 | Indigo stitched cushion | cushion | top | cs in | 70 |
cush_knit | B07JKJSRQG | Tassel cushion | cushion | top | sc ab | 85 |
cush_floral | B07M6PJ4LX | Bramble cushion | cushion | top | cl cs | 75 |
cush_silk | B079V39VFW | Champagne silk cushion | cushion | top | ad co cl | 90 | r
vase_facet | B075HR7DM7 | Folded white vase | decor | top | mi mo sc | 65 | r
vase_ridge | B075HXLWTN | Ridged vase | decor | top | mi sc ab | 80 | r
vase_teal | B078JJDPR2 | Drip glaze vase | decor | top | co cs ab | 95 |
vase_amber | B07B8VJBCL | Amber glaze vase | decor | top | mc cl | 90 |
vase_weave | B075HR4ZDB | Lattice vase | decor | top | cs cl | 85 |
vase_dot | B07JM6GHC8 | Hand-painted bottle vase | decor | top | sc cs | 75 |
vase_black | B07QD6ZV9Q | Black taper vase | decor | top | mi mo in | 55 |
vase_drop | B0842L2D5N | Brushstroke vase | decor | top | ab mo | 70 |
bowl_grey | B075HWDSDK | Studio bowl | decor | top | mi sc cs | 60 |
jar_lid | B075HWTX4Z | Lidded jar | decor | top | mi sc | 55 |
candle_wood | B075HX7JB2 | Turned candlestick | decor | top | cl cs | 45 |
clock_black | B07B8PXMRT | Gilt numeral clock | decor | wall | ad mo co | 120 |
books_set | book_encyclopedia_set_01 | Cloth-bound books | decor | top | cl in | 110 |
goblets | brass_goblets | Brass goblets | decor | top | ad cl | 130 | node=goblet_01
candles | brass_candleholders | Brass candleholders | decor | top | ad cl | 150 | node=holder_02
tea_set | tea_set_01 | Tea set | decor | top | cl cs | 120 |
chess | chess_set | Chess set | decor | top | cl mc | 240 |
bust | marble_bust_01 | Marble bust | decor | top | cl ad | 890 | sp
whale | bronze_whale_statue | Bronze whale | decor | top | cs ab | 1450 | sp
horse | horse_statue_01 | Bronze horse | decor | top | cl ad | 980 | sp
clock_tall | vintage_grandfather_clock_01 | Longcase clock | decor | floor | cl | 5200 | sp
record | ClassicConsole_01 | Carved console | storage | floor | cl ad | 3900 | sp
ukulele | Ukulele_01 | Ukulele | decor | top | cs | 140 |
plant_palm | pachira_aquatica_01 | Money tree | plant | floor | co mo cs sc | 220 | node=_d pot=B07QF8RJZN,0.42
plant_pot_a | potted_plant_01 | Potted dracaena | plant | floor | co mo mc | 160 |
plant_pot_b | potted_plant_02 | Potted bush | plant | top | sc cl cs | 65 |
plant_pot_c | potted_plant_04 | Little succulent | plant | top | mi sc mo in | 35 |
plant_calathea | calathea_orbifolia_01 | Calathea | plant | top | co ab ad | 90 | node=_01_a pot=B07QB8L1WK,0.2
plant_anthurium | anthurium_botany_01 | Anthurium | plant | top | mc ad co | 85 | node=botany_01_c pot=B0842LHLXB,0.19
stool_open | B07TYTP8SG | Open-back velvet stool | stool | floor | ad co mc | 420 | r f=velvet
stool_channel | B085693MWK | Channelled leather stool | stool | floor | in mo mc | 460 | r f=leather
stool_wishbone | B0857JM2Q3 | Black wishbone stool | stool | floor | sc mc mi | 540 |
stool_wishbone_oak | B0857JWWWS | Wishbone stool | stool | floor | sc mc cs | 540 |
stool_perch | B075YPTF1L | Oak and steel perch | stool | floor | in mi mo | 260 |
stool_swoop | B07QBQF7SK | Swoop stool | stool | floor | mc sc mo | 280 |
stool_spindle | B07QFRSCBV | Spindle-back stool | stool | floor | cl sc cs | 340 |
stool_swivel | B075YQ8QKT | Swivel tub stool | stool | floor | mc co ab | 480 | r f=linen
stool_saddle | B07B7B94GH | Saddle stool | stool | floor | cs cl | 190 |
stool_nail | B075YQXR7T | Studded saddle stool | stool | floor | cl | 290 |
stool_hairpin | B07B8445BB | Hairpin stool | stool | floor | in mc | 180 |
ck_canister | B07MF1NJ7Q | Stoneware canister | cookware | top | cs cl sc | 45 |
ck_canister_red | B07ML7J5D2 | Lidded crock | cookware | top | cl cs | 55 |
ck_slate | B078JMXRGC | Slate serving board | cookware | top | mo in co | 85 |
ck_tray | B07B8NV9TK | Gilt round tray | cookware | top | ad co | 120 |
ck_board | wooden_cutting_board | Chopping board | cookware | top | sc co cs cl | 60 |
ck_bowl | wooden_bowl_01 | Turned wooden bowl | cookware | top | sc cs co | 90 |
ck_bowl_small | wooden_bowl_02 | Small wooden bowl | cookware | top | sc cs mi | 45 |
ck_spoon | wooden_spoon | Wooden spoon | cookware | top | sc cl | 15 |
ck_pan | brass_pan_01 | Copper pan | cookware | top | cl in | 180 |
ck_pot | brass_pot_01 | Copper stockpot | cookware | top | cl in | 240 |
ck_pot_low | brass_pot_02 | Copper casserole | cookware | top | cl in | 220 |
ck_enamel | pot_enamel_01 | Enamel pot | cookware | top | cs cl | 110 |
ck_jug | jug_01 | Pottery jug | cookware | top | cl cs | 70 |
ck_wine | wine_bottles_01 | Wine bottles | cookware | top | co cl | 95 |
ck_apple | food_apple_01 | Apple | cookware | top | co cl cs sc | 1 |
ck_lemon | lemon | Lemon | cookware | top | co cl cs sc | 1 |
ck_lime | food_lime_01 | Lime | cookware | top | co cs | 1 |
ck_pear | food_pears_asian_01 | Nashi pears | cookware | top | co cl | 4 |
ck_avocado | food_avocado_01 | Avocado | cookware | top | co cs | 2 |
ck_pomegranate | food_pomegranate_01 | Pomegranate | cookware | top | co ab | 4 |
ck_bananas | bananas | Bananas | cookware | top | co cs | 4 | keep=0.72-1.0 w=.21
ck_croissant | croissant | Croissant | cookware | top | cl | 6 |
ck_cake | carrot_cake | Carrot cake | cookware | top | cl cs | 38 |
ck_basket | wicker_basket_01 | Wicker basket | cookware | floor | cs cl | 80 |
bed_channel | B075QGD5HS | Emerald channel bed | bed | floor | ad co ab | 2890 | r f=velvet
bed_linden | B07B4YXNR3 | Linden upholstered bed | bed | floor | sc mc mi co | 2290 | r f=linen
bed_panel | B075X2LMTC | Walnut and linen bed | bed | floor | mc sc | 2590 |
bed_chevron | B07B4Y45S1 | Chevron timber bed | bed | floor | mc co in | 2480 |
bed_brass | B075QDV397 | Brass spindle bed | bed | floor | ad cl co | 1890 |
bed_spindle | B07B4YXWJP | Black spindle bed | bed | floor | mo in sc | 1590 |
bed_oak | B075YZPMWK | Low oak platform bed | bed | floor | mi mo sc | 2150 |
bed_button | B07B4ZPGWC | Buttoned linen bed | bed | floor | cl cs | 2690 | r f=linen
bed_wing | B075QDMWTL | Winged buttoned bed | bed | floor | cl co | 3150 | r f=linen
bed_loft | B07B4Z7MP3 | Iron bed | bed | floor | in cl | 1490 |
bed_slat | B07B4VXWTY | Slatted walnut bed | bed | floor | mc cs | 1980 |
bed_arch | B07HSM1W45 | Arched shutter bed | bed | floor | cs cl | 2380 |
bed_navy | B07B4W2MD8 | Navy platform bed | bed | floor | mo co mc | 2090 | r f=velvet
night_walnut | B07B4W2FFY | Walnut bedside table | bedside | floor | mc | 420 |
night_navy | B07B4SBZJJ | Navy bedside chest | bedside | floor | cl ad | 520 |
night_curve | B072ZMHBKQ | Two-tone bedside table | bedside | floor | sc mc mi | 360 |
night_ash | B07HSH278Q | Ash bedside drawers | bedside | floor | sc cs | 390 |
night_relief | B07B4Y45RJ | Pearl relief bedside | bedside | floor | ad ab co | 460 |
night_dark | B07177355J | Dark oak bedside | bedside | floor | mo co | 480 |
night_steel | B075Z8GZ9X | Steel-framed bedside | bedside | floor | in co | 450 |
night_white | B07QD6TXWS | White and oak bedside | bedside | floor | sc mi mo | 290 |
night_glass | B072ZK885L | Glass and walnut bedside | bedside | floor | mo co mi | 410 |
chest_steel | B075YZ16V7 | Six-drawer chest on steel | dresser | floor | in mc | 1690 |
chest_dark | B071FJR479 | Dark oak chest | dresser | floor | mo co | 1580 |
chest_oak | B071P9WJBT | Oak six-drawer chest | dresser | floor | cl cs | 1490 |
chest_ash | B07HSHYZKN | Ash four-drawer chest | dresser | floor | sc cs mi | 1180 |
chest_navy | B07B4VXZZC | Navy ring-pull chest | dresser | floor | cl ad | 1390 |
chest_carved | B07FK1HLZ4 | Limed chest | dresser | floor | cl cs | 1650 |
chest_white | B077NZFT6C | White campaign chest | dresser | floor | co ad cs | 1290 |
chest_tall | B075YZYJQN | Tall oak chest | dresser | floor | in co | 1260 |
desk_mid | B07QF9Y6Z9 | Tapered desk | desk | floor | mc sc | 690 |
desk_brass | B07B7DL32P | Brass-tipped writing desk | desk | floor | ad mc cl | 1290 |
desk_white | B075Z7HQK5 | White trestle desk | desk | floor | mo sc | 720 |
desk_wing | B075ZBVZST | Raised-edge desk | desk | floor | sc mc | 780 |
desk_loft | B07TP5MKP3 | Steel and oak desk | desk | floor | in mo | 640 |
chair_desk | B076MZTKK6 | Leather desk chair | desk | floor | in mc mo | 480 |
bed_bench | B07B4SC9RP | End-of-bed bench | ottoman | floor | co cl | 520 | r f=linen
rail_clothes | B07TTYCKJS | Clothes rail | dresser | floor | sc mi | 190 |
clock_alarm | alarm_clock_01 | Alarm clock | decor | top | mc cl | 45 |
duck | rubber_duck_toy | Rubber duck | decor | top | ab cs | 9 | h=.09
car_cover | covered_car | Car under a cover | garage | floor | mo co mi | 1 |
tool_chest | metal_tool_chest | Tool chest | garage | floor | in | 680 |
box_card | cardboard_box_01 | Cardboard box | garage | floor | in | 4 |
basket_two | wicker_basket_02 | Lidded wicker basket | laundry | floor | cs cl sc | 95 |
tv | Television_01 | Old television | tech | floor | mc | 260 |
"""
FABRIC = dict(boucle="wool_boucle", velvet="velour_velvet", linen="rough_linen", leather="fabric_leather_02")

def items():
    for l in ITEMS.strip().split("\n"):
        p = [x.strip() for x in l.split("|")]
        o = {}
        for w in (p[7] if len(p) > 7 else "").split():
            k, _, v = w.partition("="); o[k] = v or True
        yield dict(key=p[0], src=p[1], name=p[2], kind=p[3], place=p[4], styles=p[5].split(), price=int(p[6]), o=o)
if __name__ == "__main__":
    import json, difflib
    L = list(items()); print(len(L)); ids = {e["id"]: e for e in json.load(open("/srv/abo/idx.json"))}; ph = json.load(open("/tmp/phm.json"))
    for e in L:
        if e["src"] not in ids and e["src"] not in ph: print("no", e["key"], e["src"], difflib.get_close_matches(e["src"], ids if e["src"].startswith("B0") else ph, 3, .75))
