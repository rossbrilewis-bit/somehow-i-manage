"""guns.py [id ...]: models the rifles, bakes colour / normal / roughness-metal into one atlas each.
Model space: x forward (muzzle), z up, y left, trigger at the origin. Exported with muzzle to -Z, y up."""
import bpy, bmesh, sys, os, math, json, numpy as np
from mathutils import Vector, Matrix
from PIL import Image
C = os.environ.get('CB_CACHE', '/tmp/claude-0/s/315556621083/scratchpad'); O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'a', 'guns'); os.makedirs(O, exist_ok=True); TX = C + '/ph/tex/'
MATS = {}; PART = 'body'; OBJ = []
def mat(key, col, rough, metal, tex=None, scale=6, wear=0.0, grain=.25, bump=.25):
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; L.new(tc.outputs['Object'], mp.inputs[0])
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 40; n1.inputs['Detail'].default_value = 6; L.new(tc.outputs['Object'], n1.inputs['Vector'])
    rgb = N.new('ShaderNodeRGB'); rgb.outputs[0].default_value = (*col, 1); c = rgb.outputs[0]
    if tex:
        t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TX}{tex}/d.jpg'); t.projection = 'BOX'; t.projection_blend = .2; L.new(mp.outputs[0], t.inputs[0]); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L.new(t.outputs[0], mx.inputs[6]); L.new(c, mx.inputs[7]); c = mx.outputs[2]
    # dust and rubbed edges
    v = N.new('ShaderNodeMix'); v.data_type = 'RGBA'; v.blend_type = 'MULTIPLY'; v.inputs[0].default_value = grain * 2; cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .3; cr.color_ramp.elements[0].color = (.55, .55, .55, 1); cr.color_ramp.elements[1].position = .7; L.new(n1.outputs[0], cr.inputs[0]); L.new(c, v.inputs[6]); L.new(cr.outputs[0], v.inputs[7]); c = v.outputs[2]
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .025; ao.samples = 4; a2 = N.new('ShaderNodeMix'); a2.data_type = 'RGBA'; a2.blend_type = 'MULTIPLY'; a2.inputs[0].default_value = .85; L.new(c, a2.inputs[6]); L.new(ao.outputs[0], a2.inputs[7]); c = a2.outputs[2]
    bv = N.new('ShaderNodeBevel'); bv.inputs['Radius'].default_value = .0022; bv.samples = 4; g = N.new('ShaderNodeNewGeometry'); dt = N.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; L.new(bv.outputs[0], dt.inputs[0]); L.new(g.outputs['Normal'], dt.inputs[1]); ed = N.new('ShaderNodeMapRange'); ed.inputs[1].default_value = .995; ed.inputs[2].default_value = .90; L.new(dt.outputs['Value'], ed.inputs[0]); w = N.new('ShaderNodeMath'); w.operation = 'MULTIPLY'; L.new(ed.outputs[0], w.inputs[0]); wm = N.new('ShaderNodeMath'); wm.operation = 'MULTIPLY'; wm.inputs[1].default_value = wear * 1.6; L.new(n1.outputs[0], wm.inputs[0]); L.new(wm.outputs[0], w.inputs[1])
    e = N.new('ShaderNodeMix'); e.data_type = 'RGBA'; L.new(w.outputs[0], e.inputs[0]); L.new(c, e.inputs[6]); e.inputs[7].default_value = (.42, .41, .4, 1) if metal > .3 else (*[min(1, x * 2.2 + .06) for x in col], 1); L.new(e.outputs[2], b.inputs['Base Color'])
    r = N.new('ShaderNodeMapRange'); r.inputs[3].default_value = max(.05, rough - .12); r.inputs[4].default_value = min(1, rough + .12); L.new(n1.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Roughness']); b.inputs['Metallic'].default_value = metal
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 900 if not tex else 300; L.new(tc.outputs['Object'], n2.inputs['Vector']); bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .0004; L.new(n2.outputs[0], bu.inputs['Height']); L.new(bv.outputs[0], bu.inputs['Normal']); L.new(bu.outputs[0], b.inputs['Normal']); m['metal'] = metal; MATS[key] = m
def fin(ob, m, bev=0, seg=2, smooth=True):
    ob.data.materials.append(MATS[m]); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; [o.select_set(o == ob) for o in bpy.data.objects]
    if bev: d = ob.modifiers.new('b', 'BEVEL'); d.width = bev; d.segments = seg; d.limit_method = 'ANGLE'; d.angle_limit = .7; bpy.ops.object.modifier_apply(modifier='b')
    if smooth: bpy.ops.object.shade_smooth_by_angle(angle=.7)
    ob['part'] = PART; OBJ.append(ob); return ob
def mesh(vs, fs): me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in vs], [], fs); me.validate(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return bpy.data.objects.new('m', me)
def prof(pts, w, m, bev=.004, y=0, seg=2, w1=None):
    """side outline (x, z) given thickness w"""
    n = len(pts); h = w / 2; vs = [(x, y - h, z) for x, z in pts] + [(x, y + h, z) for x, z in pts]; return fin(mesh(vs, [list(range(n)), list(range(n, 2 * n))[::-1], *[(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]]), m, bev, seg)
def box(x0, x1, y0, y1, z0, z1, m, bev=.002): return prof([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y1 - y0, m, bev, (y0 + y1) / 2)
def lathe(ps, m, z=0, y=0, n=20, axis='x', at=(0, 0, 0)):
    """ps: (x, r) along the axis"""
    vs, fs = [], []
    for x, r in ps:
        for i in range(n): a = 2 * math.pi * i / n; vs.append((x, r * math.cos(a), r * math.sin(a)))
    for j in range(len(ps) - 1): fs += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    fs += [list(range(n))[::-1], [(len(ps) - 1) * n + i for i in range(n)]]; o = mesh(vs, fs); R = {'x': Matrix.Identity(4), 'y': Matrix.Rotation(math.pi / 2, 4, 'Z'), 'z': Matrix.Rotation(-math.pi / 2, 4, 'Y')}[axis]; o.data.transform(Matrix.Translation((at[0], at[1] + y, at[2] + z)) @ R); return fin(o, m)
def rail(x0, x1, z, m='metal', w=.021):
    box(x0, x1, -w / 2 + .003, w / 2 - .003, z, z + .004, m, 0); n = int((x1 - x0) / .010)
    for i in range(n): a = x0 + i * (x1 - x0) / n; box(a, a + .0055, -w / 2, w / 2, z + .004, z + .0085, m, .0012)
def scope(x, z, L=.33, obj=.028, tube=.0165, mount=None, big=False):
    global PART; P0 = PART; PART = 'scope'; a, b = x - L / 2, x + L / 2
    lathe([(a, .021), (a + .004, .0225), (a + .035, .0225), (a + .04, .0205), (a + .075, .0205), (a + .085, tube), (b - .10, tube), (b - .055, obj), (b - .004, obj), (b, obj - .001), (b, obj - .004), (b - .012, obj - .004)], 'optic', z, n=28); lathe([(a + .003, .0185), (a + .0035, .0185)], 'lens', z, n=24); lathe([(a - .0005, .0205), (a + .0035, .0185)], 'optic', z, n=24); lathe([(b - .0118, obj - .004), (b - .0112, obj - .004)], 'lens', z, n=28)
    lathe([(0, .012), (.012, .012), (.013, .0135), (.026, .0135), (.027, .011)], 'optic', axis='z', at=(x + .005, 0, z + tube * .8), n=18); lathe([(0, .012), (.010, .012), (.011, .013), (.022, .013), (.023, .011)], 'optic', axis='y', at=(x + .005, tube * .8, z), n=18)
    lathe([(a + .05, .0225), (a + .052, .0232), (a + .062, .0232), (a + .064, .0225)], 'optic', z, n=28)
    for s in (-.055, .06): lathe([(x + s - .011, tube + .0045), (x + s + .011, tube + .0045)], 'metal', z, n=20); box(x + s - .010, x + s + .010, -.011, .011, mount or z - .045, z - tube * .6, 'metal', .0015); lathe([(0, .003), (.03, .003)], 'steel', axis='y', at=(x + s, -.015, (mount or z - .045) + .006), n=8)
    PART = P0
def barrel(x0, x1, r0, r1, z, m='steel', flute=False, thread=True):
    lathe([(x0, r0 * 1.25), (x0 + .05, r0 * 1.2), (x0 + .09, r0), (x1, r1), (x1 + .002, r1 * .9), (x1 + .002, .0045), (x1 - .02, .0042)], m, z, n=20)
    if flute:
        for i in range(6): a = i * math.pi / 3; box(x0 + .16, x1 - .08, r0 * .93 * math.cos(a) - .0016, r0 * .93 * math.cos(a) + .0016, z + r0 * .93 * math.sin(a) - .0016, z + r0 * .93 * math.sin(a) + .0016, 'black', 0)
def brake(x, r, L, z, m='metal', ports=3):
    lathe([(x, r * .85), (x + .006, r), (x + L - .003, r), (x + L, r * .92), (x + L, .006), (x + L - .02, .0055)], m, z, n=16)
    for i in range(ports): a = x + L * (.25 + .6 * i / max(1, ports)); box(a, a + L * .10, -r * 1.02, r * 1.02, z - r * .45, z + r * .45, 'black', 0)
def suppressor(x, z, r=.021, L=.2):
    global PART; P0 = PART; PART = 'sup'; lathe([(x - .02, r * .7), (x - .01, r * .95), (x, r), (x + L - .02, r), (x + L - .012, r * .92), (x + L, r * .9), (x + L, .006), (x + L - .03, .006)], 'black2', z, n=22); [lathe([(x + k - .0015, r * 1.015), (x + k + .0015, r * 1.015)], 'metal', z, n=22) for k in (.03, .036, .042)]; PART = P0
def bolt(x, z, side=-1, L=.055, m='steel'):
    global PART; P0 = PART; PART = 'bolt'; lathe([(x - .035, .008), (x - .03, .0125), (x, .0125), (x + .10, .0095)], m, z, n=16); a = Vector((x - .008, side * .012, z)); b = Vector((x - .022, side * (.012 + L), z - L * .55)); d = (b - a); o = mesh(*tubeg(a, b, .0042, .0036)); fin(o, m); 
    s = bpy.data.meshes.new('s'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=.0105); bm.to_mesh(s); bm.free(); o = bpy.data.objects.new('s', s); s.transform(Matrix.Translation(b)); fin(o, 'black2'); PART = P0
def tubeg(a, b, r0, r1, n=10):
    d = (b - a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u); vs = [p + r * (u * math.cos(2 * math.pi * i / n) + v * math.sin(2 * math.pi * i / n)) for p, r in ((a, r0), (b, r1)) for i in range(n)]; return vs, [*[(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], list(range(n))[::-1], list(range(n, 2 * n))]
def tube(a, b, r, m, r1=None): return fin(mesh(*tubeg(Vector(a), Vector(b), r, r1 or r)), m)
def guard(x0, x1, z0, z1, m='metal', w=.012):
    t = .003; P = [(x1, z0), (x1 - .004, z1 + .006), (x1 - .012, z1), (x0 + .012, z1), (x0 + .003, z1 + .007), (x0, z0)]
    for p, q in zip(P, P[1:]): d = Vector((q[0] - p[0], 0, q[1] - p[1])); n = Vector((-d.z, 0, d.x)).normalized() * t; prof([p, q, (q[0] + n.x, q[1] + n.z), (p[0] + n.x, p[1] + n.z)], w, m, .0008)
    x = (x0 + x1) / 2 + .006; prof([(x + .003, z0), (x + .001, z0 - .010), (x + .006, z0 - .022), (x + .002, z0 - .022), (x - .004, z0 - .010), (x - .003, z0)], .006, 'steel', .001)
def mag(x0, x1, z0, z1, w, m='metal', lean=.0):
    global PART; P0 = PART; PART = 'mag'; prof([(x0, z1), (x1, z1), (x1 + lean, z0 + .004), (x0 + lean, z0)], w, m, .003); prof([(x0 + lean - .003, z0 + .004), (x1 + lean + .003, z0 + .008), (x1 + lean + .003, z0), (x0 + lean - .003, z0 - .004)], w + .005, 'black2', .002)
    for k in (.3, .5, .7): z = z0 + (z1 - z0) * k; box(x0 + lean * (1 - k) + .004, x1 + lean * (1 - k) - .004, -w / 2 - .0012, w / 2 + .0012, z - .0015, z + .0015, m, 0)
    PART = P0
def bipod(x, z, L=.2, fold=True, m='metal'):
    box(x - .018, x + .018, -.018, .018, z - .018, z, m, .003)
    for s in (-1, 1): a = (x, s * .016, z - .012); b = (x + L, s * .022, z - .02) if fold else (x + .03, s * .11, z - L); tube(a, b, .006, m); tube((a[0] + (b[0] - a[0]) * .5, a[1] + (b[1] - a[1]) * .5, a[2] + (b[2] - a[2]) * .5), b, .0075, 'black2'); tube(b, (b[0] + .018, b[1], b[2] - .004), .009, 'rubber')
def grip(x, z, m='poly', w=.030, L=.095): prof([(x + .016, z), (x + .010, z - .03), (x - .002, z - L + .006), (x - .010, z - L), (x - .040, z - L + .004), (x - .044, z - L + .016), (x - .034, z - .045), (x - .034, z - .018), (x - .044, z)], w, m, .009, seg=3); [box(x - .034 + k * -.0, x - .004, -w / 2 - .0008, w / 2 + .0008, z - .045 - k * .008, z - .042 - k * .008, 'black2', 0) for k in range(5)]

def ranger():  # classic bolt gun, walnut
    prof([(-.415, -.012), (-.30, .002), (-.20, .000), (-.135, -.010), (-.085, -.004), (-.06, .014), (.36, .016), (.378, .008), (.374, -.010), (.34, -.021), (.16, -.034), (.06, -.040), (.0, -.041), (-.045, -.046), (-.070, -.064), (-.098, -.084), (-.128, -.084), (-.150, -.066), (-.22, -.070), (-.415, -.128)], .044, 'wood', .0125, seg=3); prof([(-.415, -.010), (-.415, -.130), (-.432, -.132), (-.434, -.012)], .043, 'rubber', .004)
    lathe([(-.065, .008), (-.06, .0165), (.17, .0165), (.175, .014)], 'metal', .030); box(-.03, .035, -.019, -.008, .026, .040, 'black', .001); barrel(.17, .80, .0125, .0088, .030, 'metal'); bolt(-.055, .030); guard(-.035, .035, -.040, -.066); box(.045, .11, -.012, .012, -.042, -.036, 'metal', .002); [lathe([(0, .004), (.004, .004)], 'steel', axis='z', at=(x, 0, .046), n=8) for x in (-.03, .13)]; box(-.035, .15, -.008, .008, .044, .051, 'metal', .002); scope(.045, .083, .32, .024, .0145, .050); suppressor(.80, .030); return dict(muzzle=.80, sup=1.0, eye=[-.16, .083], grip=[-.075, -.055], fore=[.25, -.022], bolt=1, scopez=.083)
def vanguard():  # semi-auto marksman rifle
    prof([(-.10, .052), (.145, .052), (.145, .012), (.06, .004), (-.095, .004)], .036, 'poly2', .004); prof([(-.095, .006), (.085, .008), (.085, -.022), (.078, -.038), (.045, -.038), (.03, -.026), (-.025, -.026), (-.05, -.024), (-.085, -.010)], .032, 'poly2', .004); box(.0, .065, -.0185, -.010, .016, .036, 'steel', .001); prof([(-.075, .043), (-.045, .043), (-.045, .036), (-.075, .036)], .046, 'black2', .002)
    prof([(.145, .054), (.50, .054), (.50, .004), (.145, .004)], .045, 'poly2', .010, seg=3); 
    for i in range(8): x = .175 + i * .038; [box(x, x + .026, s * .0228 - .0012, s * .0228 + .0012, .024, .034, 'black', 0) for s in (-1, 1)]; box(x, x + .026, -.007, .007, .0028, .0052, 'black', 0)
    rail(-.095, .50, .053, 'black2'); barrel(.49, .665, .0105, .0095, .029, 'metal'); brake(.665, .0125, .05, .029, 'black2'); grip(-.045, -.022, 'poly'); guard(-.03, .036, -.022, -.052, 'black2'); mag(.040, .080, -.125, -.030, .024, 'black2', .008)
    lathe([(-.27, .0145), (-.10, .0145)], 'metal', .028); prof([(-.20, .048), (-.355, .050), (-.365, .044), (-.365, -.085), (-.350, -.088), (-.325, -.060), (-.235, -.004), (-.20, .004)], .034, 'poly', .008, seg=3); prof([(-.365, .046), (-.365, -.086), (-.38, -.086), (-.38, .044)], .033, 'rubber', .004); box(-.32, -.225, -.017, .017, .049, .060, 'poly', .006); scope(.0, .103, .31, .027, .0165, .060); bipod(.47, .004, .19); suppressor(.70, .029); return dict(muzzle=.715, sup=.9, eye=[-.19, .103], grip=[-.062, -.062], fore=[.27, .000], bolt=0, scopez=.103)
def arctic():  # green thumbhole magnum
    prof([(-.13, .010), (.40, .013), (.41, .004), (.40, -.022), (.34, -.034), (.11, -.040), (.10, -.046), (.03, -.046), (.0, -.038), (-.045, -.040), (-.062, -.085), (-.072, -.110), (-.108, -.110), (-.118, -.092), (-.105, -.040), (-.12, -.014)], .046, 'poly', .009, seg=3); prof([(-.10, .012), (-.14, .010), (-.24, .020), (-.38, .020), (-.385, .012), (-.385, -.018), (-.25, -.020), (-.15, -.016), (-.10, -.016)], .044, 'poly', .010, seg=3); prof([(-.27, -.010), (-.385, -.010), (-.385, -.125), (-.345, -.125), (-.31, -.080), (-.28, -.055)], .040, 'poly', .009, seg=3); prof([(-.085, -.092), (-.10, -.108), (-.33, -.120), (-.35, -.105), (-.31, -.086)], .034, 'poly', .008, seg=3); prof([(-.385, .018), (-.385, -.124), (-.41, -.124), (-.41, .016)], .042, 'rubber', .005); box(-.31, -.20, -.018, .018, .016, .036, 'poly', .008)
    box(-.10, .15, -.0175, .0175, .012, .048, 'metal', .004); box(-.01, .075, -.019, -.012, .024, .042, 'black', .001); barrel(.15, .80, .0145, .0115, .031, 'metal', True); brake(.80, .0175, .065, .031, 'metal', 3); bolt(-.095, .031, L=.062); guard(-.03, .034, -.040, -.068, 'black2'); mag(.038, .100, -.100, -.042, .030, 'metal'); rail(-.09, .15, .048, 'black2'); scope(.02, .100, .37, .031, .0175, .056); bipod(.38, -.030, .23); suppressor(.835, .031, .0235, .23); return dict(muzzle=.865, sup=1.06, eye=[-.18, .100], grip=[-.080, -.075], fore=[.24, -.036], bolt=1, scopez=.100)
def sable():  # desert-tan precision chassis
    prof([(-.09, .012), (.46, .014), (.47, .006), (.455, -.030), (.17, -.034), (.13, -.052), (.10, -.052), (.03, -.050), (.02, -.034), (-.035, -.034), (-.085, -.022)], .040, 'poly', .004); 
    for i in range(5): x = .18 + i * .052; [box(x, x + .036, s * .0202 - .001, s * .0202 + .001, -.014, .000, 'black', .0004) for s in (-1, 1)]
    box(-.105, .14, -.019, .019, .012, .052, 'metal', .005); box(-.005, .085, -.0205, -.012, .024, .044, 'black', .001); barrel(.14, .815, .0155, .012, .032, 'metal', True); brake(.815, .021, .075, .032, 'black2', 3); prof([(.14, .052), (.44, .052), (.44, .044), (.14, .044)], .030, 'poly', .003); [box(x - .008, x + .008, -.012, .012, .012, .046, 'poly', .002) for x in (.17, .42)]; bolt(-.10, .032, L=.066); grip(-.052, -.030, 'poly2', .031, .100); guard(-.032, .032, -.033, -.062, 'black2'); mag(.034, .106, -.115, -.044, .031, 'black2')
    box(-.125, -.085, -.014, .014, -.018, .040, 'metal', .003); tube((-.12, 0, .026), (-.34, 0, .026), .0105, 'metal'); prof([(-.115, -.010), (-.33, -.080), (-.33, -.096), (-.115, -.026)], .014, 'metal', .003); prof([(-.325, .045), (-.355, .045), (-.355, -.110), (-.325, -.110)], .034, 'poly', .004); prof([(-.355, .042), (-.355, -.108), (-.378, -.108), (-.378, .040)], .036, 'rubber', .005); box(-.30, -.17, -.017, .017, .040, .058, 'poly2', .007); tube((-.335, 0, -.108), (-.335, 0, -.135), .007, 'metal'); rail(-.10, .44, .052, 'black2'); scope(.01, .108, .39, .032, .0185, .060); bipod(.44, -.030, .22); suppressor(.85, .032, .0245, .24); return dict(muzzle=.89, sup=1.09, eye=[-.20, .108], grip=[-.070, -.072], fore=[.26, -.034], bolt=1, scopez=.108)
def goliath():  # .50 semi-auto
    prof([(-.36, .058), (.34, .058), (.34, .000), (.17, -.006), (.03, -.012), (-.20, -.012), (-.36, .004)], .052, 'metal', .005); prof([(-.36, .060), (-.40, .058), (-.40, -.075), (-.37, -.078), (-.34, -.012), (-.30, .000)], .050, 'metal', .005); prof([(-.40, .060), (-.40, -.078), (-.432, -.078), (-.432, .058)], .054, 'rubber', .008, seg=3); box(-.33, -.18, -.022, .022, .056, .072, 'rubber', .008); 
    for i in range(6): x = .06 + i * .045; [box(x, x + .026, s * .0262 - .001, s * .0262 + .001, .030, .042, 'black', .0004) for s in (-1, 1)]
    box(.0, .11, -.028, -.020, .016, .044, 'steel', .002); barrel(.34, .98, .021, .0165, .032, 'metal', True); prof([(.98, .010), (1.00, .054), (1.05, .062), (1.085, .054), (1.085, .010), (1.05, .002), (1.00, .010)], .070, 'metal', .005); [box(x, x + .014, -.0365, .0365, .018, .046, 'black', .001) for x in (1.018, 1.050)]; grip(-.050, -.010, 'poly', .034, .105); guard(-.034, .034, -.012, -.044, 'black2'); mag(.050, .150, -.135, -.008, .036, 'metal'); rail(-.17, .33, .058, 'black2'); scope(.02, .118, .40, .034, .0190, .067); bipod(.36, -.002, .26); tube((.20, 0, .070), (.20, -.035, .115), .005, 'metal'); tube((.30, 0, .070), (.30, -.035, .115), .005, 'metal'); tube((.195, -.035, .115), (.305, -.035, .115), .0095, 'rubber'); suppressor(1.02, .032, .036, .30); return dict(muzzle=1.09, sup=1.32, eye=[-.21, .118], grip=[-.068, -.058], fore=[.26, -.004], bolt=0, scopez=.118)
def mosin():
    P = f'{C}/ph/models/bolt_action_rifle_7_62/'; bpy.ops.import_scene.gltf(filepath=P + 'bolt_action_rifle_7_62.gltf')
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        if 'bullet' in o.name: bpy.data.objects.remove(o); continue
        o.data.transform(Matrix.Translation((.565, 0, .052)) @ o.matrix_world if False else o.matrix_world); o.matrix_world = Matrix.Identity(4); o['part'] = 'bolt' if '62_bolt_' in o.name else 'scope' if 'scope' in o.name else 'body'; OBJ.append(o)
    return dict(scan=1, bolt=1)
GUNS = dict(mosin=mosin, ranger=ranger, vanguard=vanguard, arctic=arctic, sable=sable, goliath=goliath)
PAL = dict(ranger=((.42, .40, .38), None), vanguard=((.030, .031, .033), (.022, .023, .025)), arctic=((.115, .135, .075), None), sable=((.36, .27, .17), (.05, .05, .052)), goliath=((.045, .047, .045), None))
def run(k, size=2048):
    global OBJ, PART; bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); OBJ = []; PART = 'body'
    if k != 'mosin':
        p, p2 = PAL[k]; mat('poly', p, .62, 0, wear=.35, bump=.5); mat('poly2', p2 or p, .55, .0 if k != 'vanguard' else .5, wear=.7, bump=.3); mat('metal', (.045, .046, .05), .38, .85, wear=.8, bump=.12); mat('steel', (.36, .36, .37), .28, .95, wear=.3, bump=.1); mat('black', (.006, .006, .006), .8, 0); mat('black2', (.02, .02, .022), .5, .4, wear=.5); mat('rubber', (.018, .018, .018), .88, 0, bump=.7); mat('optic', (.016, .016, .018), .42, .55, wear=.45, bump=.2); mat('lens', (.05, .03, .09), .06, .9, grain=0, bump=0); mat('wood', (.62, .42, .30), .42, 0, 'walnut_veneer', 3.2, wear=.25, bump=.15)
    info = GUNS[k](); lo = [min((o.matrix_world @ Vector(v))[i] for o in OBJ for v in o.bound_box) for i in range(3)]; hi = [max((o.matrix_world @ Vector(v))[i] for o in OBJ for v in o.bound_box) for i in range(3)]; print(k, 'bounds', [round(x, 3) for x in lo], [round(x, 3) for x in hi])
    groups = {}; [groups.setdefault(o['part'], []).append(o) for o in OBJ]; parts = []
    for n, os_ in groups.items():
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()
        o = os_[0]; o.name = o.data.name = n; parts.append(o)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 5; sc.cycles.use_denoising = False
    for o in parts:
        while len(o.data.uv_layers) > (1 if k == 'mosin' else 0): o.data.uv_layers.remove(o.data.uv_layers[-1])
        u = o.data.uv_layers.new(name='atlas'); o.data.uv_layers.active = u
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in parts]; bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0025, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('a', size, size, float_buffer=False); lin = bpy.data.images.new('n', size, size, float_buffer=True); ms = {m.material for o in parts for m in o.material_slots}; T = []
    for m in ms: t = m.node_tree.nodes.new('ShaderNodeTexImage'); m.node_tree.nodes.active = t; T.append(t)
    sc.render.bake.margin = 6; sc.render.bake.use_clear = True
    def px(im): a = np.empty(size * size * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(size, size, 4)[::-1, :, :3].copy()
    def bk(ty, im): 
        for t in T: t.image = im
        bpy.ops.object.bake(type=ty)
    # colour: route base colour through emission so metals keep theirs
    saved = []
    for m in ms:
        nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); e = nt.nodes.new('ShaderNodeEmission')
        if b and b.inputs['Base Color'].links: nt.links.new(b.inputs['Base Color'].links[0].from_socket, e.inputs[0])
        elif b: e.inputs[0].default_value = b.inputs['Base Color'].default_value
        saved.append((nt, out, b, e)); nt.links.new(e.outputs[0], out.inputs[0])
    bk('EMIT', img); col = px(img)
    for nt, out, b, e in saved:
        for lk in list(e.inputs[0].links): nt.links.remove(lk)
        s = b.inputs['Metallic'] if b else None
        if s and s.links: nt.links.new(s.links[0].from_socket, e.inputs[0])
        else: v = s.default_value if s else 0; e.inputs[0].default_value = (v, v, v, 1)
    lin2 = bpy.data.images.new('m', size, size, float_buffer=True); lin2.colorspace_settings.name = 'Non-Color'; bk('EMIT', lin2); met = px(lin2)[..., 0]
    for nt, out, b, e in saved: nt.links.new(b.outputs[0], out.inputs[0]) if b else None
    lin.colorspace_settings.name = 'Non-Color'; sc.cycles.samples = 8; bk('NORMAL', lin); nm = px(lin); sc.cycles.samples = 1; bk('ROUGHNESS', lin); ro = px(lin)[..., 0]
    q = lambda a: Image.fromarray((a.clip(0, 1) * 255 + .5).astype('uint8')); q(col).save(f'{O}/{k}_c.webp', 'WEBP', quality=88); q(nm).save(f'{O}/{k}_n.webp', 'WEBP', quality=88); q(np.stack([ro * 0 + 1, ro, met], 2)).save(f'{O}/{k}_r.webp', 'WEBP', quality=84)
    for o in parts:
        for u in [u for u in o.data.uv_layers if u.name != 'atlas']: o.data.uv_layers.remove(u)
        o.data.materials.clear(); o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))   # +x -> +y, which the exporter turns into -Z
    bpy.ops.export_scene.gltf(filepath=f'{O}/{k}.glb', export_format='GLB', export_materials='NONE', export_animations=False); json.dump(info, open(f'{O}/{k}.json', 'w')); print('##', k, sum(len(p.vertices) - 2 for o in parts for p in o.data.polygons), 'tris', os.path.getsize(f'{O}/{k}.glb') // 1024, 'KB', [o.name for o in parts], flush=True)
for a in sys.argv[1:] or GUNS: run(a)
