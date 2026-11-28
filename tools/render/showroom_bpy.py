"""Akçe showroom: the film scene rebuilt in Blender (Cycles) and rendered frame by frame.

Same room, layout, timeline and camera path as js/showroom.js + js/film.js; every part is a pure function of the
film time t, so any frame can be rendered on its own.

  python showroom_bpy.py OUT_DIR WIDTH HEIGHT SAMPLES T0 T1 [N_FRAMES=120] [STEP=1]
  renders frames i in [T0*N, T1*N] with t = i/(N-1) as OUT_DIR/f###.png and OUT_DIR/cam.json (tag positions)
Requires the `bpy` wheel (Blender 4.5 as a module, Python 3.11).
"""
import bpy, bmesh, math, json, sys, os, random
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

OUT = sys.argv[1]; W = int(sys.argv[2]); H = int(sys.argv[3]); SAMPLES = int(sys.argv[4])
NF = int(sys.argv[7]) if len(sys.argv) > 7 else 120
STEP = int(sys.argv[8]) if len(sys.argv) > 8 else 1   # render every STEP-th frame (the last frame is always included)
F0 = int(round(float(sys.argv[5]) * (NF - 1))); F1 = int(round(float(sys.argv[6]) * (NF - 1)))
random.seed(7)
os.makedirs(OUT, exist_ok=True)

# ---------- helpers ----------
M3 = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); M3i = M3.inverted()   # three (y up) -> blender (z up)
def T3(pos, rot=(0, 0, 0), scale=(1, 1, 1)):
    return Matrix.Translation(pos) @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Diagonal((*scale, 1))
bl = lambda m3: M3 @ m3 @ M3i
clamp = lambda v, a=0., b=1.: min(b, max(a, v))
seg = lambda t, a, b: clamp((t - a) / (b - a))
ease = lambda x: x * x * (3 - 2 * x)
easeOut = lambda x: 1 - (1 - x) ** 3
def easeOutBack(x): c1 = 1.2; c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
SC = {1: (0, .07), 2: (.07, .16), 3: (.16, .27), 4: (.27, .38), 5: (.38, .48), 6: (.48, .57), 7: (.57, .65), 8: (.65, .73), 9: (.73, .80), 10: (.80, .88), 11: (.88, .96), 12: (.96, 1)}
def win(sc, i=0, n=1, frac=.55):
    ln = SC[sc][1] - SC[sc][0] - .014; slot = ln * (1 - frac) / (n - 1) if n > 1 else 0; a = SC[sc][0] + .005 + slot * i; return (a, a + ln * frac)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
cy = scene.cycles; cy.device = 'CPU'; cy.samples = SAMPLES; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.max_bounces = 6; cy.diffuse_bounces = 4; cy.glossy_bounces = 4; cy.transmission_bounces = 2
cy.sample_clamp_indirect = 6; cy.caustics_reflective = False; cy.caustics_refractive = False
scene.render.resolution_x = W; scene.render.resolution_y = H; scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_depth = '8'
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Base Contrast'
scene.render.threads = os.cpu_count() or 4

# ---------- materials ----------
def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bs.outputs[0], out.inputs[0])
    return m, nt, bs
def node(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        if k == 'inputs':
            for kk, vv in v.items(): n.inputs[kk].default_value = vv
        else: setattr(n, k, v)
    return n
def link(nt, a, ao, b, bi): nt.links.new(a.outputs[ao], b.inputs[bi])
def coord(nt, scale=(1, 1, 1)):
    tc = node(nt, 'ShaderNodeTexCoord'); mp = node(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; link(nt, tc, 'Object', mp, 'Vector'); return mp
def ramp(nt, stops):
    r = node(nt, 'ShaderNodeValToRGB'); r.color_ramp.elements.remove(r.color_ramp.elements[1]) if False else None
    el = r.color_ramp.elements
    while len(el) < len(stops): el.new(.5)
    for e, (p, c) in zip(el, stops): e.position = p; e.color = c
    return r
def bump(nt, bs, src, strength=.3, dist=.002):
    b = node(nt, 'ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    link(nt, src, 0, b, 'Height'); link(nt, b, 'Normal', bs, 'Normal')
def bevel(nt, bs, r=.004):
    bv = node(nt, 'ShaderNodeBevel'); bv.inputs['Radius'].default_value = r; bv.samples = 4; return bv

def m_concrete(name, base, rough=.75, scale=1.0):
    m, nt, bs = mat(name); mp = coord(nt, (scale,) * 3)
    n1 = node(nt, 'ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 1.6; n1.inputs['Detail'].default_value = 8; link(nt, mp, 0, n1, 'Vector')
    n2 = node(nt, 'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 140; n2.inputs['Detail'].default_value = 4; link(nt, mp, 0, n2, 'Vector')
    r = ramp(nt, [(.25, (base[0] * .8, base[1] * .8, base[2] * .8, 1)), (.75, (min(1, base[0] * 1.15), min(1, base[1] * 1.15), min(1, base[2] * 1.15), 1))]); link(nt, n1, 'Fac', r, 'Fac')
    link(nt, r, 'Color', bs, 'Base Color'); bs.inputs['Roughness'].default_value = rough; bump(nt, bs, n2, .5, .003); return m
def m_wood(name, light, dark, rough=.45, scale=1.0):
    m, nt, bs = mat(name); mp = coord(nt, (.6 * scale, 28 * scale, 28 * scale))
    w = node(nt, 'ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = 'Y'; w.wave_profile = 'SAW'
    w.inputs['Scale'].default_value = 1.4; w.inputs['Distortion'].default_value = 3.0; w.inputs['Detail'].default_value = 3; w.inputs['Detail Scale'].default_value = 1.5; link(nt, mp, 0, w, 'Vector')
    n = node(nt, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; link(nt, mp, 0, n, 'Vector')
    mx = node(nt, 'ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = .5; link(nt, w, 'Fac', mx, 0); link(nt, n, 'Fac', mx, 2)
    r = ramp(nt, [(.25, dark), (.85, light)]); link(nt, mx, 0, r, 'Fac'); link(nt, r, 'Color', bs, 'Base Color'); bs.inputs['Roughness'].default_value = rough
    bump(nt, bs, w, .12, .001); bs.inputs['Coat Weight'].default_value = .12; bs.inputs['Coat Roughness'].default_value = .3; return m
def m_travertine(name):
    m, nt, bs = mat(name); mp = coord(nt, (1, 1, 1))
    w = node(nt, 'ShaderNodeTexWave'); w.bands_direction = 'Z'; w.inputs['Scale'].default_value = 6; w.inputs['Distortion'].default_value = 5; w.inputs['Detail'].default_value = 4; link(nt, mp, 0, w, 'Vector')
    v = node(nt, 'ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 40; link(nt, mp, 0, v, 'Vector')
    r = ramp(nt, [(.2, (.62, .52, .38, 1)), (.8, (.86, .78, .64, 1))]); link(nt, w, 'Fac', r, 'Fac')
    pit = ramp(nt, [(.0, (.4, .32, .22, 1)), (.12, (1, 1, 1, 1))]); link(nt, v, 'Distance', pit, 'Fac')
    mix = node(nt, 'ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = .7; link(nt, r, 'Color', mix, 'A'); link(nt, pit, 'Color', mix, 'B')
    link(nt, mix, 'Result', bs, 'Base Color'); bs.inputs['Roughness'].default_value = .5; bump(nt, bs, v, .25, .002); return m
def m_marble(name):
    m, nt, bs = mat(name); mp = coord(nt, (1, 1, 1))
    n = node(nt, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 12; n.inputs['Distortion'].default_value = 1.2; link(nt, mp, 0, n, 'Vector')
    wv = node(nt, 'ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 1.6; wv.inputs['Distortion'].default_value = 5; wv.inputs['Detail'].default_value = 6; link(nt, mp, 0, wv, 'Vector')
    r = ramp(nt, [(.5, (.4, .41, .44, 1)), (.535, (.93, .92, .9, 1))]); link(nt, wv, 'Fac', r, 'Fac')
    link(nt, r, 'Color', bs, 'Base Color'); bs.inputs['Roughness'].default_value = .07; bs.inputs['Coat Weight'].default_value = .7; bs.inputs['Coat Roughness'].default_value = .03; return m
def m_metal(name, color=(.012, .012, .014), rough=.38, metallic=.9):
    m, nt, bs = mat(name); n = node(nt, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 400; mp = coord(nt, (1, 1, 1)); link(nt, mp, 0, n, 'Vector')
    bs.inputs['Base Color'].default_value = (*color, 1); bs.inputs['Metallic'].default_value = metallic; bs.inputs['Roughness'].default_value = rough; bump(nt, bs, n, .08, .0005)
    em = bs.inputs['Emission Color']; em.default_value = (.82, .27, .05, 1); bs.inputs['Emission Strength'].default_value = 0; return m
def m_plain(name, color, rough=.6, metallic=0, bump_scale=0):
    m, nt, bs = mat(name); bs.inputs['Base Color'].default_value = (*color, 1); bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metallic
    if bump_scale:
        n = node(nt, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bump_scale; mp = coord(nt, (1, 1, 1)); link(nt, mp, 0, n, 'Vector'); bump(nt, bs, n, .5, .003)
        bs.inputs['Sheen Weight'].default_value = .6
    return m
def m_emit(name, color, strength):
    m, nt, bs = mat(name); bs.inputs['Base Color'].default_value = (.05, .04, .03, 1); bs.inputs['Emission Color'].default_value = (*color, 1); bs.inputs['Emission Strength'].default_value = strength; return m
def m_ghost(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (.79, .64, .41, 1); em.inputs['Strength'].default_value = 6
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); mx.name = 'MIX'; mx.inputs['Fac'].default_value = 0
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); return m

MAT = {
    'floor': m_concrete('floor', (.36, .36, .35), .82, .6), 'wall': m_concrete('wall', (.55, .54, .52), .92, .4), 'ceil': m_concrete('ceil', (.3, .3, .3), .95, .4),
    'oak': m_wood('oak', (.40, .25, .12, 1), (.20, .11, .05, 1), .42), 'walnut': m_wood('walnut', (.13, .07, .04, 1), (.05, .026, .014, 1), .4), 'darkwalnut': m_wood('darkwalnut', (.07, .04, .026, 1), (.03, .017, .011, 1), .45),
    'travertine': m_travertine('travertine'), 'marble': m_marble('marble'), 'brass': m_plain('brass', (.79, .6, .27), .28, 1),
    'fabric': m_plain('fabric', (.62, .56, .46), 1, 0, 260), 'rug': m_plain('rug', (.3, .27, .22), 1, 0, 300), 'leather': m_plain('leather', (.05, .04, .035), .5),
    'dark': m_plain('dark', (.012, .012, .012), .5, .6), 'backing': m_plain('backing', (.02, .018, .016), .9), 'frame': m_plain('frame', (.015, .016, .02), .5, .5),
}
WINDOW = m_emit('window', (.82, .9, 1.0), 9)

# ---------- scene objects ----------
mesh_cache = {}
def box_mesh(w, h, d, r):
    key = ('b', round(w, 4), round(h, 4), round(d, 4), r)
    if key in mesh_cache: return mesh_cache[key]
    me = bpy.data.meshes.new('box'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= w; v.co.y *= d; v.co.z *= h
    bm.to_mesh(me); bm.free(); mesh_cache[key] = me; return me
def cyl_mesh(rt, rb, h, seg=32):
    key = ('c', round(rt, 4), round(rb, 4), round(h, 4))
    if key in mesh_cache: return mesh_cache[key]
    me = bpy.data.meshes.new('cyl'); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=rb, radius2=rt, depth=h); bm.to_mesh(me); bm.free(); mesh_cache[key] = me; return me
def make_obj(me, material, r=0, smooth=True):
    ob = bpy.data.objects.new(me.name, me); bpy.context.collection.objects.link(ob)
    if material is not None:
        ob.data.materials.append(None); ob.material_slots[0].link = 'OBJECT'; ob.material_slots[0].material = material   # meshes are shared by size, materials are per object
    if r > 0:
        bv = ob.modifiers.new('bv', 'BEVEL'); bv.width = r; bv.segments = 2; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(30)
    if smooth:
        for p in me.polygons: p.use_smooth = False if r > 0 else True
    return ob

parts = []; ledlist = []; hot_mats = []
class Item:
    def __init__(s, ghost=True, shadow=True): s.kids = []; s.ghosts = []; s.ghost_on = ghost; s.gm = None
    def _ghost(s, me, local):
        if not s.ghost_on: return
        if s.gm is None: s.gm = m_ghost('gm')
        g = make_obj(me, s.gm); g.modifiers.new('wf', 'WIREFRAME').thickness = .011
        g.visible_shadow = False; g.visible_glossy = False
        s.ghosts.append((g, local))
    def box(s, w, h, d, material, x=0, y=0, z=0, r=.006, ghost=True, rot=(0, 0, 0)):
        me = box_mesh(w, h, d, r); ob = make_obj(me, material, min(r, w / 2.4, h / 2.4, d / 2.4)); local = T3((x, y, z), rot); s.kids.append((ob, local))
        if ghost: s._ghost(box_mesh(w, h, d, 0), local)
        return ob
    def cyl(s, rt, rb, h, material, x=0, y=0, z=0, ghost=True, rz=0):
        me = cyl_mesh(rt, rb, h); ob = make_obj(me, material, 0, True); local = T3((x, y, z), (0, 0, rz)); s.kids.append((ob, local))
        if ghost: s._ghost(cyl_mesh(rt, rb, h, 16), local)
        return ob
def put(it, pos, kind, vec, w, rot=(0, 0, 0), ease_fn=easeOut, tilt=1, hot=None):
    p = dict(it=it, pos=Vector(pos), rot=rot, kind=kind, vec=Vector(vec), a=w[0], b=w[1], ease=ease_fn, tilt=tilt, hot=hot or [])
    parts.append(p)
    gm = bl(T3(pos, rot))
    for g, local in it.ghosts: g.matrix_world = gm @ bl(local)
    return p

# room
def culled(material):
    """Copy of a material that is see-through from behind (like a back-face-culled plane), so the camera can look in from outside."""
    m = material.copy(); nt = m.node_tree; out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]; src = out.inputs[0].links[0].from_socket
    g = nt.nodes.new('ShaderNodeNewGeometry'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(g.outputs['Backfacing'], mx.inputs['Fac']); nt.links.new(src, mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); return m
def plane(w, h, material, pos, rot=(0, 0, 0), face=None, cull=False):
    me = bpy.data.meshes.new('pl'); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.5); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('pl', me); bpy.context.collection.objects.link(ob); ob.data.materials.append(culled(material) if cull else material)
    for v in me.vertices: v.co = (v.co.x * w * 2, 0, v.co.y * h * 2)   # three plane (x, y) -> blender local (x, 0, y)
    ob.matrix_world = bl(T3(pos, rot))
    if face is not None:   # normals toward the room
        n = ob.matrix_world.to_3x3() @ me.polygons[0].normal
        if n.dot(M3 @ Vector(face)) < 0: me.flip_normals()
    return ob
plane(40, 30, MAT['floor'], (0, 0, 3), (-math.pi / 2, 0, 0), (0, 1, 0))
plane(9, 3.2, MAT['wall'], (0, 1.6, -3), (0, 0, 0), (0, 0, 1), True)
plane(11, 3.2, MAT['wall'], (-4.5, 1.6, 2.5), (0, math.pi / 2, 0), (1, 0, 0), True)
plane(11, 3.2, MAT['wall'], (4.5, 1.6, 2.5), (0, -math.pi / 2, 0), (-1, 0, 0), True)
plane(9, 11, MAT['ceil'], (0, 3.2, 2.5), (math.pi / 2, 0, 0), (0, -1, 0), True)
plane(2.8, 1.8, WINDOW, (-4.49, 1.6, 2.5), (0, math.pi / 2, 0), (1, 0, 0))
for (w, h, y, z) in [(2.9, .06, .7, 2.5), (2.9, .06, 2.5, 2.5), (.06, 1.9, 1.6, 1.05), (.06, 1.9, 1.6, 3.95), (.05, 1.9, 1.6, 2.5)]:
    ob = make_obj(box_mesh(.05, h, w, 0), MAT['frame']); ob.matrix_world = bl(T3((-4.47, y, z)))

# S4 finishes
for i in range(18):
    it = Item(False); it.box(7.8, .016, .376, MAT['oak'], r=.003); put(it, (-3.42 + .19 + i * .38, .016, 1.0), 'slide', (0, 0, 3.5), win(4, i, 18, .5), (0, math.pi / 2, 0))
it = Item(False); it.box(3.1, 2.7, .012, MAT['backing'], r=.002); put(it, (-1.85, 1.35, -2.994), 'slide', (0, 0, .5), win(4, 0, 1, .3))
for i in range(40):
    it = Item(False); it.box(2.7, .045, .03, MAT['oak'], r=.004); put(it, (-3.38 + i * .0775, 1.35, -2.96), 'slide', (0, 0, .7), win(4, 1 + i, 41, .4), (0, 0, math.pi / 2))
for i in range(6):
    it = Item(False); it.box(1.4, 2.7, .03, MAT['travertine'], r=.004); put(it, (4.465, 1.35, -2.2 + i * 1.45), 'slide', (.8, 0, 0), win(4, i, 6, .45), (0, math.pi / 2, 0))
for i in range(15):
    it = Item(False); it.box(8, .04, .18, MAT['walnut'], r=.004); put(it, (-3.92 + i * .56, 3.18, 2.5), 'slide', (0, .8, 0), win(4, i, 15, .45), (0, math.pi / 2, 0))
it = Item(False); it.box(.03, .03, 8, MAT['dark'], r=.004); put(it, (1.0, 3.14, 2.5), 'slide', (0, .5, 0), win(4, 0, 1, .4))
cans = []
for i in range(6):
    it = Item(False); it.cyl(.05, .06, .09, MAT['dark'], 0, 0, 0, False)
    em = m_emit('can', (1, .85, .63), 0); it.cyl(.04, .04, .005, em, 0, -.047, 0, False); cans.append(em); put(it, (1.0, 3.09, -2.2 + i * 1.6), 'slide', (0, .5, 0), win(4, 1 + i, 7, .3))

# S5 steel frame
SX, SZ, SW, SH, SD, bays, rows = 1.8, -2.7, 3.0, 2.6, .38, 3, 5; bw = SW / bays; bh = SH / rows
upXs = [SX - SW / 2 + bw * i for i in range(bays + 1)]
def hotmetal(): m = m_metal('hot'); hot_mats.append(m); return m
k = 0
for z in (SZ - SD / 2, SZ + SD / 2):
    for x in upXs:
        hm = hotmetal(); it = Item(); it.box(.035, SH, .035, hm, 0, SH / 2, 0, .006); put(it, (x, 0, z), 'tilt', (0, 0, 0), win(5, k, 8, .5), hot=[hm]); k += 1
sparkJoints = []
for j in range(rows + 1):
    hm = hotmetal(); it = Item(); it.box(SW, .025, .03, hm, r=.004); w = win(5, 2 + j, 8, .45); put(it, (SX, bh * j, SZ + SD / 2), 'slide', (-1.6, 0, 0), w, hot=[hm])
    for x in upXs: sparkJoints.append((x, bh * j, SZ + SD / 2, w[1]))
# S6 wood
cells = [(i, j) for i in range(bays) for j in range(rows) if (i * 3 + j * 5) % 4 == 0]
for idx, (i, j) in enumerate(cells):
    it = Item(); w_ = bw - .05; h_ = bh - .05; th = .025
    it.box(w_, th, SD, MAT['oak'], 0, h_ / 2 - th / 2, 0, .005); it.box(w_, th, SD, MAT['oak'], 0, -h_ / 2 + th / 2, 0, .005); it.box(th, h_, SD, MAT['oak'], -w_ / 2 + th / 2, 0, 0, .005); it.box(th, h_, SD, MAT['oak'], w_ / 2 - th / 2, 0, 0, .005)
    put(it, (SX - SW / 2 + bw * (i + .5), bh * (j + .5), SZ), 'slide', (0, 0, 1.3), win(6, idx, len(cells) + 3, .5))
for i in range(3):
    it = Item(False); it.box(1.15, 2.6, .03, MAT['walnut'], r=.005); put(it, (-4.465, 1.3, -2.3 + i * 1.2), 'slide', (-.9, 0, 0), win(6, len(cells) + i, len(cells) + 3, .5), (0, math.pi / 2, 0))
# S7 console
CX, CZ = -1.85, -2.62
def cab(w, h, d, material, x, y, z, vec, i, n, r=.005, ghost=True):
    it = Item(ghost); it.box(w, h, d, material, 0, 0, 0, r); put(it, (CX + x, y, CZ + z), 'slide', vec, win(7, i, n, .45))
cab(2.8, .08, .38, MAT['dark'], 0, .04, 0, (0, 0, .8), 0, 12); cab(2.85, .025, .45, MAT['walnut'], 0, .0925, 0, (0, 0, .8), 1, 12)
cab(.025, .7, .45, MAT['walnut'], -1.4125, .4425, 0, (-.9, 0, 0), 2, 12); cab(.025, .7, .45, MAT['walnut'], 1.4125, .4425, 0, (.9, 0, 0), 3, 12)
cab(2.85, .62, .012, MAT['walnut'], 0, .43, -.21, (0, 0, .9), 4, 12, .003, False)
cab(.02, .62, .43, MAT['walnut'], -.47, .43, 0, (0, .8, 0), 5, 12, .003, False); cab(.02, .62, .43, MAT['walnut'], .47, .43, 0, (0, .8, 0), 6, 12, .003, False)
for i in range(3): cab(.93, .62, .02, MAT['darkwalnut'], -.94 + i * .94, .43, .225, (0, 0, 1.1), 7 + i, 12)
for i in range(3):
    it = Item(False); it.cyl(.008, .008, .22, MAT['brass'], 0, 0, 0, False); put(it, (CX - .94 + i * .94 + .4, .43, CZ + .255), 'slide', (0, 0, 1.2), win(7, 10 + i * .5, 12, .4))
# S8 furniture
IX, IZ = 1.0, .9
it = Item(); it.box(2.36, .82, .94, MAT['darkwalnut'], r=.006)
for i in range(3): it.box(.74, .66, .02, MAT['walnut'], -.78 + i * .78, -.02, .48, .004)
put(it, (IX, .45, IZ), 'slide', (0, 0, 1.4), win(8, 0, 6, .5))
for i in range(3):
    it = Item(); it.cyl(.19, .19, .05, MAT['leather'], 0, .67, 0)
    for kk in range(4): a = kk * math.pi / 2 + math.pi / 4; it.cyl(.011, .011, .66, MAT['dark'], math.cos(a) * .13, .33, math.sin(a) * .13, False)
    put(it, (.3 + i * .7, 0, 1.78), 'drop', (0, .8, 0), win(8, 1 + i, 6, .45), ease_fn=easeOutBack)
it = Item(); r = .05
it.box(2.3, .28, .95, MAT['fabric'], 0, .24, 0, r); it.box(2.3, .52, .22, MAT['fabric'], 0, .6, -.36, r); it.box(.18, .5, .95, MAT['fabric'], -1.06, .4, 0, r); it.box(.18, .5, .95, MAT['fabric'], 1.06, .4, 0, r)
for i in range(3): it.box(.64, .16, .7, MAT['fabric'], -.66 + i * .66, .46, .1, r)
put(it, (-2.4, 0, 2.3), 'drop', (0, .8, 0), win(8, 4, 6, .45), ease_fn=easeOutBack)
it = Item(False); it.box(2.8, .012, 2.0, MAT['rug'], r=.003); put(it, (-2.4, .006, 3.1), 'grow', (0, 0, 0), win(8, 3, 6, .45))
it = Item(); it.cyl(.45, .45, .04, MAT['travertine'], 0, .36, 0); it.cyl(.3, .3, .34, MAT['travertine'], 0, .17, 0); put(it, (-2.4, 0, 3.55), 'drop', (0, .8, 0), win(8, 5, 6, .45), ease_fn=easeOutBack)
# S9 premium surfaces
it = Item(); it.box(2.5, .04, 1.1, MAT['marble'], r=.004); put(it, (IX, .88, IZ), 'slide', (.9, .7, 0), win(9, 0, 6, .5))
it = Item(); it.box(2.95, .03, .48, MAT['marble'], r=.004); put(it, (CX, .795, CZ), 'slide', (-.8, .6, 0), win(9, 1, 6, .5))
it = Item(False); it.box(2.3, .012, .012, MAT['brass'], r=.002); put(it, (IX, .1, IZ + .48), 'slide', (0, 0, .8), win(9, 2, 6, .5))
for i in range(3):
    it = Item(False); it.box(.8, 1.1, .02, MAT['travertine'], r=.003)
    for (w_, h_, x, y) in [(.86, .035, 0, .56), (.86, .035, 0, -.56), (.035, 1.17, -.415, 0), (.035, 1.17, .415, 0)]: it.box(w_, h_, .035, MAT['walnut'], x, y, .004, .004)
    put(it, (CX - 1.0 + i * 1.0, 1.65, -2.925), 'slide', (0, 0, .8), win(9, 3 + i * .6, 6, .4))
pend = []
for i in range(3):
    it = Item(False); em = m_emit('pend', (1, .85, .63), 0); pend.append(em)
    it.cyl(.004, .004, 1.1, MAT['dark'], 0, .6, 0, False); it.cyl(.07, .2, .22, em, 0, 0, 0, False); put(it, (.3 + i * .7, 2.0, IZ), 'drop', (0, .9, 0), win(9, 3 + i, 6, .4))
# S10 LEDs
def led(w, h, d, pos, i, n, show):
    em = m_emit('led', (1, .62, .22), 0); ob = make_obj(box_mesh(w, h, d, 0), em); ob.matrix_world = bl(T3(pos))
    a = SC[10][0] + .003 + .045 * i / max(1, n - 1); ledlist.append(dict(mat=em, ob=ob, a=a, b=a + .03, show=show))
nl = len(cells) + 4
for idx, (i, j) in enumerate(cells): led(bw - .12, .01, .02, (SX - SW / 2 + bw * (i + .5), bh * (j + .5) + (bh - .05) / 2 - .04, SZ + SD / 2 - .03), idx, nl, .5)
led(2.7, .012, .015, (CX, .09, CZ + .22), len(cells), nl, .6); led(2.1, .012, .015, (IX, .12, IZ + .49), len(cells) + 1, nl, .68)
led(.015, .015, 7.2, (-4.3, 3.12, 2.5), len(cells) + 2, nl, .36); led(.015, .015, 7.2, (4.3, 3.12, 2.5), len(cells) + 3, nl, .36)
# lights
def lamp(kind, pos, color, power, target=None, spot=.55):
    ld = bpy.data.lights.new(kind, kind); ld.color = color; ld.energy = 0
    if kind == 'SPOT': ld.spot_size = spot * 2; ld.spot_blend = .6; ld.shadow_soft_size = .08
    if kind == 'POINT': ld.shadow_soft_size = .1
    ob = bpy.data.objects.new(kind, ld); bpy.context.collection.objects.link(ob); ob.location = bl(T3(pos)).to_translation()
    if target:
        d = bl(T3(target)).to_translation() - ob.location; ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob
warm = [lamp('POINT', p, (1, .7, .33), 0) for p in [(1.8, 1.4, -1.9), (-1.85, 1.0, -1.9)]]
spots = [lamp('SPOT', p, (1, .85, .63), 0, t) for p, t in [((1.0, 3.1, .9), (1.0, .5, .9)), ((-1.85, 3.1, .6), (-1.85, .8, -2.6)), ((1.8, 3.1, .6), (1.8, 1.1, -2.7))]]
# sparks
sparks = []
for s in range(90):
    j = random.choice(sparkJoints); ob = make_obj(cyl_mesh(.008, .008, .016, 6), m_emit('sp', (1, .55, .2), 80), 0, True); ob.hide_render = True
    sparks.append(dict(ob=ob, x=j[0], y=j[1], z=j[2], tb=j[3] + (random.random() - .5) * .01, vx=(random.random() - .5) * .7, vy=random.random() * .5 + .1, vz=random.random() * .6))
# measurement ribbons
GOLD = (.79, .64, .41)
def ribbons(segs, width):
    me = bpy.data.meshes.new('rib'); bm = bmesh.new(); h = width / 2
    for (x0, z0, x1, z1) in segs:
        dx, dz = x1 - x0, z1 - z0; L = math.hypot(dx, dz) or 1; nx, nz = -dz / L * h, dx / L * h; y = .013
        v = [bm.verts.new((x0 + nx, -(z0 + nz), y)), bm.verts.new((x0 - nx, -(z0 - nz), y)), bm.verts.new((x1 - nx, -(z1 - nz), y)), bm.verts.new((x1 + nx, -(z1 + nz), y))]
        bm.faces.new(v[::-1])   # Cycles emission only shines from the front of a face: normals up
    bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('rib', me); bpy.context.collection.objects.link(ob)
    m = m_ghost('rib'); ob.data.materials.append(m); ob.visible_shadow = False; ob.visible_glossy = False
    bd = ob.modifiers.new('build', 'BUILD'); bd.frame_duration = 100; bd.frame_start = 1
    return dict(ob=ob, mat=m, bd=bd)
def poly(pts, step=.3):
    out = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        for k in range(n): p = k / n; q = (k + 1) / n; out.append((a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q))
    return out
def rect(cx, cz, w, d): return [(cx - w / 2, cz - d / 2), (cx + w / 2, cz - d / 2), (cx + w / 2, cz + d / 2), (cx - w / 2, cz + d / 2), (cx - w / 2, cz - d / 2)]
def circ(cx, cz, r): return [(cx + math.cos(i / 32 * 6.2832) * r, cz + math.sin(i / 32 * 6.2832) * r) for i in range(33)]
X0, X1, Z0, Z1 = -4.2, 4.2, -2.9, 5.0
def tickseg(x, z, dx, dz): return [(x - dx, z - dz, x + dx, z + dz)]
a = poly([(X0, Z1 + .5), (X1, Z1 + .5)]) + tickseg(X0, Z1 + .5, 0, .15) + tickseg(X1, Z1 + .5, 0, .15)
for x in range(int(X0) + 1, int(X1)): a += tickseg(x, Z1 + .5, 0, .07)
b = poly([(X0 - .5, Z0), (X0 - .5, Z1)]) + tickseg(X0 - .5, Z0, .15, 0) + tickseg(X0 - .5, Z1, .15, 0)
for z in range(int(Z0) + 1, int(Z1)): b += tickseg(X0 - .5, z, .07, 0)
grid = []
for x in range(int(X0) + 1, int(X1)): grid += poly([(x, Z0), (x, Z1)], .5)
for z in range(int(Z0) + 1, int(Z1)): grid += poly([(X0, z), (X1, z)], .5)
foot = poly(rect(CX, CZ, 2.9, .45)) + poly(rect(SX, SZ, SW, SD)) + poly(rect(IX, IZ, 2.4, 1.0)) + poly(rect(-2.4, 2.3, 2.3, .95)) + poly(rect(-2.4, 3.1, 2.8, 2.0)) + poly(circ(-2.4, 3.55, .45))
marks = []
for (x, z) in [(X0, Z0), (X1, Z0), (X0, Z1), (X1, Z1), (CX, CZ), (SX, SZ), (IX, IZ), (-2.4, 2.3)]: marks += tickseg(x, z, .25, 0) + tickseg(x, z, 0, .25)
measures = [dict(r=ribbons(poly(rect((X0 + X1) / 2, (Z0 + Z1) / 2, X1 - X0, Z1 - Z0)), .06), w=(.07, .105), op=1),
            dict(r=ribbons(a, .05), w=(.10, .13), op=1), dict(r=ribbons(b, .05), w=(.11, .14), op=1),
            dict(r=ribbons(grid, .02), w=(.115, .15), op=.4), dict(r=ribbons(foot, .04), w=(.13, .16), op=1), dict(r=ribbons(marks, .04), w=(.14, .16), op=1)]

# world + camera
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
wbg = world.node_tree.nodes['Background']
cam_d = bpy.data.cameras.new('cam'); cam_d.sensor_fit = 'VERTICAL'; cam_d.sensor_height = 24; cam_d.clip_start = .05; cam_d.clip_end = 80
cam = bpy.data.objects.new('cam', cam_d); bpy.context.collection.objects.link(cam); scene.camera = cam

SHOTS = [[0.00, 0.00, .10, 12.5, 0.0, 1.3, .5, 34], [0.09, -.25, .22, 11.0, 0.0, .3, 1.0, 34], [0.16, -.08, .42, 12.5, 0.0, 0.0, 1.0, 34], [0.27, .15, .20, 11.0, 0.0, 1.0, .5, 34],
         [0.38, .12, .12, 8.5, 1.8, 1.3, -1.5, 32], [0.48, .10, .10, 6.2, 1.7, 1.2, -2.2, 32], [0.57, -.30, .10, 6.5, -1.9, .8, -2.2, 32], [0.65, -.10, .15, 10.0, 0.0, 1.0, 1.0, 34],
         [0.73, .20, .12, 6.5, 1.0, .9, .6, 32], [0.80, 0.00, .12, 11.0, 0.0, 1.2, .5, 34], [0.88, -.20, .10, 7.0, -2.4, 1.0, 1.2, 32], [0.92, .50, .08, 5.0, 1.2, .95, .8, 30],
         [0.96, .15, .10, 6.0, 2.0, 1.3, -2.4, 30], [1.00, -.05, .10, 12.0, 0.0, 1.4, .5, 34]]
def hermite(v0, v1, m0, m1, u): u2 = u * u; u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1
def shot(t):
    i = 0
    while i < len(SHOTS) - 2 and t > SHOTS[i + 1][0]: i += 1
    a, b = SHOTS[i], SHOTS[i + 1]; pr = SHOTS[max(0, i - 1)]; nx = SHOTS[min(len(SHOTS) - 1, i + 2)]; dt = b[0] - a[0]; u = clamp((t - a[0]) / dt)
    return [hermite(a[j], b[j], (b[j] - pr[j]) / max(1e-6, b[0] - pr[0]) * dt, (nx[j] - a[j]) / max(1e-6, nx[0] - a[0]) * dt, u) for j in range(1, 8)]

TAGS = [("0,0.02,5.5", .11, .30), ("-4.7,0.02,1.05", .12, .30), ("1.0,0.02,0.9", .14, .30), ("-1.85,0.02,-2.62", .15, .30)]

def set_t(t):
    ghost_on = seg(t, SC[3][0] - .01, SC[3][0] + .04)
    for p in parts:
        k = seg(t, p['a'], p['b']); e = p['ease'](k); vis = k > .001
        pos = p['pos'] + p['vec'] * (1 - e); rot = p['rot']; scale = (1, 1, 1)
        if p['kind'] == 'tilt': rot = (p['tilt'] * (1 - easeOut(k)) * math.pi / 2, 0, 0); pos = p['pos']
        elif p['kind'] == 'grow': scale = (max(e, .001), 1, 1); pos = p['pos']
        gm = bl(T3(tuple(pos), rot, scale))
        for ob, local in p['it'].kids: ob.matrix_world = gm @ bl(local); ob.hide_render = not vis
        for m in p['hot']: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = (1 - seg(t, p['b'], p['b'] + .035)) * 14 if vis else 0
        it = p['it']
        if it.gm is not None:
            op = ghost_on * (1 - seg(k, 0, .6)) * .85
            it.gm.node_tree.nodes['MIX'].inputs['Fac'].default_value = op
            for g, _ in it.ghosts: g.hide_render = op <= .01
    for mdl in measures:
        g = seg(t, *mdl['w']); op = mdl['op'] * seg(t, mdl['w'][0], mdl['w'][0] + .01) * (1 - seg(t, .30, .39))
        mdl['r']['bd'].frame_start = 1 - g * 100; mdl['r']['mat'].node_tree.nodes['MIX'].inputs['Fac'].default_value = op; mdl['r']['ob'].hide_render = op < .01
    for l in ledlist:
        k = ease(seg(t, l['a'], l['b'])); l['mat'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = k * 40; l['ob'].hide_render = t < l['show']
    sp = ease(seg(t, .84, .875)); pe = ease(seg(t, .85, .88)); day = ease(seg(t, .80, .89))
    for i, w_ in enumerate(warm): w_.data.energy = ease(seg(t, .82 + i * .01, .87)) * 90
    for s_ in spots: s_.data.energy = sp * 900
    for c in cans: c.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = sp * 25
    for c in pend: c.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = pe * 14
    WINDOW.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 9 - 7.4 * day
    wbg.inputs['Color'].default_value = (.5, .58, .72, 1); wbg.inputs['Strength'].default_value = .55 - .46 * day
    for s in sparks:
        a = (t - s['tb']) / .014; s['ob'].hide_render = not (0 <= a <= 1)
        if 0 <= a <= 1: s['ob'].matrix_world = bl(T3((s['x'] + s['vx'] * a * .5, s['y'] + s['vy'] * a * .5 - .8 * a * a, s['z'] + s['vz'] * a * .5)))
    az, pol, dist, tx, ty, tz, fov = shot(t)
    cp = math.cos(pol); p3 = (tx + dist * math.sin(az) * cp, ty + dist * math.sin(pol), tz + dist * math.cos(az) * cp)
    cam.location = bl(T3(p3)).to_translation(); d = bl(T3((tx, ty, tz))).to_translation() - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam_d.lens = 12 / math.tan(math.radians(fov) / 2)
    scene.view_settings.exposure = -.1 + .2 * day

camdata = {}
frames = list(range(F0, F1 + 1, STEP)) + ([F1] if (F1 - F0) % STEP else [])
for f in frames:
    t = f / (NF - 1); set_t(t); scene.frame_set(1); bpy.context.view_layer.update()
    tags = []
    for (pt, a_, b_) in TAGS:
        x, y, z = map(float, pt.split(',')); co = world_to_camera_view(scene, cam, bl(T3((x, y, z))).to_translation())
        o = min(seg(t, a_, a_ + .012), 1 - seg(t, b_ - .012, b_)); tags.append([round(co.x, 4), round(1 - co.y, 4), round(o if co.z > 0 else 0, 3)])
    camdata[f] = tags
    scene.render.filepath = os.path.join(OUT, 'f%03d.png' % f); bpy.ops.render.render(write_still=True)
    print('frame', f, 't=%.3f' % t, flush=True)
    json.dump(camdata, open(os.path.join(OUT, 'cam_%03d_%03d.json' % (F0, F1)), 'w'))
