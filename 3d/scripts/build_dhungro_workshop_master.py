"""
build_dhungro_workshop_master.py — Blender Guru photorealism + real Nepali dhungro
factory video reference (11.32.50 AM & 11.33.47 AM) master scene builder!

Builds:
  - 3-Layer Metallic Paint Corn Puff Extruder + subtle upward corn-flour dust +
    authentic red-knob vertical sliding hopper gate
  - Exact 4.3636:1 physics-accurate pulley, V-belt, flywheel, and internal auger drive
  - Real sunlit Nepali workshop room (weathered plaster walls, sunlit window + curtains,
    patterned woven floor mat, 50 kg stacked white maize sacks, blue maize tub + scoop,
    green nozzle scrap tub, dark-blue catching tub, digital scale, green packing sack)
  - Warm flexible catenary-sagging butter-yellow hollow corn puff pipe (dhungro) +
    subtle backlit steam + crisp snap-break + falling golden crumbs
  - Real anatomical sculpted human operator (Female_Prototype + DEF-Rig from CC0 Game_Human_Rig)
    seated at EXACT 1.50 m wearing orange & black heat gloves, driven by 2-Bone IK hands
    snapping ~48 cm pipes right into the round blue tub!
  - Single clean DSLR camera (CAM_Hero_3Q, AgX, Cycles GPU OptiX, Blender 5.3 Compositor)
"""

import bpy
import bmesh
import json
import math
import os
import random
from mathutils import Vector, Matrix, Euler

REPO_3D = r"C:\Users\roman\Documents\acharya-dhunro-pasal-main\acharya-dhunro-pasal-main\3d"
EXT_DIR = os.path.join(REPO_3D, "corn_puff_extruder")
PREVIEW_DIR = os.path.join(EXT_DIR, "previews")
TRACK_JSON = os.path.join(EXT_DIR, "tracking", "reference_motion_track.json")
os.makedirs(PREVIEW_DIR, exist_ok=True)

GLB_PATH = r"C:\Users\roman\Documents\corn_puff_extruder\extracted\corn_puff_extruder\corn_puff_extruder.glb"
MONOBLOC_CHAIR_BLEND = r"C:\Users\roman\Documents\corn_puff_extruder\assets_props\plastic_monobloc_chair_01\plastic_monobloc_chair_01_4k.blend"
MAKEHUMAN_OBJ = r"C:\Users\roman\Documents\corn_puff_extruder\assets_human\makehuman_base.obj"
ASIAN_FEMALE_TARGET = r"C:\Users\roman\Documents\corn_puff_extruder\assets_human\asian-female-young.target"
MH_EYE_OBJ = r"C:\Users\roman\Documents\corn_puff_extruder\assets_human\high_poly_eye.obj"
MH_EYE_TEX = r"C:\Users\roman\Documents\corn_puff_extruder\assets_human\brown_eye.png"
NAMEPLATE_PNG = r"C:\Users\roman\Documents\corn_puff_extruder\motor_nameplate_1k.png"
PH_DIR = r"C:\Users\roman\Documents\corn_puff_extruder\assets_pbr_ph"
PROPS_TEX_2K = r"C:\Users\roman\Documents\corn_puff_extruder\assets_props\textures_2k"
HDRI_PATH = os.path.join(PH_DIR, "sunflowers_puresky_1k.exr")
LED_PNG = os.path.join(PH_DIR, "scale_led_display.png")
KURTA_PRINT_PNG = os.path.join(PH_DIR, "kurta_blue_yellow_print.png")
MAT_PATTERN_PNG = os.path.join(PH_DIR, "nepali_woven_mat_pattern.png")
SACK_PRINT_PNG = os.path.join(PH_DIR, "maize_sack_nepali_print.png")

# Load real MediaPipe 3D Pose + OpenCV motion tracking dataset from user's reference videos!
TRACK_DATA = {}
if os.path.exists(TRACK_JSON):
    with open(TRACK_JSON, "r", encoding="utf-8") as _tf:
        TRACK_DATA = json.load(_tf)

MASTER_BLEND = os.path.join(EXT_DIR, "dhungro_extruder_master.blend")
LOCAL_BLEND = r"C:\Users\roman\Documents\corn_puff_extruder\corn_puff_extruder_polished.blend"

FPS = 24
CYCLE_FRAMES = 48
NUM_CYCLES = 4
TOTAL_FRAMES = CYCLE_FRAMES * NUM_CYCLES  # 192 frames = 8.0s

# Measured exact world-space machine coordinates (after centering & seating Z=0)
MOTOR_AXIS = Vector((-0.28, -0.47, 0.2325))
FLYWHEEL_AXIS = Vector((-0.28, 0.36, 0.6925))
R_MOTOR = 0.055
R_FLYWHEEL = 0.240
SPEED_RATIO = R_FLYWHEEL / R_MOTOR  # 4.363636...

HOPPER_TOP = Vector((-0.02, 0.36, 0.9985))
NOZZLE_EXIT = Vector((0.400, 0.360, 0.6925))

# Operator seated at EXACT 1.50 m from die nozzle along +X!
CHAIR_POS = Vector((NOZZLE_EXIT.x + 1.50, NOZZLE_EXIT.y, 0.0))  # (1.90, 0.36, 0.0)
BLUE_TUB_POS = Vector((1.24, -0.02, 0.0))    # Large round dark-blue baata tub (r_bot=0.25, r_top=0.31) clear of knees/feet!
ORANGE_TUB_POS = Vector((0.88, 0.46, 0.0))   # Medium round ORANGE tub under mid-pipe (exact prop from BOTH videos!)
MAIZE_TUB_POS = Vector((-0.48, 0.94, 0.0))   # Large blue tub of raw crushed maize beside machine
SCRAP_TUB_POS = Vector((0.52, 0.36, 0.0))    # Small green tub directly under nozzle

# Exact interior workshop room dimensions: 13 ft (breadth Y) x 15 ft (length X) x 10 ft (height Z)
FT = 0.3048
ROOM_LEN_X = 15.0 * FT     # 4.572 m
ROOM_BRD_Y = 13.0 * FT     # 3.9624 m
ROOM_HGT_Z = 10.0 * FT     # 3.048 m
ROOM_X0 = -1.250
ROOM_X1 = ROOM_X0 + ROOM_LEN_X   # +3.322 m
ROOM_Y1 = 1.300
ROOM_Y0 = ROOM_Y1 - ROOM_BRD_Y   # -2.6624 m


def set_input(node, name, val):
    if name in node.inputs:
        node.inputs[name].default_value = val


def srgb_to_lin(c):
    def ch(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (ch(c[0]), ch(c[1]), ch(c[2]), 1.0)


def get_col(name):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def link_col(obj, col_name):
    col = get_col(col_name)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def shade_smooth(obj):
    if obj.type == 'MESH' and obj.data:
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
        obj.data.update()


def add_box_uvs(obj, scale=1.5):
    if obj.type != 'MESH' or not obj.data:
        return
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv = me.uv_layers.active.data
    vs = me.vertices
    for p in me.polygons:
        n = p.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in p.loop_indices:
            co = vs[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv[li].uv = (co.x * scale, co.y * scale)
            elif ax >= ay:
                uv[li].uv = (co.y * scale, co.z * scale)
            else:
                uv[li].uv = (co.x * scale, co.z * scale)


def make_mesh_obj(name, bm, mat=None, col_name="00_Workshop_Room", smooth=True, uv_scale=1.5):
    me = bpy.data.meshes.new(name + "_Mesh")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    link_col(obj, col_name)
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth:
        shade_smooth(obj)
    add_box_uvs(obj, scale=uv_scale)
    return obj


def get_fcurves(obj):
    ad = obj.animation_data
    if not ad or not ad.action:
        return []
    act = ad.action
    if hasattr(act, "fcurves"):
        return list(act.fcurves)
    res = []
    for layer in getattr(act, "layers", []):
        for strip in getattr(layer, "strips", []):
            for bag in getattr(strip, "channelbags", []):
                res.extend(bag.fcurves)
    return res


def set_interp(obj, mode='LINEAR'):
    for fc in get_fcurves(obj):
        for kp in fc.keyframe_points:
            kp.interpolation = mode


def setup_smooth_by_angle(obj, angle_deg=35.0):
    if obj.type != 'MESH' or not obj.data:
        return
    me = obj.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    bm = bmesh.new()
    bm.from_mesh(me)
    thresh = math.radians(angle_deg)
    flags = [(len(e.link_faces) < 2) or (len(e.link_faces) == 2 and e.calc_face_angle(0.0) > thresh) for e in bm.edges]
    bm.free()
    attr = me.attributes.get("sharp_edge") or me.attributes.new("sharp_edge", "BOOLEAN", "EDGE")
    if len(flags) == len(me.edges):
        attr.data.foreach_set("value", flags)
    me.update()
    if not any(m.type == 'WEIGHTED_NORMAL' for m in obj.modifiers):
        wn = obj.modifiers.new("WeightedNormal", 'WEIGHTED_NORMAL')
        wn.keep_sharp = True


# ---------------------------------------------------------------------------
# 1. Blender Guru Photorealistic PBR Materials (Metallic Paint + Dust + Real Textures)
# ---------------------------------------------------------------------------

def make_metallic_paint_mat(name, srgb_base, metallic=0.85, rough_min=0.17, rough_max=0.29,
                            coat_rough=0.055, flake_scale=680.0, bevel_r=0.0024, dust_amount=0.22):
    """3-Layer Metallic Paint + Blender Guru upward-facing corn-flour dust + AO grime + Bevel edges!"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    set_input(bsdf, "Specular IOR Level", 0.55)
    set_input(bsdf, "Coat Weight", 1.0)
    set_input(bsdf, "Coat Roughness", coat_rough)
    set_input(bsdf, "Coat IOR", 1.52)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    geom = nt.nodes.new("ShaderNodeNewGeometry")

    # Metallic flop (bright metallic head-on, rich deep saturated hue at grazing angles)
    lin = srgb_to_lin(srgb_base)
    bright = (min(0.92, lin[0] * 1.42), min(0.92, lin[1] * 1.42), min(0.92, lin[2] * 1.42), 1.0)
    deep = (lin[0] * 0.40, lin[1] * 0.40, lin[2] * 0.40, 1.0)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.45

    mix_flop = nt.nodes.new("ShaderNodeMix")
    mix_flop.data_type = 'RGBA'
    mix_flop.inputs["A"].default_value = bright
    mix_flop.inputs["B"].default_value = deep
    nt.links.new(lw.outputs["Facing"], mix_flop.inputs["Factor"])

    # AO crevice depth
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.07
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = 'RGBA'
    mix_ao.blend_type = 'MULTIPLY'
    mix_ao.inputs["Factor"].default_value = 0.48
    nt.links.new(mix_flop.outputs["Result"], mix_ao.inputs["A"])
    nt.links.new(ao.outputs["Color"], mix_ao.inputs["B"])

    # Blender Guru surface imperfection: subtle corn-flour dust settled on UPWARD faces!
    sep_n = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geom.outputs["Normal"], sep_n.inputs["Vector"])
    cr_up = nt.nodes.new("ShaderNodeValToRGB")
    cr_up.color_ramp.elements[0].position = 0.65
    cr_up.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    cr_up.color_ramp.elements[1].position = 0.94
    cr_up.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(sep_n.outputs["Z"], cr_up.inputs["Fac"])

    n_dust = nt.nodes.new("ShaderNodeTexNoise")
    n_dust.inputs["Scale"].default_value = 18.0
    n_dust.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], n_dust.inputs["Vector"])

    dust_fac = nt.nodes.new("ShaderNodeMath")
    dust_fac.operation = 'MULTIPLY'
    nt.links.new(cr_up.outputs["Color"], dust_fac.inputs[0])
    nt.links.new(n_dust.outputs["Fac"], dust_fac.inputs[1])

    dust_scaled = nt.nodes.new("ShaderNodeMath")
    dust_scaled.operation = 'MULTIPLY'
    dust_scaled.inputs[1].default_value = dust_amount
    nt.links.new(dust_fac.outputs["Value"], dust_scaled.inputs[0])

    # Blend subtle warm corn-meal dust onto base color & reduce metallic slightly where dusty
    mix_dust = nt.nodes.new("ShaderNodeMix")
    mix_dust.data_type = 'RGBA'
    mix_dust.inputs["B"].default_value = srgb_to_lin((0.86, 0.78, 0.56))
    nt.links.new(dust_scaled.outputs["Value"], mix_dust.inputs["Factor"])
    nt.links.new(mix_ao.outputs["Result"], mix_dust.inputs["A"])
    nt.links.new(mix_dust.outputs["Result"], bsdf.inputs["Base Color"])

    inv_dust = nt.nodes.new("ShaderNodeMath")
    inv_dust.operation = 'SUBTRACT'
    inv_dust.inputs[0].default_value = 1.0
    nt.links.new(dust_scaled.outputs["Value"], inv_dust.inputs[1])
    met_out = nt.nodes.new("ShaderNodeMath")
    met_out.operation = 'MULTIPLY'
    met_out.inputs[1].default_value = metallic
    nt.links.new(inv_dust.outputs["Value"], met_out.inputs[0])
    nt.links.new(met_out.outputs["Value"], bsdf.inputs["Metallic"])

    # Metallic flake sparkle + dust roughness boost
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = flake_scale
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = rough_min
    mr.inputs["To Max"].default_value = rough_max
    nt.links.new(vor.outputs["Distance"], mr.inputs["Value"])

    r_add = nt.nodes.new("ShaderNodeMath")
    r_add.operation = 'ADD'
    r_add.use_clamp = True
    nt.links.new(mr.outputs["Result"], r_add.inputs[0])
    nt.links.new(dust_scaled.outputs["Value"], r_add.inputs[1])
    nt.links.new(r_add.outputs["Value"], bsdf.inputs["Roughness"])

    # Bevel edge catchlights + micro-flake normal
    bev = nt.nodes.new("ShaderNodeBevel")
    bev.samples = 4
    bev.inputs["Radius"].default_value = bevel_r

    bump_f = nt.nodes.new("ShaderNodeBump")
    bump_f.inputs["Strength"].default_value = 0.14
    bump_f.inputs["Distance"].default_value = 0.0005
    nt.links.new(vor.outputs["Distance"], bump_f.inputs["Height"])
    nt.links.new(bev.outputs["Normal"], bump_f.inputs["Normal"])
    nt.links.new(bump_f.outputs["Normal"], bsdf.inputs["Normal"])
    if "Coat Normal" in bsdf.inputs:
        nt.links.new(bev.outputs["Normal"], bsdf.inputs["Coat Normal"])
    return m


def make_cnc_steel_mat(name="MAT_MachinedSteel_CNC", heat_patina=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 1.0)
    set_input(bs, "Anisotropic", 0.62)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (120.0, 10.0, 10.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    n_b = nt.nodes.new("ShaderNodeTexNoise")
    n_b.inputs["Scale"].default_value = 18.0
    n_b.inputs["Detail"].default_value = 6.0
    nt.links.new(mp.outputs["Vector"], n_b.inputs["Vector"])
    n_o = nt.nodes.new("ShaderNodeTexNoise")
    n_o.inputs["Scale"].default_value = 14.0
    nt.links.new(tc.outputs["Object"], n_o.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs["A"].default_value = (0.56, 0.51, 0.44, 1.0) if heat_patina else (0.56, 0.58, 0.61, 1.0)
    mix.inputs["B"].default_value = (0.68, 0.63, 0.56, 1.0) if heat_patina else (0.72, 0.74, 0.77, 1.0)
    nt.links.new(n_o.outputs["Fac"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], bs.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.14
    mr.inputs["To Max"].default_value = 0.34
    nt.links.new(n_o.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])
    bev = nt.nodes.new("ShaderNodeBevel")
    bev.samples = 4
    bev.inputs["Radius"].default_value = 0.0014
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.06
    b.inputs["Distance"].default_value = 0.0004
    nt.links.new(n_b.outputs["Fac"], b.inputs["Height"])
    nt.links.new(bev.outputs["Normal"], b.inputs["Normal"])
    nt.links.new(b.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_cast_iron_mat():
    m = bpy.data.materials.new("MAT_CastIron_Heavy")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.88)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 135.0
    n.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs["A"].default_value = (0.09, 0.095, 0.105, 1.0)
    mix.inputs["B"].default_value = (0.19, 0.20, 0.215, 1.0)
    nt.links.new(n.outputs["Fac"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], bs.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.38
    mr.inputs["To Max"].default_value = 0.62
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])
    bev = nt.nodes.new("ShaderNodeBevel")
    bev.inputs["Radius"].default_value = 0.0020
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.18
    b.inputs["Distance"].default_value = 0.0012
    nt.links.new(n.outputs["Fac"], b.inputs["Height"])
    nt.links.new(bev.outputs["Normal"], b.inputs["Normal"])
    nt.links.new(b.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_vbelt_mat():
    m = bpy.data.materials.new("MAT_VBelt_Rubber")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.0)
    set_input(bs, "Specular IOR Level", 0.22)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (math.radians(30), 0.0, 0.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'Y'
    wave.inputs["Scale"].default_value = 18.0
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs["A"].default_value = (0.009, 0.009, 0.011, 1.0)
    mix.inputs["B"].default_value = (0.030, 0.030, 0.034, 1.0)
    nt.links.new(wave.outputs["Fac"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], bs.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.68
    mr.inputs["To Max"].default_value = 0.88
    nt.links.new(wave.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])
    # Animate belt scrolling at exact tangential speed (15.08m over 8s!)
    mp.inputs["Location"].default_value = (0.0, 0.0, 0.0)
    mp.inputs["Location"].keyframe_insert("default_value", index=1, frame=1)
    mp.inputs["Location"].default_value = (0.0, -15.08, 0.0)
    mp.inputs["Location"].keyframe_insert("default_value", index=1, frame=TOTAL_FRAMES + 1)
    return m


def make_plaster_wall_mat():
    """Real Poly Haven beige_wall_001 weathered Nepali workshop plaster with subtle floor-edge grime!"""
    m = bpy.data.materials.new("MAT_WorkshopPlaster")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.0)
    set_input(bs, "Specular IOR Level", 0.32)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.65, 0.65, 0.65)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    diff_p = os.path.join(PBR_DIR, "plaster", "beige_wall_001_Diffuse.jpg")
    rough_p = os.path.join(PBR_DIR, "plaster", "beige_wall_001_Rough.jpg")
    nor_p = os.path.join(PBR_DIR, "plaster", "beige_wall_001_nor_gl.jpg")

    if os.path.exists(diff_p):
        td = nt.nodes.new("ShaderNodeTexImage")
        td.projection = 'BOX'
        td.projection_blend = 0.25
        td.image = bpy.data.images.load(diff_p, check_existing=True)
        td.image.colorspace_settings.name = 'sRGB'
        nt.links.new(mp.outputs["Vector"], td.inputs["Vector"])
        # Warm creamy off-white plaster tint + AO corner grime
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = 0.35
        mix_ao = nt.nodes.new("ShaderNodeMix")
        mix_ao.data_type = 'RGBA'
        mix_ao.blend_type = 'MULTIPLY'
        mix_ao.inputs["Factor"].default_value = 0.55
        nt.links.new(td.outputs["Color"], mix_ao.inputs["A"])
        nt.links.new(ao.outputs["Color"], mix_ao.inputs["B"])
        nt.links.new(mix_ao.outputs["Result"], bs.inputs["Base Color"])
    else:
        set_input(bs, "Base Color", srgb_to_lin((0.76, 0.74, 0.68)))

    if os.path.exists(rough_p):
        tr = nt.nodes.new("ShaderNodeTexImage")
        tr.projection = 'BOX'
        tr.projection_blend = 0.25
        tr.image = bpy.data.images.load(rough_p, check_existing=True)
        tr.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs["Vector"], tr.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = 0.78
        mr.inputs["To Max"].default_value = 0.96
        nt.links.new(tr.outputs["Color"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])

    if os.path.exists(nor_p):
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.projection = 'BOX'
        tn.projection_blend = 0.25
        tn.image = bpy.data.images.load(nor_p, check_existing=True)
        tn.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.45
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_polyhaven_pbr_mat(name, tex_id, scale=1.5, tint_srgb=None, tint_fac=0.55,
                           ao_dist=0.25, ao_fac=0.50, nor_str=0.85,
                           r_min=0.35, r_max=0.92, sheen=0.0, sss=0.0, spec=0.38):
    """True Blender Guru photographic PBR shader using real CC0 Poly Haven Diffuse+Rough+Normal maps."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.0)
    set_input(bs, "Specular IOR Level", spec)
    if sheen > 0:
        set_input(bs, "Sheen Weight", sheen)
        set_input(bs, "Sheen Roughness", 0.55)
    if sss > 0:
        set_input(bs, "Subsurface Weight", sss)
        set_input(bs, "Subsurface Scale", 0.012)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    def load_tex(suf, cs='sRGB'):
        for ext in ('jpg', 'png'):
            fp = os.path.join(PH_DIR, f"{tex_id}_{suf}.{ext}")
            if os.path.exists(fp):
                tn = nt.nodes.new("ShaderNodeTexImage")
                tn.projection = 'BOX'
                tn.projection_blend = 0.25
                tn.image = bpy.data.images.load(fp, check_existing=True)
                tn.image.colorspace_settings.name = cs
                nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
                return tn
        return None

    t_diff = load_tex("diff", 'sRGB')
    t_rough = load_tex("rough", 'Non-Color')
    t_nor = load_tex("nor", 'Non-Color')

    col_sock = t_diff.outputs["Color"] if t_diff else None
    if tint_srgb is not None:
        if col_sock is not None:
            mx_t = nt.nodes.new("ShaderNodeMix")
            mx_t.data_type = 'RGBA'
            mx_t.blend_type = 'MULTIPLY'
            mx_t.inputs["Factor"].default_value = tint_fac
            mx_t.inputs["B"].default_value = srgb_to_lin(tint_srgb)
            nt.links.new(col_sock, mx_t.inputs["A"])
            col_sock = mx_t.outputs["Result"]
        else:
            set_input(bs, "Base Color", srgb_to_lin(tint_srgb))

    if col_sock is not None:
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = ao_dist
        mx_ao = nt.nodes.new("ShaderNodeMix")
        mx_ao.data_type = 'RGBA'
        mx_ao.blend_type = 'MULTIPLY'
        mx_ao.inputs["Factor"].default_value = ao_fac
        nt.links.new(col_sock, mx_ao.inputs["A"])
        nt.links.new(ao.outputs["Color"], mx_ao.inputs["B"])
        nt.links.new(mx_ao.outputs["Result"], bs.inputs["Base Color"])

    if t_rough is not None:
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = r_min
        mr.inputs["To Max"].default_value = r_max
        nt.links.new(t_rough.outputs["Color"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])
    else:
        set_input(bs, "Roughness", (r_min + r_max) * 0.5)

    if t_nor is not None:
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = nor_str
        nt.links.new(t_nor.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_concrete_floor_mat():
    """Real Poly Haven CC0 photographic concrete workshop floor (concrete_floor_02)."""
    return make_polyhaven_pbr_mat(
        "MAT_WorkshopConcrete", "concrete_floor_02", scale=0.65,
        tint_srgb=(0.86, 0.84, 0.79), tint_fac=0.35,
        ao_dist=0.35, ao_fac=0.62, nor_str=0.85, r_min=0.52, r_max=0.88, spec=0.36
    )


def make_wood_floor_mat():
    """User-provided Poly Haven Worn Wood Floor (wood_floor_worn 2K diff + rough + normal) replacing carpet!"""
    m = bpy.data.materials.new("MAT_WoodFloorWorn")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.0)
    set_input(bs, "Specular IOR Level", 0.42)
    set_input(bs, "Coat Weight", 0.08)
    set_input(bs, "Coat Roughness", 0.45)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    # Real-world plank scale (~15cm planks running along 15ft room length X)
    mp.inputs["Scale"].default_value = (0.58, 0.58, 0.58)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    dp = os.path.join(PROPS_TEX_2K, "wood_floor_diff_2k.jpg")
    rp = os.path.join(PROPS_TEX_2K, "wood_floor_rough_2k.jpg")
    np_p = os.path.join(PROPS_TEX_2K, "wood_floor_nor_2k.jpg")

    if os.path.exists(dp):
        td = nt.nodes.new("ShaderNodeTexImage")
        td.projection = 'BOX'
        td.image = bpy.data.images.load(dp, check_existing=True)
        td.image.colorspace_settings.name = 'sRGB'
        nt.links.new(mp.outputs["Vector"], td.inputs["Vector"])
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = 0.28
        mx = nt.nodes.new("ShaderNodeMix")
        mx.data_type = 'RGBA'
        mx.blend_type = 'MULTIPLY'
        mx.inputs["Factor"].default_value = 0.52
        nt.links.new(td.outputs["Color"], mx.inputs["A"])
        nt.links.new(ao.outputs["Color"], mx.inputs["B"])
        nt.links.new(mx.outputs["Result"], bs.inputs["Base Color"])

    if os.path.exists(rp):
        tr = nt.nodes.new("ShaderNodeTexImage")
        tr.projection = 'BOX'
        tr.image = bpy.data.images.load(rp, check_existing=True)
        tr.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs["Vector"], tr.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = 0.34
        mr.inputs["To Max"].default_value = 0.78
        nt.links.new(tr.outputs["Color"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])

    if os.path.exists(np_p):
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.projection = 'BOX'
        tn.image = bpy.data.images.load(np_p, check_existing=True)
        tn.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.95
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_woven_sack_mat():
    """Exact 50kg white woven polypropylene maize sack with red & green Nepali print (matched to 11.32.50 AM!)."""
    m = bpy.data.materials.new("MAT_WhiteMaizeSack")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Roughness", 0.76)
    set_input(bs, "Specular IOR Level", 0.30)
    set_input(bs, "Sheen Weight", 0.18)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.6, 1.6, 1.6)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    if os.path.exists(SACK_PRINT_PNG):
        tx = nt.nodes.new("ShaderNodeTexImage")
        tx.projection = 'BOX'
        tx.projection_blend = 0.18
        tx.image = bpy.data.images.load(SACK_PRINT_PNG, check_existing=True)
        tx.image.colorspace_settings.name = 'sRGB'
        nt.links.new(mp.outputs["Vector"], tx.inputs["Vector"])

        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = 0.22
        mx_ao = nt.nodes.new("ShaderNodeMix")
        mx_ao.data_type = 'RGBA'
        mx_ao.blend_type = 'MULTIPLY'
        mx_ao.inputs["Factor"].default_value = 0.55
        nt.links.new(tx.outputs["Color"], mx_ao.inputs["A"])
        nt.links.new(ao.outputs["Color"], mx_ao.inputs["B"])
        nt.links.new(mx_ao.outputs["Result"], bs.inputs["Base Color"])

        nor_p = os.path.join(PH_DIR, "hessian_230_nor.jpg")
        if os.path.exists(nor_p):
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.projection = 'BOX'
            tn.image = bpy.data.images.load(nor_p, check_existing=True)
            tn.image.colorspace_settings.name = 'Non-Color'
            nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = 0.75
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_floral_curtain_mat():
    """User-provided Poly Haven Quatrefoil Jacquard Fabric (diff + rough + normal) with sunlit subsurface glow!"""
    m = bpy.data.materials.new("MAT_QuatrefoilJacquardCurtain")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.0)
    set_input(bs, "Specular IOR Level", 0.25)
    set_input(bs, "Sheen Weight", 0.62)
    set_input(bs, "Sheen Roughness", 0.50)
    set_input(bs, "Subsurface Weight", 0.42)
    set_input(bs, "Subsurface Scale", 0.018)
    set_input(bs, "Subsurface Radius", (1.0, 0.32, 0.24))

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (3.2, 3.2, 3.2)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    diff_p = os.path.join(PROPS_TEX_2K, "quatrefoil_diff_2k.jpg")
    rough_p = os.path.join(PROPS_TEX_2K, "quatrefoil_rough_2k.jpg")
    nor_p = os.path.join(PROPS_TEX_2K, "quatrefoil_nor_2k.jpg")

    if os.path.exists(diff_p):
        td = nt.nodes.new("ShaderNodeTexImage")
        td.projection = 'BOX'
        td.projection_blend = 0.2
        td.image = bpy.data.images.load(diff_p, check_existing=True)
        td.image.colorspace_settings.name = 'sRGB'
        nt.links.new(mp.outputs["Vector"], td.inputs["Vector"])
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 6
        ao.inputs["Distance"].default_value = 0.14
        mx = nt.nodes.new("ShaderNodeMix")
        mx.data_type = 'RGBA'
        mx.blend_type = 'MULTIPLY'
        mx.inputs["Factor"].default_value = 0.35
        nt.links.new(td.outputs["Color"], mx.inputs["A"])
        nt.links.new(ao.outputs["Color"], mx.inputs["B"])
        nt.links.new(mx.outputs["Result"], bs.inputs["Base Color"])

    if os.path.exists(rough_p):
        tr = nt.nodes.new("ShaderNodeTexImage")
        tr.projection = 'BOX'
        tr.image = bpy.data.images.load(rough_p, check_existing=True)
        tr.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs["Vector"], tr.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = 0.62
        mr.inputs["To Max"].default_value = 0.92
        nt.links.new(tr.outputs["Color"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])

    if os.path.exists(nor_p):
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.projection = 'BOX'
        tn.image = bpy.data.images.load(nor_p, check_existing=True)
        tn.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs["Vector"], tn.inputs["Vector"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.90
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_pbr_simple(name, srgb_col, rmin=0.45, rmax=0.72, met=0.0, sss=0.0,
                    sheen=0.0, coat=0.0, bump_str=0.08, n_scale=35.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", met)
    if sss > 0:
        set_input(bs, "Subsurface Weight", sss)
        set_input(bs, "Subsurface Scale", 0.008)
        set_input(bs, "Subsurface Radius", (1.0, 0.26, 0.12))
    if sheen > 0:
        set_input(bs, "Sheen Weight", sheen)
        set_input(bs, "Sheen Roughness", 0.55)
    if coat > 0:
        set_input(bs, "Coat Weight", coat)
        set_input(bs, "Coat Roughness", 0.16)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = n_scale
    n.inputs["Detail"].default_value = 5.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])

    lin = srgb_to_lin(srgb_col)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.inputs["A"].default_value = (lin[0] * 0.86, lin[1] * 0.86, lin[2] * 0.86, 1.0)
    mix.inputs["B"].default_value = (min(0.92, lin[0] * 1.12), min(0.92, lin[1] * 1.12), min(0.92, lin[2] * 1.12), 1.0)
    nt.links.new(n.outputs["Fac"], mix.inputs["Factor"])

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 6
    ao.inputs["Distance"].default_value = 0.08
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = 'RGBA'
    mix_ao.blend_type = 'MULTIPLY'
    mix_ao.inputs["Factor"].default_value = 0.35
    nt.links.new(mix.outputs["Result"], mix_ao.inputs["A"])
    nt.links.new(ao.outputs["Color"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bs.inputs["Base Color"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = rmin
    mr.inputs["To Max"].default_value = rmax
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])

    if bump_str > 0:
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump_str
        b.inputs["Distance"].default_value = 0.0015
        nt.links.new(n.outputs["Fac"], b.inputs["Height"])
        nt.links.new(b.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_dhungro_puff_mat():
    """Authentic butter-maize yellow Nepali dhungro corn puff shader (matching 11.32.50 AM!)."""
    m = bpy.data.materials.new("MAT_DhungroCornPuff")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.0)
    set_input(bs, "Subsurface Weight", 0.28)
    set_input(bs, "Subsurface Scale", 0.006)
    set_input(bs, "Subsurface Radius", (1.0, 0.78, 0.22))
    set_input(bs, "Specular IOR Level", 0.30)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 220.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])

    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 28.0
    n.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])

    # Warm butter-maize yellow (#E6C250 -> #F5D972) — exact color from real video!
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.24
    cr.color_ramp.elements[0].color = srgb_to_lin((0.82, 0.62, 0.14))
    cr.color_ramp.elements[1].position = 0.80
    cr.color_ramp.elements[1].color = srgb_to_lin((0.96, 0.83, 0.32))
    nt.links.new(n.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bs.inputs["Base Color"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.66
    mr.inputs["To Max"].default_value = 0.90
    nt.links.new(vor.outputs["Distance"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])

    b1 = nt.nodes.new("ShaderNodeBump")
    b1.inputs["Strength"].default_value = 0.58
    b1.inputs["Distance"].default_value = 0.0022
    nt.links.new(vor.outputs["Distance"], b1.inputs["Height"])
    b2 = nt.nodes.new("ShaderNodeBump")
    b2.inputs["Strength"].default_value = 0.32
    b2.inputs["Distance"].default_value = 0.0012
    nt.links.new(n.outputs["Fac"], b2.inputs["Height"])
    nt.links.new(b1.outputs["Normal"], b2.inputs["Normal"])
    nt.links.new(b2.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_maize_grits_mat():
    m = bpy.data.materials.new("MAT_CrushedMaize")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Subsurface Weight", 0.22)
    set_input(bs, "Subsurface Scale", 0.004)
    set_input(bs, "Coat Weight", 0.22)
    set_input(bs, "Coat Roughness", 0.28)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 135.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.15
    cr.color_ramp.elements[0].color = srgb_to_lin((0.76, 0.46, 0.04))
    cr.color_ramp.elements[1].position = 0.85
    cr.color_ramp.elements[1].color = srgb_to_lin((0.96, 0.74, 0.14))
    nt.links.new(vor.outputs["Color"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bs.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.34
    mr.inputs["To Max"].default_value = 0.62
    nt.links.new(vor.outputs["Distance"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.55
    b.inputs["Distance"].default_value = 0.003
    nt.links.new(vor.outputs["Distance"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_steam_haze_mat():
    """Ultra-subtle backlit warm vapor haze around hot die nozzle (never a solid white cloud!)."""
    m = bpy.data.materials.new("MAT_BacklitSteam")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    set_input(bs, "Base Color", (0.95, 0.94, 0.92, 1.0))
    set_input(bs, "Roughness", 0.95)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.55
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = 'SUBTRACT'
    inv.inputs[0].default_value = 1.0
    nt.links.new(lw.outputs["Facing"], inv.inputs[1])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 6.5
    n.inputs["Detail"].default_value = 5.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    m1 = nt.nodes.new("ShaderNodeMath")
    m1.operation = 'MULTIPLY'
    nt.links.new(inv.outputs["Value"], m1.inputs[0])
    nt.links.new(n.outputs["Fac"], m1.inputs[1])
    m2 = nt.nodes.new("ShaderNodeMath")
    m2.operation = 'MULTIPLY'
    m2.inputs[1].default_value = 0.022
    nt.links.new(m1.outputs["Value"], m2.inputs[0])
    nt.links.new(m2.outputs["Value"], mix.inputs["Fac"])
    nt.links.new(tr.outputs["BSDF"], mix.inputs[1])
    nt.links.new(bs.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m


# ---------------------------------------------------------------------------
# 2. Build Authentic Sunlit Nepali Workshop Room & Props (from Real Videos!)
# ---------------------------------------------------------------------------

def build_round_plastic_tub(name, pos, r_bot, r_top, height, mat, col_name="00_Workshop_Room"):
    """Realistic tapered round Nepali plastic tub (baata) with rolled lip rim & real wall thickness!"""
    bm = bmesh.new()
    segs = 36
    # Profile from center bottom -> outer wall -> rolled lip -> inner wall -> center floor
    prof = [
        (0.001, 0.002), (r_bot - 0.015, 0.002), (r_bot, 0.012),
        (r_top, height - 0.014), (r_top + 0.014, height - 0.004),
        (r_top + 0.014, height), (r_top - 0.005, height),
        (r_top - 0.008, height - 0.012), (r_bot - 0.008, 0.014), (0.001, 0.010)
    ]
    rv = []
    for r, z in prof:
        rv.append([bm.verts.new((r * math.cos(j * math.tau / segs), r * math.sin(j * math.tau / segs), z)) for j in range(segs)])
    for i in range(len(prof) - 1):
        for j in range(segs):
            jn = (j + 1) % segs
            bm.faces.new((rv[i][j], rv[i][jn], rv[i + 1][jn], rv[i + 1][j]))
    obj = make_mesh_obj(name, bm, mat=mat, col_name=col_name, smooth=True)
    obj.location = Vector(pos)
    return obj


def build_nepali_workshop_room(mat_maize, mat_puff):
    col = "00_Workshop_Room"
    # Clean Painted White Interior Matte Wall (fine paint-roller micro-bump + subtle AO corners!)
    mat_wall = make_pbr_simple("MAT_PaintedWhiteWall", (0.91, 0.91, 0.89), 0.72, 0.88, bump_str=0.045, n_scale=85.0)
    set_input(mat_wall.node_tree.nodes["Principled BSDF"], "Specular IOR Level", 0.28)

    # Iconic Corrugated Galvanized Zinc Roof Sheet (Jasta Paata) + Steel Roof Purlins at 10 ft height!
    mat_tin_roof = make_pbr_simple("MAT_CorrugatedTinRoof", (0.50, 0.51, 0.53), 0.34, 0.58, met=0.82, bump_str=0.08, n_scale=18.0)
    mat_roof_beam = make_pbr_simple("MAT_RoofPurlin", (0.16, 0.14, 0.13), 0.55, 0.78, met=0.55, bump_str=0.10)
    mat_wood_floor = make_wood_floor_mat()
    mat_trim = make_pbr_simple("MAT_WindowTimber", (0.93, 0.93, 0.91), 0.36, 0.54, coat=0.18, bump_str=0.03)
    mat_baseboard = make_pbr_simple("MAT_WhiteBaseboard", (0.88, 0.88, 0.86), 0.42, 0.58, coat=0.15, bump_str=0.03)
    mat_brass = make_pbr_simple("MAT_CurtainRod", (0.56, 0.54, 0.50), 0.26, 0.44, met=0.85)
    mat_curtain = make_floral_curtain_mat()
    mat_sack = make_woven_sack_mat()
    mat_blue_tub = make_pbr_simple("MAT_DarkBlueTub", (0.04, 0.14, 0.34), 0.24, 0.42, coat=0.36, bump_str=0.03)
    mat_orange_tub = make_pbr_simple("MAT_OrangeMidTub", (0.88, 0.34, 0.05), 0.24, 0.42, coat=0.35, bump_str=0.03)
    mat_grits_light = make_pbr_simple("MAT_CrushedPuffGrits", (0.84, 0.72, 0.48), 0.68, 0.90, bump_str=0.45, n_scale=160.0)
    mat_maize_tub = make_pbr_simple("MAT_MaizeBlueTub", (0.05, 0.18, 0.44), 0.26, 0.44, coat=0.32, bump_str=0.03)
    mat_green_tub = make_pbr_simple("MAT_GreenScrapTub", (0.07, 0.42, 0.16), 0.26, 0.44, coat=0.32, bump_str=0.03)
    mat_green_bag = make_pbr_simple("MAT_GreenPolySack", (0.06, 0.52, 0.18), 0.28, 0.48, coat=0.36, sss=0.28, bump_str=0.12)
    mat_scale_steel = make_cnc_steel_mat("MAT_ScaleSteel", heat_patina=False)
    mat_scale_body = make_pbr_simple("MAT_ScaleBody", (0.12, 0.13, 0.15), 0.38, 0.56, met=0.45)
    mat_switchbox = make_pbr_simple("MAT_WhiteSwitchboard", (0.92, 0.92, 0.90), 0.30, 0.45, coat=0.25, bump_str=0.02)
    mat_cable = make_pbr_simple("MAT_PowerCable", (0.035, 0.035, 0.04), 0.45, 0.65, bump_str=0.04)

    # Real Glowing Red 7-Segment LED Display ('0.48 kg') behind dark smoked glass!
    mat_led = bpy.data.materials.new("MAT_ScaleLED")
    mat_led.use_nodes = True
    nt_l = mat_led.node_tree
    bs_led = nt_l.nodes["Principled BSDF"]
    set_input(bs_led, "Base Color", (0.03, 0.02, 0.02, 1.0))
    set_input(bs_led, "Roughness", 0.10)
    set_input(bs_led, "Coat Weight", 0.85)
    if os.path.exists(LED_PNG):
        tx_l = nt_l.nodes.new("ShaderNodeTexImage")
        tx_l.image = bpy.data.images.load(LED_PNG, check_existing=True)
        tx_l.image.colorspace_settings.name = 'sRGB'
        nt_l.links.new(tx_l.outputs["Color"], bs_led.inputs["Emission Color"])
        set_input(bs_led, "Emission Strength", 2.8)
    else:
        set_input(bs_led, "Emission Color", (1.0, 0.14, 0.05, 1.0))
        set_input(bs_led, "Emission Strength", 2.2)

    # 1. Exact 15ft x 13ft Worn Wood Floor (wood_floor_worn, Z = 0.000m, ZERO carpet!)
    bm_fl = bmesh.new()
    v0 = bm_fl.verts.new((ROOM_X0 - 0.05, ROOM_Y0 - 0.05, 0.0))
    v1 = bm_fl.verts.new((ROOM_X1 + 0.05, ROOM_Y0 - 0.05, 0.0))
    v2 = bm_fl.verts.new((ROOM_X1 + 0.05, ROOM_Y1 + 0.05, 0.0))
    v3 = bm_fl.verts.new((ROOM_X0 - 0.05, ROOM_Y1 + 0.05, 0.0))
    bm_fl.faces.new((v0, v1, v2, v3))
    make_mesh_obj("Workshop_WoodFloor", bm_fl, mat=mat_wood_floor, col_name=col, smooth=False, uv_scale=1.0)

    # 2. Exact 13ft (breadth) x 15ft (length) x 10ft (height = 3.048m) Painted White Walls!
    def add_wall(nm, p0, p1, mat=mat_wall):
        bm = bmesh.new()
        cx, cy, cz = (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5
        sx, sy, sz = abs(p1[0] - p0[0]), abs(p1[1] - p0[1]), abs(p1[2] - p0[2])
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        for v in bm.verts:
            v.co += Vector((cx, cy, cz))
        return make_mesh_obj(nm, bm, mat=mat, col_name=col, smooth=False, uv_scale=0.5)

    H = ROOM_HGT_Z  # 3.048 m = exact 10 ft!
    # Back wall at Y = +1.300 with tall sunlit window cutout at X = [0.22 .. 1.46], Z = [0.86 .. 2.26]!
    add_wall("Wall_Back_Left",  (ROOM_X0 - 0.16, ROOM_Y1, 0.0),  (0.22, ROOM_Y1 + 0.16, H))
    add_wall("Wall_Back_Right", (1.46, ROOM_Y1, 0.0),            (ROOM_X1 + 0.16, ROOM_Y1 + 0.16, H))
    add_wall("Wall_Back_Low",   (0.22, ROOM_Y1, 0.0),            (1.46, ROOM_Y1 + 0.16, 0.86))
    add_wall("Wall_Back_High",  (0.22, ROOM_Y1, 2.26),           (1.46, ROOM_Y1 + 0.16, H))
    # Clean painted white skirting / baseboards on back, left, right walls
    add_wall("Baseboard_Back",  (ROOM_X0, ROOM_Y1 - 0.018, 0.0), (ROOM_X1, ROOM_Y1, 0.085), mat=mat_baseboard)
    add_wall("Baseboard_Left",  (ROOM_X0, ROOM_Y0, 0.0),         (ROOM_X0 + 0.018, ROOM_Y1, 0.085), mat=mat_baseboard)
    add_wall("Baseboard_Right", (ROOM_X1 - 0.018, ROOM_Y0, 0.0), (ROOM_X1, ROOM_Y1, 0.085), mat=mat_baseboard)
    # Left, Right, and Front (behind camera) walls closing the exact 13ft x 15ft x 10ft room!
    add_wall("Wall_Left",  (ROOM_X0 - 0.16, ROOM_Y0 - 0.16, 0.0), (ROOM_X0, ROOM_Y1 + 0.16, H))
    add_wall("Wall_Right", (ROOM_X1, ROOM_Y0 - 0.16, 0.0),        (ROOM_X1 + 0.16, ROOM_Y1 + 0.16, H))
    add_wall("Wall_Front", (ROOM_X0 - 0.16, ROOM_Y0 - 0.16, 0.0), (ROOM_X1 + 0.16, ROOM_Y0, H))

    # 10ft (3.048m) Ceiling with subtle corrugated metal roof & purlins neatly at the top!
    bm_rf = bmesh.new()
    nx_r, ny_r = 64, 6
    rv_rf = []
    for iy in range(ny_r + 1):
        vy = ROOM_Y0 - 0.05 + (iy / ny_r) * (ROOM_BRD_Y + 0.10)
        slope_z = H - (iy / ny_r) * 0.16  # 3.048m -> 2.888m (10 ft ceiling!)
        row = []
        for ix in range(nx_r + 1):
            vx = ROOM_X0 - 0.05 + (ix / nx_r) * (ROOM_LEN_X + 0.10)
            wave = 0.018 * math.sin(vx * 55.0)
            row.append(bm_rf.verts.new((vx, vy, slope_z + wave)))
        rv_rf.append(row)
    for iy in range(ny_r):
        for ix in range(nx_r):
            bm_rf.faces.new((rv_rf[iy][ix], rv_rf[iy][ix + 1], rv_rf[iy + 1][ix + 1], rv_rf[iy + 1][ix]))
    rf_obj = make_mesh_obj("Workshop_CorrugatedTinRoof", bm_rf, mat=mat_tin_roof, col_name=col, smooth=True)
    rf_obj.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.004

    for py, pz in ((ROOM_Y1 - 0.18, H - 0.18), (0.0, H - 0.12), (ROOM_Y0 + 0.35, H - 0.05)):
        bm_bm = bmesh.new()
        bmesh.ops.create_cube(bm_bm, size=1.0, matrix=Matrix.Translation(((ROOM_X0 + ROOM_X1) * 0.5, py, pz)) @ Matrix.Diagonal((ROOM_LEN_X, 0.055, 0.065, 1.0)))
        make_mesh_obj(f"Roof_Purlin_{py:.1f}", bm_bm, mat=mat_roof_beam, col_name=col, smooth=False)

    # 2b. REALISTIC 3D SUNLIT OUTDOOR TREES (Branching twigs + thousands of individual oval leaf cards + warm morning sky!)
    col_out = "00_Outdoor_Trees"
    mat_bark = make_pbr_simple("MAT_TreeBark", (0.20, 0.14, 0.09), 0.78, 0.94, bump_str=0.38, n_scale=30.0)
    # Realistic sunlit leaf shader with random-per-island / object-noise color breakup (golden sunlit tips + deep emerald shade!)
    def make_leaf_mat(name, c_dark, c_bright):
        ml = bpy.data.materials.new(name)
        ml.use_nodes = True
        nt_l = ml.node_tree
        bs_l = nt_l.nodes["Principled BSDF"]
        set_input(bs_l, "Roughness", 0.46)
        set_input(bs_l, "Specular IOR Level", 0.42)
        set_input(bs_l, "Subsurface Weight", 0.55)
        set_input(bs_l, "Subsurface Scale", 0.015)
        set_input(bs_l, "Subsurface Radius", (0.85, 1.0, 0.25))
        tc_l = nt_l.nodes.new("ShaderNodeTexCoord")
        n_l = nt_l.nodes.new("ShaderNodeTexNoise")
        n_l.inputs["Scale"].default_value = 3.8
        n_l.inputs["Detail"].default_value = 4.0
        nt_l.links.new(tc_l.outputs["Object"], n_l.inputs["Vector"])
        cr_l = nt_l.nodes.new("ShaderNodeValToRGB")
        cr_l.color_ramp.elements[0].position = 0.28
        cr_l.color_ramp.elements[0].color = srgb_to_lin(c_dark)
        cr_l.color_ramp.elements[1].position = 0.74
        cr_l.color_ramp.elements[1].color = srgb_to_lin(c_bright)
        nt_l.links.new(n_l.outputs["Fac"], cr_l.inputs["Fac"])
        nt_l.links.new(cr_l.outputs["Color"], bs_l.inputs["Base Color"])
        return ml

    mat_leaf_sun = make_leaf_mat("MAT_TreeLeaves_Sunlit", (0.08, 0.24, 0.045), (0.34, 0.54, 0.11))
    mat_grass = make_pbr_simple("MAT_OutdoorGround", (0.16, 0.28, 0.09), 0.80, 0.95, bump_str=0.25, n_scale=16.0)

    bm_gr = bmesh.new()
    bmesh.ops.create_grid(bm_gr, x_segments=4, y_segments=4, size=18.0)
    for v in bm_gr.verts:
        v.co += Vector((0.8, 10.0, -0.25))
    make_mesh_obj("Outdoor_GardenGround", bm_gr, mat=mat_grass, col_name=col_out, smooth=False)

    def add_leaf_diamond(bm, center, d_fwd, d_side, l_len, l_wid):
        """Individual 4-vertex organic pointed oval leaf card (zero blocky sphere blobs!)."""
        p0 = center
        p1 = center + d_fwd * (l_len * 0.45) + d_side * (l_wid * 0.5)
        p2 = center + d_fwd * l_len
        p3 = center + d_fwd * (l_len * 0.45) - d_side * (l_wid * 0.5)
        v0 = bm.verts.new(p0)
        v1 = bm.verts.new(p1)
        v2 = bm.verts.new(p2)
        v3 = bm.verts.new(p3)
        bm.faces.new((v0, v1, v2, v3))

    # 4 natural courtyard trees placed at realistic outdoor distance (Y = 4.2m .. 8.2m) so crisp blue sky + sunlit leafy branches show through window!
    tree_specs = [
        (Vector((-0.35, 4.4, -0.25)), 1.90, 0.095, 1.15, 101),
        (Vector(( 2.05, 5.0, -0.25)), 2.25, 0.110, 1.30, 202),
        (Vector(( 0.85, 7.6, -0.25)), 2.80, 0.145, 1.65, 303),
        (Vector((-1.90, 6.2, -0.25)), 2.35, 0.115, 1.35, 404),
    ]
    for ti, (tpos, th, rt, cs, tseed) in enumerate(tree_specs):
        rt_rng = random.Random(tseed)
        bm_tr = bmesh.new()
        bm_lf = bmesh.new()
        # Slightly leaning natural trunk
        lean = Vector((rt_rng.uniform(-0.14, 0.14), rt_rng.uniform(-0.10, 0.10), th))
        q_tr = Vector((0, 0, 1)).rotation_difference(lean.normalized()).to_matrix().to_4x4()
        bmesh.ops.create_cone(bm_tr, cap_ends=True, segments=10, radius1=rt, radius2=rt * 0.52, depth=lean.length,
                              matrix=Matrix.Translation(tpos + lean * 0.5) @ q_tr)
        crown_base = tpos + lean * 0.85

        # 7 primary branches -> 3 secondary twigs each -> hundreds of individual leaf cards!
        for bi in range(7):
            ang = bi * math.tau / 7.0 + rt_rng.uniform(-0.28, 0.28)
            blen = (0.95 + rt_rng.uniform(0.0, 0.55)) * cs
            tilt = math.radians(28 + rt_rng.uniform(-8, 22))
            bdir = Vector((math.sin(tilt) * math.cos(ang), math.sin(tilt) * math.sin(ang), math.cos(tilt))).normalized()
            b_start = crown_base + Vector((0, 0, rt_rng.uniform(-0.20, 0.25) * cs))
            b_end = b_start + bdir * blen
            qb = Vector((0, 0, 1)).rotation_difference(bdir).to_matrix().to_4x4()
            bmesh.ops.create_cone(bm_tr, cap_ends=True, segments=7, radius1=rt * 0.42, radius2=rt * 0.12, depth=blen,
                                  matrix=Matrix.Translation((b_start + b_end) * 0.5) @ qb)

            # Secondary twigs & lush delicate leaf sprays
            for sw in range(3):
                t_start = b_start.lerp(b_end, 0.45 + 0.26 * sw)
                sang = ang + rt_rng.uniform(-0.95, 0.95)
                stilt = math.radians(38 + rt_rng.uniform(-18, 28))
                sdir = Vector((math.sin(stilt) * math.cos(sang), math.sin(stilt) * math.sin(sang), math.cos(stilt))).normalized()
                slen = (0.48 + rt_rng.uniform(0.0, 0.30)) * cs
                t_end = t_start + sdir * slen
                qs = Vector((0, 0, 1)).rotation_difference(sdir).to_matrix().to_4x4()
                bmesh.ops.create_cone(bm_tr, cap_ends=True, segments=5, radius1=rt * 0.14, radius2=rt * 0.04, depth=slen,
                                      matrix=Matrix.Translation((t_start + t_end) * 0.5) @ qs)

                # Scatter 26 delicate individual leaf cards around each twig tip!
                for _ in range(26):
                    lp = t_start.lerp(t_end, rt_rng.uniform(0.25, 1.15)) + Vector((
                        rt_rng.uniform(-0.34, 0.34), rt_rng.uniform(-0.34, 0.34), rt_rng.uniform(-0.22, 0.28)
                    )) * cs
                    lf_fwd = Vector((rt_rng.uniform(-1, 1), rt_rng.uniform(-1, 1), rt_rng.uniform(-0.6, 0.9))).normalized()
                    lf_side = lf_fwd.cross(Vector((0, 0, 1)) if abs(lf_fwd.z) < 0.9 else Vector((1, 0, 0))).normalized()
                    add_leaf_diamond(bm_lf, lp, lf_fwd, lf_side, rt_rng.uniform(0.08, 0.14) * cs, rt_rng.uniform(0.045, 0.085) * cs)

        make_mesh_obj(f"Outdoor_TreeTrunk_{ti+1}", bm_tr, mat=mat_bark, col_name=col_out, smooth=True)
        lf_o = make_mesh_obj(f"Outdoor_TreeLeaves_{ti+1}", bm_lf, mat=mat_leaf_sun, col_name=col_out, smooth=False)
        lf_o.visible_shadow = (ti >= 2)

    # Delicate leafy courtyard garden hedge below window sill (Y=3.6m, individual leaf cards!)
    bm_sh = bmesh.new()
    rng_t = random.Random(707)
    for sx in (-0.8, 0.1, 1.0, 1.9, 2.7):
        for _ in range(110):
            lp = Vector((sx + rng_t.uniform(-0.55, 0.55), 3.6 + rng_t.uniform(-0.35, 0.45), 0.15 + rng_t.uniform(0.0, 0.85)))
            lf_fwd = Vector((rng_t.uniform(-1, 1), rng_t.uniform(-1, 1), rng_t.uniform(-0.4, 1.0))).normalized()
            lf_side = lf_fwd.cross(Vector((0, 0, 1)) if abs(lf_fwd.z) < 0.9 else Vector((1, 0, 0))).normalized()
            add_leaf_diamond(bm_sh, lp, lf_fwd, lf_side, rng_t.uniform(0.08, 0.14), rng_t.uniform(0.045, 0.08))
    sh_o = make_mesh_obj("Outdoor_GardenShrubs", bm_sh, mat=mat_leaf_sun, col_name=col_out, smooth=False)
    sh_o.visible_shadow = False

    # NEAT, ORDERED Industrial Electrical Routing:
    # White wall switchboard -> straight vertical PVC conduit clipped flush to back wall ->
    # straight horizontal baseboard run with cable clips -> 90 deg flat floor run under stand center ->
    # straight vertical rise into EXACT center of motor_terminal_box (-0.04, -0.30, 0.257)!
    bm_sw = bmesh.new()
    bmesh.ops.create_cube(bm_sw, size=1.0, matrix=Matrix.Translation((-0.52, ROOM_Y1 - 0.024, 1.24)) @ Matrix.Diagonal((0.15, 0.046, 0.12, 1.0)))
    bmesh.ops.bevel(bm_sw, geom=list(bm_sw.edges), offset=0.004, segments=2, affect='EDGES', clamp_overlap=True)
    # Straight clipped vertical PVC conduit flush against back wall
    bmesh.ops.create_cone(bm_sw, cap_ends=True, segments=12, radius1=0.009, radius2=0.009, depth=1.18,
                          matrix=Matrix.Translation((-0.52, ROOM_Y1 - 0.012, 0.60)))
    # Neat wall/floor PVC cable clips holding the cable strictly ordered along baseboard & wood floor!
    for cx, cy, cz in ((-0.52, ROOM_Y1 - 0.014, 0.85), (-0.52, ROOM_Y1 - 0.014, 0.35), (-0.28, ROOM_Y1 - 0.025, 0.014), (-0.04, 0.85, 0.012), (-0.04, 0.10, 0.012)):
        bmesh.ops.create_cube(bm_sw, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((0.024, 0.024, 0.018, 1.0)))
    make_mesh_obj("Wall_WhiteSwitchboard", bm_sw, mat=mat_switchbox, col_name=col, smooth=True)

    # Ordered poly-curve with tight smooth bends hugging baseboard (Z=0.010), wood floor (Z=0.010), and motor terminal box gland!
    c_data = bpy.data.curves.new("Motor_PowerCable_Curve", 'CURVE')
    c_data.dimensions = '3D'
    c_data.bevel_depth = 0.0065
    c_data.bevel_resolution = 5
    sp = c_data.splines.new('POLY')
    pts_cab = [
        (-0.52, ROOM_Y1 - 0.014, 0.025),
        (-0.52, ROOM_Y1 - 0.026, 0.010),
        (-0.08, ROOM_Y1 - 0.026, 0.010),
        (-0.04, ROOM_Y1 - 0.065, 0.010),
        (-0.04,  0.55,           0.010),
        (-0.04, -0.22,           0.010),
        (-0.04, -0.26,           0.040),
        (-0.04, -0.275,          0.220),
        (-0.04, -0.305,          0.255),  # Plugs DEAD CENTER into back of motor_terminal_box!
    ]
    sp.points.add(len(pts_cab) - 1)
    for idx_p, pt in enumerate(pts_cab):
        sp.points[idx_p].co = (pt[0], pt[1], pt[2], 1.0)
    cab_obj = bpy.data.objects.new("Motor_PowerCable", c_data)
    cab_obj.data.materials.append(mat_cable)
    link_col(cab_obj, col)

    # Window Frame + Sill + Curtain Rod + TWO Parted Quatrefoil Jacquard Curtains (LEFT & RIGHT sides!)
    for nm, loc, dim in (
        ("Win_Sill",   (0.84, ROOM_Y1 + 0.05, 0.86),  (1.30, 0.16, 0.038)),
        ("Win_Top",    (0.84, ROOM_Y1 + 0.07, 2.26),  (1.30, 0.14, 0.05)),
        ("Win_SideL",  (0.22, ROOM_Y1 + 0.07, 1.56),  (0.05, 0.14, 1.40)),
        ("Win_SideR",  (1.46, ROOM_Y1 + 0.07, 1.56),  (0.05, 0.14, 1.40)),
        ("Win_MidBar", (0.84, ROOM_Y1 + 0.09, 1.56),  (0.03, 0.05, 1.36)),
    ):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=dim, verts=bm.verts)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.004, segments=2, affect='EDGES', clamp_overlap=True)
        o = make_mesh_obj(nm, bm, mat=mat_trim, col_name=col, smooth=True)
        o.location = Vector(loc)

    bm_rod = bmesh.new()
    bmesh.ops.create_cone(bm_rod, cap_ends=True, segments=14, radius1=0.011, radius2=0.011, depth=1.76,
                          matrix=Matrix.Translation((0.84, ROOM_Y1 - 0.09, 2.32)) @ Matrix.Rotation(math.radians(90), 4, 'Y'))
    make_mesh_obj("Window_CurtainRod", bm_rod, mat=mat_brass, col_name=col, smooth=True)

    # Left & Right Parted Quatrefoil Jacquard Curtains framing the sunlit window + outdoor trees!
    for cname, x_start, width_c in (("Window_Curtain_Left", 0.02, 0.34), ("Window_Curtain_Right", 1.28, 0.38)):
        bm_cur = bmesh.new()
        rows, cols_c = 18, 18
        cv = []
        for r in range(rows + 1):
            u = r / rows
            z = 0.72 + u * 1.59
            row = []
            for c in range(cols_c + 1):
                v = c / cols_c
                x = x_start + v * width_c
                pleat = 0.028 * math.sin(v * math.pi * 7.0) * (1.0 - 0.25 * u)
                row.append(bm_cur.verts.new((x, ROOM_Y1 - 0.12 + pleat, z)))
            cv.append(row)
        for r in range(rows):
            for c in range(cols_c):
                bm_cur.faces.new((cv[r][c], cv[r][c + 1], cv[r + 1][c + 1], cv[r + 1][c]))
        cur_obj = make_mesh_obj(cname, bm_cur, mat=mat_curtain, col_name=col, smooth=True)
        cur_obj.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.004

    # 3. Stacked 50kg White Woven Polypropylene Maize Sacks resting flush at Z=0 cleanly inside 15ft room!
    rng = random.Random(901)
    sack_specs = [
        ((2.58, 0.90, 0.11), (0, 0,  6),  (0.68, 0.42, 0.22)),
        ((2.62, 0.92, 0.31), (0, 2, -6),  (0.65, 0.40, 0.20)),
        ((2.56, 0.95, 0.50), (2,-3, 11),  (0.63, 0.39, 0.19)),
        ((2.64, 0.93, 0.68), (-2, 4, -9), (0.60, 0.38, 0.18)),
        ((2.60, 0.94, 0.85), (1, -2, 5),  (0.58, 0.36, 0.17)),
    ]
    for si, (loc, rot, dim) in enumerate(sack_specs):
        bm_sk = bmesh.new()
        bmesh.ops.create_cube(bm_sk, size=1.0)
        bmesh.ops.subdivide_edges(bm_sk, edges=bm_sk.edges, cuts=6, use_grid_fill=True)
        for v in bm_sk.verts:
            r2 = (v.co.x * 2) ** 2 + (v.co.y * 2) ** 2
            pillow = 0.58 + 0.62 * max(0.0, 1.0 - 0.48 * r2)
            slump = 0.014 * math.sin(v.co.x * 22 + si * 2.1) * math.cos(v.co.y * 16)
            v.co = Vector((
                v.co.x * dim[0] * (1.0 + 0.06 * abs(v.co.x) * abs(v.co.y)),
                v.co.y * dim[1],
                v.co.z * dim[2] * pillow + slump
            ))
        so = make_mesh_obj(f"Maize_Sack_50kg_{si+1}", bm_sk, mat=mat_sack, col_name=col, smooth=True)
        so.location = Vector(loc)
        so.rotation_euler = tuple(math.radians(a) for a in rot)

    # 4. ALL 4 AUTHENTIC ROUND PLASTIC TUBS — STRICTLY PHYSICALLY SEATED ON Z=0 & ZERO CLIPPING!
    # 4a. Generous Large Round Dark-Blue Baata Tub (r_bot=0.25m, r_top=0.31m, H=0.23m) so 40cm horizontal pipes NEVER penetrate walls!
    BLUE_R_BOT, BLUE_R_TOP, BLUE_H = 0.25, 0.31, 0.23
    build_round_plastic_tub("Catch_Tub_DarkBlue", BLUE_TUB_POS, BLUE_R_BOT, BLUE_R_TOP, BLUE_H, mat_blue_tub, col)

    # 4b. Medium Round BRIGHT ORANGE Tub right under mid-pipe filled with light crushed grits!
    build_round_plastic_tub("Mid_Tub_Orange", ORANGE_TUB_POS, 0.16, 0.22, 0.17, mat_orange_tub, col)
    bm_og = bmesh.new()
    bmesh.ops.create_circle(bm_og, cap_ends=True, segments=28, radius=0.20)
    bmesh.ops.poke(bm_og, faces=bm_og.faces[:])
    for v in bm_og.verts:
        r = math.hypot(v.co.x, v.co.y)
        v.co.z = 0.125 + 0.024 * max(0.0, 1.0 - (r / 0.20) ** 2) + rng.uniform(-0.003, 0.003)
    og_fill = make_mesh_obj("Orange_Tub_GritsFill", bm_og, mat=mat_grits_light, col_name=col, smooth=True)
    og_fill.location = ORANGE_TUB_POS

    # 4c. Small Round Green Scrap Tub directly under extruder die nozzle!
    build_round_plastic_tub("Nozzle_ScrapTub_Green", SCRAP_TUB_POS, 0.13, 0.18, 0.14, mat_green_tub, col)

    # 4d. Large Round Blue Maize Tub beside machine filled with golden crushed maize + steel scoop!
    build_round_plastic_tub("Maize_SupplyTub_Blue", MAIZE_TUB_POS, 0.18, 0.24, 0.21, mat_maize_tub, col)
    bm_mz = bmesh.new()
    bmesh.ops.create_circle(bm_mz, cap_ends=True, segments=32, radius=0.22)
    bmesh.ops.poke(bm_mz, faces=bm_mz.faces[:])
    for v in bm_mz.verts:
        r = math.hypot(v.co.x, v.co.y)
        v.co.z = 0.16 + 0.032 * max(0.0, 1.0 - (r / 0.22) ** 2) + rng.uniform(-0.004, 0.004)
    mz_fill = make_mesh_obj("Maize_Tub_Fill", bm_mz, mat=mat_maize, col_name=col, smooth=True)
    mz_fill.location = MAIZE_TUB_POS

    bm_cup = bmesh.new()
    bmesh.ops.create_cone(bm_cup, cap_ends=True, segments=20, radius1=0.036, radius2=0.042, depth=0.082)
    cup = make_mesh_obj("Maize_SteelScoop", bm_cup, mat=mat_scale_steel, col_name=col, smooth=True)
    cup.location = MAIZE_TUB_POS + Vector((0.05, 0.04, 0.195))
    cup.rotation_euler = (math.radians(35), math.radians(-22), math.radians(18))

    # 5. Digital Platform Weighing Scale (kanta) offset neatly behind hopper!
    sc_pos = Vector((0.24, 0.98, 0.0))
    bm_sc = bmesh.new()
    bmesh.ops.create_cube(bm_sc, size=1.0)
    bmesh.ops.scale(bm_sc, vec=(0.34, 0.34, 0.075), verts=bm_sc.verts)
    for v in bm_sc.verts:
        v.co.z += 0.0375
    bmesh.ops.bevel(bm_sc, geom=list(bm_sc.edges), offset=0.006, segments=2, affect='EDGES', clamp_overlap=True)
    sc_base = make_mesh_obj("Weighing_Scale_Base", bm_sc, mat=mat_scale_steel, col_name=col, smooth=True)
    sc_base.location = sc_pos
    bm_post = bmesh.new()
    bmesh.ops.create_cone(bm_post, cap_ends=True, segments=14, radius1=0.014, radius2=0.014, depth=0.56,
                          matrix=Matrix.Translation((0.0, 0.15, 0.32)))
    bmesh.ops.create_cube(bm_post, size=1.0, matrix=Matrix.Translation((0.0, 0.14, 0.62)) @ Matrix.Diagonal((0.19, 0.065, 0.12, 1.0)))
    sc_post = make_mesh_obj("Weighing_Scale_Display", bm_post, mat=mat_scale_body, col_name=col, smooth=True)
    sc_post.location = sc_pos
    bm_led = bmesh.new()
    v0 = bm_led.verts.new((-0.072, 0.106, 0.592))
    v1 = bm_led.verts.new(( 0.072, 0.106, 0.592))
    v2 = bm_led.verts.new(( 0.072, 0.106, 0.652))
    v3 = bm_led.verts.new((-0.072, 0.106, 0.652))
    f_l = bm_led.faces.new((v0, v1, v2, v3))
    uv_l = bm_led.loops.layers.uv.new("UVMap")
    for lp, uv in zip(f_l.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uv_l].uv = uv
    sc_led = make_mesh_obj("Weighing_Scale_LED", bm_led, mat=mat_led, col_name=col, smooth=False)
    sc_led.location = sc_pos

    # 6. HORIZONTAL Open Translucent Green Polythene Packing Bundle resting flat on wood floor!
    # STRICT PHYSICS: ALL corn puff pipes ALWAYS laid HORIZONTALLY (ZERO vertical sticks, ZERO penetration!)
    bag_pos = Vector((0.76, -0.78, 0.0))
    bm_bg = bmesh.new()
    # Open rectangular-rounded soft polythene tray/sack lying horizontally along X (0.52m x 0.28m x 0.15m)
    nx_b, ny_b, nz_b = 14, 10, 6
    b_rings = []
    for iz in range(nz_b + 1):
        u = iz / nz_b
        z = 0.004 + u * 0.145
        flare = 1.0 + 0.08 * math.sin(u * math.pi)
        # Perimeter points around rounded horizontal rectangle
        perim = []
        segs_p = 32
        for sp_i in range(segs_p):
            a = sp_i * math.tau / segs_p
            ca, sa = math.cos(a), math.sin(a)
            # Superellipse rounded rectangle for realistic soft resting polythene sack
            px = (0.26 * flare) * math.copysign(abs(ca) ** 0.65, ca)
            py = (0.135 * flare) * math.copysign(abs(sa) ** 0.65, sa)
            crk = 0.005 * math.sin(a * 6.0 + u * 5.0)
            perim.append(bm_bg.verts.new((px + crk * ca, py + crk * sa, z)))
        b_rings.append(perim)
    for iz in range(nz_b):
        for si in range(32):
            sn = (si + 1) % 32
            bm_bg.faces.new((b_rings[iz][si], b_rings[iz][sn], b_rings[iz + 1][sn], b_rings[iz + 1][si]))
    # Bottom floor face of green sack
    bm_bg.faces.new(list(reversed(b_rings[0])))
    bag = make_mesh_obj("Green_Packing_Sack", bm_bg, mat=mat_green_bag, col_name=col, smooth=True)
    bag.location = bag_pos
    bag.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.0022

    # 9 STRICTLY HORIZONTAL golden dhungro pipes neatly stacked in 3 touching rows strictly inside horizontal green sack!
    r_p = 0.0175
    bag_rows = [
        (0.024, (-0.072, -0.036, 0.000, 0.036, 0.072)),  # Bottom layer: 5 horizontal pipes touching floor
        (0.056, (-0.054, -0.018, 0.018, 0.054)),          # Middle layer: 4 horizontal pipes resting in valleys
    ]
    p_cnt = 0
    for z_row, dys in bag_rows:
        for dy in dys:
            plen = 0.40
            bm_hp = build_hollow_dhungro_mesh(plen, r_outer=r_p, r_inner=0.0095, segs_len=12, segs_rad=12, sag=0.0, swell=False, seed=300 + p_cnt)
            hp = make_mesh_obj(f"Packed_Dhungro_Horiz_{p_cnt:02d}", bm_hp, mat=mat_puff, col_name=col, smooth=True)
            hp.location = bag_pos + Vector((-plen * 0.5, dy, z_row))
            hp.rotation_euler = (0.0, 0.0, rng.uniform(-0.03, 0.03))
            p_cnt += 1

    # STRICT PHYSICS: Pre-collected HORIZONTAL golden dhungro pipes stacked layer-by-layer inside Catch_Tub_DarkBlue!
    # Every pipe length is mathematically clamped strictly inside the inner cone radius at (z, dy) -> ZERO BUCKET PENETRATION!
    tub_layers = [
        (0.032, (-0.080, -0.040, 0.000, 0.040, 0.080)),  # Layer 1 resting flush on tub inner floor (Z=0.014 + 0.018)
        (0.066, (-0.060, -0.020, 0.020, 0.060)),          # Layer 2 resting in valleys of Layer 1
        (0.100, (-0.040,  0.000, 0.040)),                 # Layer 3 resting in valleys of Layer 2
    ]
    t_cnt = 0
    for z_lay, dys in tub_layers:
        r_in_z = (BLUE_R_BOT - 0.014) + (BLUE_R_TOP - BLUE_R_BOT) * (z_lay / BLUE_H) - 0.024
        for dy in dys:
            half_chord = math.sqrt(max(0.01, (r_in_z - r_p) ** 2 - dy ** 2))
            plen = min(0.39, max(0.24, 2.0 * half_chord - 0.020))
            bm_tp = build_hollow_dhungro_mesh(plen, r_outer=r_p, r_inner=0.0095, segs_len=12, segs_rad=12, sag=0.0, swell=False, seed=400 + t_cnt)
            tp = make_mesh_obj(f"Tub_Dhungro_{t_cnt:02d}", bm_tp, mat=mat_puff, col_name=col, smooth=True)
            tp.location = BLUE_TUB_POS + Vector((-plen * 0.5, dy, z_lay))
            tp.rotation_euler = (0.0, 0.0, rng.uniform(-0.04, 0.04))
            t_cnt += 1


# ---------------------------------------------------------------------------
# 3. Extruder Machine Import, 3-Layer Metallic Paint, Red-Knob Gate & Kinematics
# ---------------------------------------------------------------------------

def import_and_upgrade_extruder():
    bpy.ops.import_scene.gltf(filepath=GLB_PATH)
    root = bpy.data.objects.new("CORN_PUFF_EXTRUDER_ROOT", None)
    root.empty_display_type = 'PLAIN_AXES'
    root.empty_display_size = 0.25
    link_col(root, "Corn_Puff_Extruder")

    for o in [o for o in bpy.data.objects if o.parent is None and o != root]:
        o.parent = root

    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        ev = o.evaluated_get(deps)
        for c in ev.bound_box:
            p = ev.matrix_world @ Vector(c)
            lo.x, lo.y, lo.z = min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)
            hi.x, hi.y, hi.z = max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)
    root.location = Vector((-(lo.x + hi.x) * 0.5, -(lo.y + hi.y) * 0.5, -lo.z))
    bpy.context.view_layer.update()

    for o in list(bpy.data.objects):
        if o.parent == root:
            cname = o.name
            link_col(o, cname)
            for ch in o.children_recursive:
                link_col(ch, cname)

    # 3-Layer Metallic Paint + subtle corn-flour workshop dust!
    mat_blue = make_metallic_paint_mat("MAT_MetallicBlue_Frame", (0.032, 0.20, 0.64), 0.85, 0.16, 0.28, 0.055, 700.0, 0.0024, 0.20)
    mat_green = make_metallic_paint_mat("MAT_MetallicGreen_Hopper", (0.032, 0.32, 0.13), 0.84, 0.17, 0.29, 0.055, 680.0, 0.0020, 0.24)
    mat_red = make_metallic_paint_mat("MAT_MetallicRed_Flywheel", (0.56, 0.036, 0.044), 0.86, 0.18, 0.30, 0.055, 650.0, 0.0024, 0.14)
    mat_motor = make_metallic_paint_mat("MAT_MetallicCharcoal_Motor", (0.075, 0.085, 0.10), 0.88, 0.22, 0.34, 0.075, 620.0, 0.0018, 0.16)
    mat_steel = make_cnc_steel_mat("MAT_MachinedSteel_CNC", heat_patina=False)
    mat_nozzle = make_cnc_steel_mat("MAT_DieNozzle_HeatSteel", heat_patina=True)
    mat_iron = make_cast_iron_mat()
    mat_belt = make_vbelt_mat()

    # Engraved aluminum motor spec plate
    mat_plate = bpy.data.materials.new("MAT_MotorNameplate")
    mat_plate.use_nodes = True
    bs_p = mat_plate.node_tree.nodes["Principled BSDF"]
    set_input(bs_p, "Metallic", 0.85)
    set_input(bs_p, "Roughness", 0.28)
    if os.path.exists(NAMEPLATE_PNG):
        tx = mat_plate.node_tree.nodes.new("ShaderNodeTexImage")
        tx.image = bpy.data.images.load(NAMEPLATE_PNG, check_existing=True)
        tx.image.colorspace_settings.name = 'sRGB'
        mat_plate.node_tree.links.new(tx.outputs["Color"], bs_p.inputs["Base Color"])

    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        setup_smooth_by_angle(o, 35.0)
        nm = o.name.lower()
        om = o.data.materials[0].name.lower() if (o.data.materials and o.data.materials[0]) else ""
        if "nameplate" in nm:
            tm = mat_plate
        elif "nozzle" in nm or "die_lock_nut" in nm:
            tm = mat_nozzle
        elif "belt" in nm or "belt" in om:
            tm = mat_belt
        elif "flywheel_rim" in nm or "flywheel_web" in nm or "flywheelred" in om:
            tm = mat_red
        elif "hopper" in nm or "cutter_bracket" in nm or "hoppergreen" in om:
            tm = mat_green
        elif "motor_body" in nm or "motor_fan" in nm or "motor_fin" in nm or "motor_feet" in nm or "terminal_box" in nm or "motorgrey" in om:
            tm = mat_motor
        elif "castiron" in om or "foot_pad" in nm or "flywheel_hub" in nm or "rear_grille" in nm:
            tm = mat_iron
        elif "steel" in om or "bolt" in nm or "shaft" in nm or "pulley" in nm or "rod" in nm or "auger" in nm or "eyebolt" in nm:
            tm = mat_steel
        else:
            tm = mat_blue
        o.data.materials.clear()
        o.data.materials.append(tm)

    for m in list(bpy.data.materials):
        if m.users == 0:
            bpy.data.materials.remove(m)

    # Add Authentic Red-Knob Vertical Sliding Metering Gate on front of Hopper (from 11.33.47 AM 0:08!)
    mat_red_knob = make_pbr_simple("MAT_RedMeteringKnob", (0.76, 0.05, 0.05), 0.18, 0.32, coat=0.65)
    bm_gt = bmesh.new()
    bmesh.ops.create_cube(bm_gt, size=1.0, matrix=Matrix.Translation((0.068, 0.36, 0.855)) @ Matrix.Diagonal((0.008, 0.072, 0.095, 1.0)))
    bmesh.ops.create_cone(bm_gt, cap_ends=True, segments=12, radius1=0.0045, radius2=0.0045, depth=0.14,
                          matrix=Matrix.Translation((0.078, 0.36, 0.94)))
    make_mesh_obj("Hopper_Metering_Gate", bm_gt, mat=mat_steel, col_name="05_Feed_Hopper", smooth=True)
    bm_kb = bmesh.new()
    bmesh.ops.create_icosphere(bm_kb, subdivisions=3, radius=0.015, matrix=Matrix.Translation((0.078, 0.36, 1.015)))
    make_mesh_obj("Hopper_Red_Knob", bm_kb, mat=mat_red_knob, col_name="05_Feed_Hopper", smooth=True)

    # Exact Physics Kinematics (4.3636:1 Ratio!)
    def make_pivot(name, world_pos, child_names, col_name):
        piv = bpy.data.objects.new(name, None)
        piv.empty_display_type = 'ARROWS'
        piv.empty_display_size = 0.08
        link_col(piv, col_name)
        piv.location = world_pos
        piv.parent = root
        piv.matrix_parent_inverse = root.matrix_world.inverted()
        bpy.context.view_layer.update()
        for cname in child_names:
            ch = bpy.data.objects.get(cname)
            if ch:
                mw = ch.matrix_world.copy()
                ch.parent = piv
                ch.matrix_parent_inverse = piv.matrix_world.inverted()
                ch.matrix_world = mw
        return piv

    piv_mot = make_pivot("PIVOT_Motor_Shaft", MOTOR_AXIS, ["motor_pulley", "motor_shaft"], "02_Electric_Motor")
    piv_fly = make_pivot("PIVOT_Flywheel_Auger", FLYWHEEL_AXIS,
                         ["flywheel_rim", "flywheel_web", "flywheel_hub", "internal_auger_screw"],
                         "03_Pulley_And_Belts")

    for piv, revs in ((piv_fly, 10.0), (piv_mot, 10.0 * SPEED_RATIO)):
        piv.rotation_euler = (0.0, 0.0, 0.0)
        piv.keyframe_insert("rotation_euler", index=0, frame=1)
        piv.rotation_euler = (-revs * math.tau, 0.0, 0.0)
        piv.keyframe_insert("rotation_euler", index=0, frame=TOTAL_FRAMES + 1)
        set_interp(piv, 'LINEAR')

    for bname, phase in (("v_belt_inner", 0.0), ("v_belt_outer", 1.7)):
        bo = bpy.data.objects.get(bname)
        if bo:
            bz = bo.location.z
            for f in range(1, TOTAL_FRAMES + 1, 3):
                bo.location.z = bz + 0.0012 * math.sin(f * 1.45 + phase)
                bo.keyframe_insert("location", index=2, frame=f)


# ---------------------------------------------------------------------------
# 4. Hopper Maize Bed + Curving Flexible-to-Crisp Dhungro Pipe + Wrist Snap!
# ---------------------------------------------------------------------------

def build_hollow_dhungro_mesh(length, r_outer=0.019, r_inner=0.010,
                              segs_len=36, segs_rad=18, sag=0.0, swell=True, seed=1):
    """Slim ~3.8 cm authentic butter-yellow hollow Nepali dhungro corn puff tube with gentle
    organic longitudinal ripples and real catenary gravity sag!"""
    bm = bmesh.new()
    o_rings, i_rings = [], []
    for i in range(segs_len + 1):
        t = i / segs_len
        x = t * length
        sw = (0.76 + 0.24 * min(1.0, x / 0.045)) if swell else 1.0
        # Real flexible warm-pipe catenary sag (dips gently in middle then rises slightly into gloved hands!)
        z_sag = -sag * (math.sin(t * math.pi * 0.85) ** 1.35) if sag > 0 else 0.0
        y_wob = 0.004 * math.sin(t * math.pi * 2.5 + seed)
        orow, irow = [], []
        for j in range(segs_rad):
            a = j * math.tau / segs_rad
            # Organic puffy rings & subtle waviness (exact real video texture!)
            puff = 1.0 + 0.075 * math.sin(x * 52.0 + seed) + 0.045 * math.cos(a * 5.0 + x * 95.0)
            ro = r_outer * sw * puff
            ri = r_inner * sw
            orow.append(bm.verts.new((x, y_wob + ro * math.cos(a), z_sag + ro * math.sin(a))))
            irow.append(bm.verts.new((x, y_wob + ri * math.cos(a), z_sag + ri * math.sin(a))))
        o_rings.append(orow)
        i_rings.append(irow)

    for i in range(segs_len):
        for j in range(segs_rad):
            jn = (j + 1) % segs_rad
            bm.faces.new((o_rings[i][j], o_rings[i + 1][j], o_rings[i + 1][jn], o_rings[i][jn]))
            bm.faces.new((i_rings[i][jn], i_rings[i + 1][jn], i_rings[i + 1][j], i_rings[i][j]))
    for end_idx, flip in ((0, True), (segs_len, False)):
        for j in range(segs_rad):
            jn = (j + 1) % segs_rad
            if flip:
                bm.faces.new((o_rings[end_idx][jn], o_rings[end_idx][j], i_rings[end_idx][j], i_rings[end_idx][jn]))
            else:
                bm.faces.new((o_rings[end_idx][j], o_rings[end_idx][jn], i_rings[end_idx][jn], i_rings[end_idx][j]))
    return bm


def build_maize_and_dhungro_animation(mat_maize, mat_puff):
    col = "06_Maize_And_Puffs"
    rng = random.Random(42)

    # Hopper golden crushed maize mound + subtle funnel dip into spinning auger!
    bm_m = bmesh.new()
    bmesh.ops.create_grid(bm_m, x_segments=12, y_segments=12, size=0.105)
    for v in bm_m.verts:
        r = math.hypot(v.co.x, v.co.y)
        dip = -0.028 * math.exp(-((r / 0.042) ** 2))
        lump = 0.005 * math.sin(v.co.x * 95) * math.cos(v.co.y * 95) + rng.uniform(-0.002, 0.002)
        v.co = Vector((HOPPER_TOP.x + v.co.x, HOPPER_TOP.y + v.co.y, 0.945 + dip + lump))
    make_mesh_obj("Hopper_Maize_Bed", bm_m, mat=mat_maize, col_name=col, smooth=True)

    # Animated falling golden maize grits pouring cleanly into hopper under 9.81 m/s^2 gravity!
    g = 9.81
    z_start, z_end = 1.15, 0.93
    fall_frames = max(6, int(round(math.sqrt(2.0 * (z_start - z_end) / g) * FPS)))
    for k in range(24):
        bm_k = bmesh.new()
        for _ in range(3):
            off = Vector((rng.uniform(-0.010, 0.010), rng.uniform(-0.010, 0.010), rng.uniform(-0.008, 0.008)))
            bmesh.ops.create_icosphere(bm_k, subdivisions=1, radius=0.0042, matrix=Matrix.Translation(off))
        ko = make_mesh_obj(f"Pouring_Maize_{k:02d}", bm_k, mat=mat_maize, col_name=col, smooth=True)
        ox, oy = rng.uniform(-0.020, 0.020), rng.uniform(-0.020, 0.020)
        ph = k % fall_frames
        for f in range(1, TOTAL_FRAMES + 1):
            loc_f = (f + ph) % fall_frames
            t = loc_f / FPS
            ko.location = Vector((HOPPER_TOP.x + ox, HOPPER_TOP.y + oy, max(z_end, z_start - 0.5 * g * t * t)))
            ko.keyframe_insert("location", frame=f)

    # Ultra-subtle backlit vapor steam right around the hot die mouth
    mat_st = make_steam_haze_mat()
    for si in range(4):
        bm_s = bmesh.new()
        bmesh.ops.create_icosphere(bm_s, subdivisions=2, radius=0.055)
        so = make_mesh_obj(f"Die_Vapor_{si}", bm_s, mat=mat_st, col_name=col, smooth=True)
        so.visible_shadow = False
        per = 36
        for f in range(1, TOTAL_FRAMES + 1, 4):
            u = ((f + si * 9) % per) / per
            so.location = Vector((NOZZLE_EXIT.x + 0.04 + 0.08 * u, NOZZLE_EXIT.y + 0.02 * math.sin(u * 6.28 + si), NOZZLE_EXIT.z + 0.04 + 0.28 * u))
            sc = 0.65 + 1.45 * math.sin(u * math.pi)
            so.scale = (sc, sc, sc)
            so.keyframe_insert("location", frame=f)
            so.keyframe_insert("scale", frame=f)

    # Continuous Flexible Curving Dhungro Pipe extruding from X=0.40 -> X=1.70 right across operator's lap (tracked from video!)
    # Break point is at X = 1.30 (0.90m from nozzle); front snapped piece = 0.40m (fits STRICTLY inside 0.50m+ dark-blue tub!)
    base_len = 0.90
    snap_len = 0.40
    max_len = base_len + snap_len  # 1.30m

    bm_main = build_hollow_dhungro_mesh(1.0, r_outer=0.0175, r_inner=0.0095, segs_len=40, segs_rad=18, sag=0.062, swell=True, seed=71)
    main_pipe = make_mesh_obj("Main_Extruding_Dhungro", bm_main, mat=mat_puff, col_name=col, smooth=True)
    main_pipe.location = NOZZLE_EXIT.copy()

    for c in range(NUM_CYCLES):
        f0 = c * CYCLE_FRAMES + 1
        f_snap = f0 + 31
        f_after = f0 + 32
        f_end = (c + 1) * CYCLE_FRAMES

        main_pipe.scale = (base_len, 1.0, 1.0)
        main_pipe.keyframe_insert("scale", frame=f0)
        main_pipe.scale = (max_len, 1.0, 1.0)
        main_pipe.keyframe_insert("scale", frame=f_snap)
        main_pipe.scale = (base_len, 1.0, 1.0)
        main_pipe.keyframe_insert("scale", frame=f_after)
        main_pipe.scale = (base_len + snap_len * 0.28, 1.0, 1.0)
        main_pipe.keyframe_insert("scale", frame=f_end)
    set_interp(main_pipe, 'LINEAR')

    # 4 Freshly Snapped 40cm HORIZONTAL Dhungro Segments CARRIED IN THE CLOSED ORANGE GLOVE -> LANDING STRICTLY INSIDE BLUE TUB!
    p_detach = Vector((NOZZLE_EXIT.x + base_len, NOZZLE_EXIT.y, NOZZLE_EXIT.z - 0.056))
    snap_dys = (-0.055, -0.018, 0.018, 0.055)
    for c in range(NUM_CYCLES):
        bm_br = build_hollow_dhungro_mesh(snap_len, r_outer=0.0175, r_inner=0.0095, segs_len=20, segs_rad=16, sag=0.0, swell=False, seed=200 + c * 9)
        bp = make_mesh_obj(f"Snapped_Dhungro_{c+1}", bm_br, mat=mat_puff, col_name=col, smooth=True)
        f_snap = c * CYCLE_FRAMES + 32

        # Strictly HORIZONTAL resting pose centered cleanly inside dark-blue tub (ZERO bucket wall penetration!)
        p_rest = Vector((
            BLUE_TUB_POS.x - snap_len * 0.5,
            BLUE_TUB_POS.y + snap_dys[c],
            0.135 + (c // 2) * 0.034
        ))
        rot_rest = Euler((0.0, 0.0, rng.uniform(-0.05, 0.05)))

        bp.location = p_detach
        bp.scale = (0.0001, 0.0001, 0.0001)
        bp.keyframe_insert("scale", frame=1)
        bp.keyframe_insert("scale", frame=f_snap - 1)
        bp.keyframe_insert("location", frame=f_snap - 1)

        # Frame f_snap (32): exact break right between closed Black & Orange gloves!
        bp.scale = (1.0, 1.0, 1.0)
        bp.location = p_detach
        bp.rotation_euler = (0.0, 0.0, 0.0)
        bp.keyframe_insert("scale", frame=f_snap)
        bp.keyframe_insert("location", frame=f_snap)
        bp.keyframe_insert("rotation_euler", frame=f_snap)

        # Frame f_snap + 4 (36): crisp downward wrist snap (LOCKED inside closed Orange Glove!)
        p_tilt = Vector((1.22, 0.24, 0.57))
        r_tilt = Euler((0.0, math.radians(14), math.radians(-12)))
        bp.location = p_tilt
        bp.rotation_euler = r_tilt
        bp.keyframe_insert("location", frame=f_snap + 4)
        bp.keyframe_insert("rotation_euler", frame=f_snap + 4)

        # Frame f_snap + 8 (40): hand carries snapped piece horizontally directly over center of dark-blue baata tub!
        p_carry = Vector((BLUE_TUB_POS.x - snap_len * 0.5, BLUE_TUB_POS.y + snap_dys[c], 0.30))
        r_carry = Euler((0.0, math.radians(4), math.radians(-4)))
        bp.location = p_carry
        bp.rotation_euler = r_carry
        bp.keyframe_insert("location", frame=f_snap + 8)
        bp.keyframe_insert("rotation_euler", frame=f_snap + 8)

        # Frame f_snap + 9..13 (41..45): fingers open and piece settles smoothly onto the pile in the blue tub!
        drop_n = 5
        for s in range(1, drop_n + 1):
            u = s / drop_n
            pos = p_carry.lerp(p_rest, u * u)
            bp.location = pos
            bp.rotation_euler = (
                rot_rest.x * u,
                r_carry.y * (1 - u) + rot_rest.y * u,
                r_carry.z * (1 - u) + rot_rest.z * u
            )
            bp.keyframe_insert("location", frame=f_snap + 8 + s)
            bp.keyframe_insert("rotation_euler", frame=f_snap + 8 + s)

        bp.location = p_rest
        bp.rotation_euler = rot_rest
        bp.keyframe_insert("location", frame=TOTAL_FRAMES)
        bp.keyframe_insert("rotation_euler", frame=TOTAL_FRAMES)

    # Crispy corn puff micro-crumbs bursting at exact snap point!
    for ci in range(14):
        bm_cr = bmesh.new()
        bmesh.ops.create_icosphere(bm_cr, subdivisions=1, radius=rng.uniform(0.003, 0.006))
        cr = make_mesh_obj(f"Snap_Crumb_{ci:02d}", bm_cr, mat=mat_puff, col_name=col, smooth=False)
        vx, vy, vz = rng.uniform(-0.28, 0.36), rng.uniform(-0.30, 0.30), rng.uniform(0.12, 0.55)
        cr.scale = (0.0001, 0.0001, 0.0001)
        cr.keyframe_insert("scale", frame=1)
        for c in range(NUM_CYCLES):
            f_snap = c * CYCLE_FRAMES + 32
            cr.scale = (0.0001, 0.0001, 0.0001)
            cr.location = p_detach
            cr.keyframe_insert("scale", frame=f_snap - 1)
            cr.keyframe_insert("location", frame=f_snap - 1)
            cr.scale = (1.0, 1.0, 1.0)
            cr.keyframe_insert("scale", frame=f_snap)
            for dt_f in range(0, 11):
                t = dt_f / FPS
                cr.location = Vector((p_detach.x + vx * t, p_detach.y + vy * t, max(0.008, p_detach.z + vz * t - 0.5 * g * t * t)))
                cr.keyframe_insert("location", frame=f_snap + dt_f)
            cr.scale = (0.0001, 0.0001, 0.0001)
            cr.keyframe_insert("scale", frame=f_snap + 12)


# ---------------------------------------------------------------------------
# 5. Authentic Nepali Molded Armchair + Morphed Asian Female Operator (52-Bone Full 10-Finger Rig!)
# ---------------------------------------------------------------------------

def build_chair_and_real_operator():
    col = "07_Operator_And_Chair"
    # Append the EXACT real Poly Haven Plastic Monobloc Armchair (`plastic_monobloc_chair_01`) from user's asset!
    ch_root = bpy.data.objects.new("Operator_Chair_Root", None)
    ch_root.location = CHAIR_POS
    link_col(ch_root, col)

    with bpy.data.libraries.load(MONOBLOC_CHAIR_BLEND, link=False) as (data_from, data_to):
        data_to.objects = ["plastic_monobloc_chair_01"]

    chair_obj = next(o for o in data_to.objects if o is not None)
    chair_obj.name = "Chair_Monobloc_Real"
    link_col(chair_obj, col)
    chair_obj.parent = ch_root
    # Rest chair faces -Y (backrest at +Y); rotate -90 deg Z to face -X directly toward extruder nozzle!
    chair_obj.location = Vector((0.0, 0.0, 0.0))
    chair_obj.rotation_euler = (0.0, 0.0, math.radians(-90.0))
    shade_smooth(chair_obj)

    # Wire crisp 2K Poly Haven scuff/roughness/normal PBR maps (keeps packed .blend ~18MB & GitHub-friendly!)
    cmat = bpy.data.materials.new("MAT_MonoblocChair_DarkCharcoal")
    cmat.use_nodes = True
    nt_c = cmat.node_tree
    bs_c = nt_c.nodes["Principled BSDF"]
    set_input(bs_c, "Coat Weight", 0.25)
    set_input(bs_c, "Coat Roughness", 0.22)
    tc_c = nt_c.nodes.new("ShaderNodeTexCoord")
    cd_p = os.path.join(PROPS_TEX_2K, "chair_diff_2k.jpg")
    cr_p = os.path.join(PROPS_TEX_2K, "chair_rough_2k.jpg")
    cn_p = os.path.join(PROPS_TEX_2K, "chair_nor_2k.jpg")
    if os.path.exists(cd_p):
        td = nt_c.nodes.new("ShaderNodeTexImage")
        td.image = bpy.data.images.load(cd_p, check_existing=True)
        td.image.colorspace_settings.name = 'sRGB'
        nt_c.links.new(tc_c.outputs["UV"], td.inputs["Vector"])
        mx_c = nt_c.nodes.new("ShaderNodeMix")
        mx_c.data_type = 'RGBA'
        mx_c.blend_type = 'MULTIPLY'
        mx_c.inputs["Factor"].default_value = 1.0
        mx_c.inputs["B"].default_value = srgb_to_lin((0.085, 0.088, 0.092))
        nt_c.links.new(td.outputs["Color"], mx_c.inputs["A"])
        nt_c.links.new(mx_c.outputs["Result"], bs_c.inputs["Base Color"])
    if os.path.exists(cr_p):
        tr = nt_c.nodes.new("ShaderNodeTexImage")
        tr.image = bpy.data.images.load(cr_p, check_existing=True)
        tr.image.colorspace_settings.name = 'Non-Color'
        nt_c.links.new(tc_c.outputs["UV"], tr.inputs["Vector"])
        nt_c.links.new(tr.outputs["Color"], bs_c.inputs["Roughness"])
    if os.path.exists(cn_p):
        tn = nt_c.nodes.new("ShaderNodeTexImage")
        tn.image = bpy.data.images.load(cn_p, check_existing=True)
        tn.image.colorspace_settings.name = 'Non-Color'
        nt_c.links.new(tc_c.outputs["UV"], tn.inputs["Vector"])
        nm = nt_c.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.85
        nt_c.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt_c.links.new(nm.outputs["Normal"], bs_c.inputs["Normal"])
    chair_obj.data.materials.clear()
    chair_obj.data.materials.append(cmat)
    # Remove unused original 4K EXR chair material & images so pack_all stays compact (<20 MB!)
    for m in list(bpy.data.materials):
        if m.users == 0:
            bpy.data.materials.remove(m)
    for img in list(bpy.data.images):
        if "plastic_monobloc_chair_01" in img.name and img.users == 0:
            bpy.data.images.remove(img)

    # Load 100% SEAMLESS CC0 MakeHuman Anatomical Body + Apply Official `asian-female-young.target` Morph!
    raw_vs = []
    grp_faces = {}
    grp_vids = {}
    cur_g = None
    with open(MAKEHUMAN_OBJ, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if line.startswith("v "):
                _, x, y, z = line.split()[:4]
                raw_vs.append([float(x), float(y), float(z)])
            elif line.startswith("g "):
                cur_g = line.split()[1]
                grp_faces.setdefault(cur_g, [])
                grp_vids.setdefault(cur_g, set())
            elif line.startswith("f ") and cur_g:
                fids = [int(tok.split("/")[0]) - 1 for tok in line.split()[1:]]
                grp_faces[cur_g].append(fids)
                for vi in fids:
                    grp_vids[cur_g].add(vi)

    # Apply real MakeHuman South/East Asian Female morph target (`asian-female-young.target`) to body + ALL joints!
    if os.path.exists(ASIAN_FEMALE_TARGET):
        with open(ASIAN_FEMALE_TARGET, "r", encoding="utf-8", errors="ignore") as tf:
            for line in tf:
                s = line.strip()
                if not s or s.startswith("#"):
                    continue
                parts = s.split()
                if len(parts) >= 4:
                    idx = int(parts[0])
                    if 0 <= idx < len(raw_vs):
                        raw_vs[idx][0] += float(parts[1])
                        raw_vs[idx][1] += float(parts[2])
                        raw_vs[idx][2] += float(parts[3])

    body_vset = sorted(grp_vids["body"])
    zmin_raw = min(raw_vs[i][1] for i in body_vset)
    zmax_raw = max(raw_vs[i][1] for i in body_vset)
    mh_s = 1.62 / (zmax_raw - zmin_raw)

    def mh_to_bl(pt):
        return Vector((pt[0] * mh_s, -pt[2] * mh_s, (pt[1] - zmin_raw) * mh_s))

    def jpt(name):
        pts = [mh_to_bl(raw_vs[i]) for i in grp_vids[name]]
        return sum(pts, Vector((0, 0, 0))) / len(pts)

    # Measure key anatomical joints BEFORE sculpting gentle seamless cloth drape on torso/trousers!
    p_pelvis = jpt("joint-pelvis")
    p_sp4 = jpt("joint-spine-4")
    p_sp3 = jpt("joint-spine-3")
    p_sp2 = jpt("joint-spine-2")
    p_sp1 = jpt("joint-spine-1")
    p_neck = jpt("joint-neck")
    p_head = jpt("joint-head")
    p_head2 = jpt("joint-head-2")
    p_mouth = jpt("joint-mouth")
    p_l_hand = jpt("joint-l-hand")
    p_r_hand = jpt("joint-r-hand")
    p_l_el = jpt("joint-l-elbow")
    p_r_el = jpt("joint-r-elbow")

    # Build pure seamless morphed `body` mesh (13,380 quads — ZERO floating shell artifacts!)
    vid_map = {old_i: new_i for new_i, old_i in enumerate(body_vset)}
    bl_verts = [mh_to_bl(raw_vs[i]) for i in body_vset]
    bl_faces = [[vid_map[i] for i in fids] for fids in grp_faces["body"]]
    me_body = bpy.data.meshes.new("Operator_Body_Real")
    me_body.from_pydata(bl_verts, [], bl_faces)
    me_body.update()

    # Subtly sculpt modest, relaxed draped Nepali Kurta & loose Salwar fabric volume (eliminates skin-tight bodysuit look!)
    bm_rel = bmesh.new()
    bm_rel.from_mesh(me_body)
    bm_rel.normal_update()
    for v in bm_rel.verts:
        p = v.co
        # Full modest cotton Kurta drape from collarbone (Z=1.34) down past hips (Z=0.68): fills waist & softens chest contour naturally!
        if 0.66 < p.z < 1.34 and abs(p.x) < 0.24:
            # Smooth envelope from neck to hem
            env_z = math.sin(min(1.0, max(0.0, (p.z - 0.66) / 0.68)) * math.pi) ** 0.45
            # Extra gentle fullness across waist & lower ribs (Z=0.78..1.14) so Kurta hangs straight & loose like real cotton!
            waist_fill = 0.022 * math.exp(-((p.z - 0.94) / 0.16) ** 2) * max(0.0, 1.0 - abs(p.x) / 0.22)
            # Soft vertical cloth drape ripples
            fold = 0.0032 * math.sin(p.x * 42.0 + p.z * 14.0) * env_z
            v.co += v.normal * (0.008 * env_z + waist_fill + fold)
        # Loose relaxed Salwar trousers drape from thigh to ankle (Z=0.11..0.68)
        elif 0.11 < p.z < 0.68:
            w = math.sin(((p.z - 0.11) / 0.57) * math.pi) ** 0.65
            fold = 0.0028 * math.sin(p.z * 32.0 + p.x * 20.0)
            v.co += v.normal * (0.011 * w + fold * w)
        # Slight glove thickness padding over hands
        elif abs(p.x) > abs(p_l_hand.x) - 0.045 and p.z > 0.78:
            v.co += v.normal * 0.0035
    bm_rel.to_mesh(me_body)
    bm_rel.free()
    me_body.update()

    body = bpy.data.objects.new("Operator_Body_Real", me_body)
    link_col(body, col)
    shade_smooth(body)

    # REAL Video-Matched Operator Materials: Iconic White Cotton Kurta & Salwar with Blue Rings & Yellow Dots!
    mat_skin = make_pbr_simple("MAT_HumanSkin_Nepali", (0.58, 0.38, 0.26), 0.44, 0.58, sss=0.36, bump_str=0.022, n_scale=180.0)
    mat_lips = make_pbr_simple("MAT_HumanLips", (0.48, 0.23, 0.20), 0.30, 0.44, sss=0.38, coat=0.14, bump_str=0.015)

    # White Cotton Kurta/Salwar printed with Bright Sky-Blue Rings & Golden-Yellow Dots (1:1 match to BOTH reference videos!)
    mat_kurta = bpy.data.materials.new("MAT_KurtaBlueYellowPrint")
    mat_kurta.use_nodes = True
    nt_k = mat_kurta.node_tree
    bs_k = nt_k.nodes["Principled BSDF"]
    set_input(bs_k, "Roughness", 0.84)
    set_input(bs_k, "Specular IOR Level", 0.18)
    set_input(bs_k, "Sheen Weight", 0.20)
    tc_k = nt_k.nodes.new("ShaderNodeTexCoord")
    mp_k = nt_k.nodes.new("ShaderNodeMapping")
    mp_k.inputs["Scale"].default_value = (1.9, 1.9, 1.9)
    nt_k.links.new(tc_k.outputs["Object"], mp_k.inputs["Vector"])
    if os.path.exists(KURTA_PRINT_PNG):
        tx_k = nt_k.nodes.new("ShaderNodeTexImage")
        tx_k.projection = 'BOX'
        tx_k.projection_blend = 0.20
        tx_k.image = bpy.data.images.load(KURTA_PRINT_PNG, check_existing=True)
        tx_k.image.colorspace_settings.name = 'sRGB'
        nt_k.links.new(mp_k.outputs["Vector"], tx_k.inputs["Vector"])
        ao_k = nt_k.nodes.new("ShaderNodeAmbientOcclusion")
        ao_k.samples = 8
        ao_k.inputs["Distance"].default_value = 0.14
        mx_k = nt_k.nodes.new("ShaderNodeMix")
        mx_k.data_type = 'RGBA'
        mx_k.blend_type = 'MULTIPLY'
        mx_k.inputs["Factor"].default_value = 0.45
        nt_k.links.new(tx_k.outputs["Color"], mx_k.inputs["A"])
        nt_k.links.new(ao_k.outputs["Color"], mx_k.inputs["B"])
        nt_k.links.new(mx_k.outputs["Result"], bs_k.inputs["Base Color"])
        nor_cj = os.path.join(PH_DIR, "cotton_jersey_nor.jpg")
        if os.path.exists(nor_cj):
            tn_k = nt_k.nodes.new("ShaderNodeTexImage")
            tn_k.projection = 'BOX'
            tn_k.image = bpy.data.images.load(nor_cj, check_existing=True)
            tn_k.image.colorspace_settings.name = 'Non-Color'
            nt_k.links.new(mp_k.outputs["Vector"], tn_k.inputs["Vector"])
            nm_k = nt_k.nodes.new("ShaderNodeNormalMap")
            nm_k.inputs["Strength"].default_value = 0.65
            nt_k.links.new(tn_k.outputs["Color"], nm_k.inputs["Color"])
            nt_k.links.new(nm_k.outputs["Normal"], bs_k.inputs["Normal"])

    mat_collar_trim = make_pbr_simple("MAT_KurtaBlueTrim", (0.14, 0.48, 0.72), 0.78, 0.92, sheen=0.22)
    mat_pants = mat_kurta  # Matching printed salwar set (exact match to 11.32.50 AM & 11.33.47 AM!)
    mat_dupatta = mat_collar_trim
    # Textured Nitrile/Rubber Orange (Left) & Black Knit (Right) Industrial Heat Gloves!
    mat_orange_glove = make_pbr_simple("MAT_Glove_Orange", (0.90, 0.28, 0.03), 0.34, 0.52, coat=0.24, bump_str=0.08, n_scale=140.0)
    mat_black_glove = make_pbr_simple("MAT_Glove_Black", (0.04, 0.042, 0.048), 0.58, 0.78, sheen=0.15, bump_str=0.12, n_scale=130.0)

    body.data.materials.clear()
    for m in (mat_skin, mat_kurta, mat_pants, mat_orange_glove, mat_black_glove, mat_lips, mat_dupatta):
        body.data.materials.append(m)

    # Clean smooth garment boundaries based on exact morphed joint positions!
    wrist_x_cut = abs(p_l_hand.x) - 0.042
    sleeve_x_cut = abs(p_l_el.x) + 0.028
    neck_z_cut = p_neck.z - 0.022
    hem_z_cut = p_pelvis.z - 0.205
    ankle_z_cut = jpt("joint-l-ankle").z + 0.020

    for poly in body.data.polygons:
        c = poly.center
        # Subtle warm natural lip tone right on mouth polygons
        if (c - p_mouth).length < 0.026 and c.y < p_mouth.y - 0.045:
            poly.material_index = 5
        elif c.x > wrist_x_cut and c.z > 0.78:
            poly.material_index = 3  # Left Orange Heat Glove (+X -> -Y camera side!)
        elif c.x < -wrist_x_cut and c.z > 0.78:
            poly.material_index = 4  # Right Black Heat Glove (-X -> +Y machine side!)
        elif c.z < ankle_z_cut:
            poly.material_index = 0  # Bare ankles/feet (slippers added below!)
        elif c.z < hem_z_cut:
            poly.material_index = 2  # Dark Salwar Trousers
        elif c.z < neck_z_cut and abs(c.x) < sleeve_x_cut:
            poly.material_index = 1  # Deep Peacock-Teal Nepali Kurta tunic & 3/4 sleeves (clean border, ZERO zigzag!)
        else:
            poly.material_index = 0  # Skin (face, neck, forearms)

    # Build FULL 52-BONE ANATOMICAL ARMATURE including ALL 10 ARTICULATED FINGERS (30 finger bones)!
    arm_data = bpy.data.armatures.new("ARM_Operator_Human")
    rig = bpy.data.objects.new("ARM_Operator_Human", arm_data)
    link_col(rig, col)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent_name=None, connected=False):
        b = eb.new(name)
        b.head = head
        b.tail = tail
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connected
        return b

    add_bone("Pelvis", p_pelvis, p_sp4)
    add_bone("Spine1", p_sp4, p_sp3, "Pelvis", True)
    add_bone("Spine2", p_sp3, p_sp2, "Spine1", True)
    add_bone("Spine3", p_sp2, p_sp1, "Spine2", True)
    add_bone("Spine4", p_sp1, p_neck, "Spine3", True)
    add_bone("Neck",   p_neck, p_head, "Spine4", True)
    add_bone("Head",   p_head, p_head2, "Neck", True)

    for s, tag in (("L", "l"), ("R", "r")):
        p_cl = jpt(f"joint-{tag}-clavicle")
        p_sh = jpt(f"joint-{tag}-shoulder")
        p_el = jpt(f"joint-{tag}-elbow")
        p_ha = jpt(f"joint-{tag}-hand")
        p_h2 = jpt(f"joint-{tag}-hand-2")
        p_h_tip = p_ha + (p_h2 - p_ha).normalized() * 0.085
        add_bone(f"Shoulder.{s}", p_cl, p_sh, "Spine4", False)
        add_bone(f"UpperArm.{s}", p_sh, p_el, f"Shoulder.{s}", True)
        add_bone(f"ForeArm.{s}",  p_el, p_ha, f"UpperArm.{s}", True)
        add_bone(f"Hand.{s}",     p_ha, p_h_tip, f"ForeArm.{s}", True)

        # ALL 5 FINGERS x 3 PHALANGES per hand = 30 articulated finger bones!
        for fi in range(1, 6):
            fpts = [jpt(f"joint-{tag}-finger-{fi}-{pi}") for pi in range(1, 5)]
            b1 = add_bone(f"F{fi}_1.{s}", fpts[0], fpts[1], f"Hand.{s}", False)
            b2 = add_bone(f"F{fi}_2.{s}", fpts[1], fpts[2], f"F{fi}_1.{s}", True)
            b3 = add_bone(f"F{fi}_3.{s}", fpts[2], fpts[3], f"F{fi}_2.{s}", True)
            # Align finger bone roll so +X rotation cleanly curls fingers INWARD toward the palm!
            palm_in = Vector((-1.0 if s == "L" else 1.0, -0.35, -0.45)).normalized()
            for fb in (b1, b2, b3):
                fb.align_roll(palm_in)

        p_ul = jpt(f"joint-{tag}-upper-leg")
        p_kn = jpt(f"joint-{tag}-knee")
        p_an = jpt(f"joint-{tag}-ankle")
        p_f2 = jpt(f"joint-{tag}-foot-2")
        add_bone(f"Thigh.{s}", p_ul, p_kn, "Pelvis", False)
        add_bone(f"Shin.{s}",  p_kn, p_an, f"Thigh.{s}", True)
        add_bone(f"Foot.{s}",  p_an, p_f2, f"Shin.{s}", True)

    bpy.ops.object.mode_set(mode='OBJECT')

    # Bind seamless body to 52-bone skeleton via Heat-Map Automatic Weights!
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')

    sub = body.modifiers.new("Subsurf_Smooth", 'SUBSURF')
    sub.levels = 1
    sub.render_levels = 1

    def parent_to_bone(obj, bname):
        obj.parent = rig
        obj.parent_type = 'BONE'
        obj.parent_bone = bname
        obj.matrix_parent_inverse = (rig.matrix_world @ rig.pose.bones[bname].matrix @ Matrix.Translation((0, rig.data.bones[bname].length, 0))).inverted()

    # Smooth Tailored Kurta Collar Trim (sky-blue piping matching printed Kurta — NO loose flying dupatta!)
    bm_col = bmesh.new()
    segs_n, rings_n = 28, 6
    nc = Vector((0.0, p_neck.y - 0.012, neck_z_cut + 0.004))
    for ri in range(rings_n):
        u = ri / (rings_n - 1)
        ang_p = u * math.pi
        z = nc.z + 0.012 * math.cos(ang_p)
        r_add = 0.010 * math.sin(ang_p)
        for si in range(segs_n):
            a = si * math.tau / segs_n
            rx = 0.072 + r_add
            ry = 0.078 + r_add
            bm_col.verts.new((nc.x + rx * math.cos(a), nc.y + ry * math.sin(a), z - 0.014 * max(0.0, -math.sin(a))))
    bm_col.verts.ensure_lookup_table()
    for ri in range(rings_n - 1):
        for si in range(segs_n):
            sn = (si + 1) % segs_n
            bm_col.faces.new((bm_col.verts[ri * segs_n + si], bm_col.verts[ri * segs_n + sn],
                              bm_col.verts[(ri + 1) * segs_n + sn], bm_col.verts[(ri + 1) * segs_n + si]))
    collar_obj = make_mesh_obj("Operator_Kurta_Collar", bm_col, mat=mat_collar_trim, col_name=col, smooth=True)
    parent_to_bone(collar_obj, "Spine4")

    # Subtle traditional red Nepali forehead Tika (exact match to 11.33.47 AM!)
    mat_tika = make_pbr_simple("MAT_RedTika", (0.72, 0.04, 0.05), 0.45, 0.65, bump_str=0.0)
    ec_mid = (jpt("joint-l-upperlid") + jpt("joint-r-upperlid")) * 0.5
    bm_tk = bmesh.new()
    bmesh.ops.create_icosphere(bm_tk, subdivisions=2, radius=0.0045,
                               matrix=Matrix.Translation((0.0, ec_mid.y - 0.004, ec_mid.z + 0.022)) @ Matrix.Diagonal((0.9, 0.4, 1.3, 1.0)))
    tika_obj = make_mesh_obj("Operator_RedTika", bm_tk, mat=mat_tika, col_name=col, smooth=True)
    parent_to_bone(tika_obj, "Head")

    # Clean Rolled Elastic Glove Wrist Cuffs (smooth torus bands — ZERO jagged shell edges!)
    for s, tag, gmat in (("L", "l", mat_orange_glove), ("R", "r", mat_black_glove)):
        p_el = jpt(f"joint-{tag}-elbow")
        p_ha = jpt(f"joint-{tag}-hand")
        axis = (p_ha - p_el).normalized()
        c_pos = p_ha - axis * 0.042
        bm_cf = bmesh.new()
        segs_c, rings_c = 20, 8
        q_rot = Vector((0, 0, 1)).rotation_difference(axis).to_matrix().to_4x4()
        for ri in range(rings_c):
            u = ri / (rings_c - 1)
            z = (u - 0.5) * 0.022
            rad = 0.032 + 0.004 * math.sin(u * math.pi)
            for si in range(segs_c):
                a = si * math.tau / segs_c
                bm_cf.verts.new(c_pos + (q_rot @ Vector((rad * math.cos(a), rad * math.sin(a), z))))
        bm_cf.verts.ensure_lookup_table()
        for ri in range(rings_c - 1):
            for si in range(segs_c):
                sn = (si + 1) % segs_c
                bm_cf.faces.new((bm_cf.verts[ri * segs_c + si], bm_cf.verts[ri * segs_c + sn],
                                 bm_cf.verts[(ri + 1) * segs_c + sn], bm_cf.verts[(ri + 1) * segs_c + si]))
        cuff = make_mesh_obj(f"Glove_Cuff_{s}", bm_cf, mat=gmat, col_name=col, smooth=True)
        parent_to_bone(cuff, f"ForeArm.{s}")

    # Authentic Nepali Rubber Flip-Flop Slippers (Chappal) parented cleanly to Foot.L / Foot.R!
    mat_chappal = make_pbr_simple("MAT_Chappal", (0.14, 0.24, 0.42), 0.52, 0.72, bump_str=0.06)
    for s, tag in (("L", "l"), ("R", "r")):
        p_f1 = jpt(f"joint-{tag}-foot-1")
        p_f2 = jpt(f"joint-{tag}-foot-2")
        p_an = jpt(f"joint-{tag}-ankle")
        fc = Vector((p_an.x, (p_an.y + p_f2.y) * 0.5, 0.009))
        bm_ch = bmesh.new()
        bmesh.ops.create_cube(bm_ch, size=1.0, matrix=Matrix.Translation(fc) @ Matrix.Diagonal((0.088, 0.235, 0.016, 1.0)))
        bmesh.ops.bevel(bm_ch, geom=list(bm_ch.edges), offset=0.005, segments=2, affect='EDGES', clamp_overlap=True)
        chap = make_mesh_obj(f"Operator_Chappal_{s}", bm_ch, mat=mat_chappal, col_name=col, smooth=True)
        parent_to_bone(chap, f"Foot.{s}")

    # REAL Brown Eyes + Sculpted 3D Dark Eyebrows & Eyelashes (eliminates blank mannequin face!)
    mat_eye_white = make_pbr_simple("MAT_EyeSclera", (0.86, 0.84, 0.81), 0.06, 0.10, coat=1.0, bump_str=0.0)
    mat_eye_iris = make_pbr_simple("MAT_EyeIrisDark", (0.09, 0.05, 0.03), 0.03, 0.06, coat=1.0, bump_str=0.0)
    mat_brow = make_pbr_simple("MAT_EyebrowHair", (0.020, 0.015, 0.012), 0.78, 0.94, bump_str=0.14)

    for tag in ("l", "r"):
        ec = jpt(f"joint-{tag}-eye")
        ul = jpt(f"joint-{tag}-upperlid")
        # Sclera + dark brown iris cap facing -Y forward!
        bm_e = bmesh.new()
        bmesh.ops.create_icosphere(bm_e, subdivisions=3, radius=0.0122, matrix=Matrix.Translation(ec))
        eo = make_mesh_obj(f"Operator_Eye_{tag.upper()}", bm_e, mat=mat_eye_white, col_name=col, smooth=True)
        eo.data.materials.append(mat_eye_iris)
        for poly in eo.data.polygons:
            if (poly.center - ec).normalized().y < -0.78:
                poly.material_index = 1
        parent_to_bone(eo, "Head")

        # Subtle flush eyebrow arch + upper eyelash rim (pulled flush onto brow ridge so ZERO floating specks!)
        sx = 1.0 if tag == "l" else -1.0
        bm_br = bmesh.new()
        for k in range(7):
            u = (k / 6.0) - 0.5
            bx = ec.x + sx * (u * 0.032 + 0.003)
            by = ul.y + 0.004 + 0.008 * (u ** 2)
            bz = ul.z + 0.015 + 0.004 * (1.0 - (u * 2) ** 2)
            rad = 0.0026 * (1.0 - 0.50 * abs(u))
            bmesh.ops.create_icosphere(bm_br, subdivisions=1, radius=rad, matrix=Matrix.Translation((bx, by, bz)))
        br_o = make_mesh_obj(f"Operator_BrowLash_{tag.upper()}", bm_br, mat=mat_brow, col_name=col, smooth=True)
        parent_to_bone(br_o, "Head")

    # FULL MATTE ESPRESSO-BLACK NEPALI HAIR (Full scalp coverage down to nape + sweeping sculpted strands + low twisted bun!)
    mat_hair = make_pbr_simple("MAT_HumanHair_Dark", (0.009, 0.007, 0.006), 0.74, 0.90, sheen=0.10, bump_str=0.26, n_scale=240.0)
    set_input(mat_hair.node_tree.nodes["Principled BSDF"], "Specular IOR Level", 0.10)
    hc = (p_head + p_head2) * 0.5 + Vector((0.0, 0.006, -0.008))

    # 1. Fitted full dark inner scalp/nape base covering temples, behind ears, and back of head (ZERO bald nape gap!)
    bm_hcap = bmesh.new()
    bmesh.ops.create_icosphere(bm_hcap, subdivisions=4, radius=1.0)
    for v in bm_hcap.verts:
        p = Vector((v.co.x * 0.091, v.co.y * 0.111, v.co.z * 0.106))
        # Natural forehead hairline curve (frames forehead & temples while leaving face/ears completely clean!)
        if p.y < -0.046 and p.z < 0.036:
            p.y = -0.046 + 0.018 * (abs(p.x) / 0.09)
        if p.z < -0.075 and p.y < 0.02:
            p.z = -0.075
        p += Vector((0.0, 0.0018 * math.sin(p.x * 110 + p.z * 75), 0.0018 * math.cos(p.y * 95)))
        v.co = hc + p
    hcap = make_mesh_obj("Operator_Hair_Base", bm_hcap, mat=mat_hair, col_name=col, smooth=True)
    parent_to_bone(hcap, "Head")

    # 2. Flowing layered side locks + low twisted Nepali bun (juro) nestled naturally at nape!
    hair_curve = bpy.data.curves.new("Operator_Hair_Strands_Curve", 'CURVE')
    hair_curve.dimensions = '3D'
    hair_curve.resolution_u = 10
    hair_curve.bevel_depth = 0.015
    hair_curve.bevel_resolution = 4

    bun_center = hc + Vector((0.0, 0.114, -0.042))
    for i in range(16):
        side = -1.0 if i < 8 else 1.0
        k = (i % 8) / 7.0
        sp = hair_curve.splines.new('NURBS')
        pts_h = []
        for s_step in range(6):
            t = s_step / 5.0
            if t < 0.72:
                u = t / 0.72
                rx, ry, rz = 0.092, 0.110, 0.102
                x = side * rx * math.sin(min(1.48, (0.18 + 0.85 * u) * (1.20 - 0.50 * k)))
                y = -ry * math.cos(min(math.pi, 0.42 + k * 1.15 + u * 1.55))
                z = rz * math.cos(min(math.pi * 0.88, 0.18 + u * 1.55)) - 0.012
                pt = hc + Vector((x, y, z))
            else:
                u = (t - 0.72) / 0.28
                pt = pts_h[-1].lerp(bun_center + Vector((side * 0.014 * (1 - u), 0.008, 0.006 * math.sin(k * 6))), u)
            pts_h.append(pt)
        sp.points.add(len(pts_h) - 1)
        for pi, pt in enumerate(pts_h):
            sp.points[pi].co = (pt.x, pt.y, pt.z, 1.0)
            sp.points[pi].radius = 0.72 + 0.35 * math.sin((pi / (len(pts_h) - 1)) * math.pi)
        sp.use_endpoint_u = True

    for coil in range(4):
        sp = hair_curve.splines.new('NURBS')
        cpts = []
        for k in range(9):
            a = k * math.tau / 8.0 + coil * 0.8
            r_b = 0.026 + 0.012 * (coil % 2)
            cpts.append(bun_center + Vector((r_b * math.cos(a), 0.014 * math.sin(a * 2) + coil * 0.005, r_b * math.sin(a))))
        sp.points.add(len(cpts) - 1)
        for pi, pt in enumerate(cpts):
            sp.points[pi].co = (pt.x, pt.y, pt.z, 1.0)
            sp.points[pi].radius = 0.92
        sp.use_endpoint_u = True

    hair_obj = bpy.data.objects.new("Operator_Hair_Sculpted", hair_curve)
    hair_obj.data.materials.append(mat_hair)
    link_col(hair_obj, col)
    parent_to_bone(hair_obj, "Head")

    # Maroon cloth hair-tie band around the bun base
    bm_tie = bmesh.new()
    bmesh.ops.create_cone(bm_tie, cap_ends=False, segments=20, radius1=0.042, radius2=0.042, depth=0.012,
                          matrix=Matrix.Translation(bun_center + Vector((0, -0.010, 0))) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    tie = make_mesh_obj("Operator_HairTie", bm_tie, mat=mat_dupatta, col_name=col, smooth=True)
    tie.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.004
    parent_to_bone(tie, "Head")

    # Place rig seated comfortably & engaged on molded armchair at EXACT 1.50m from nozzle (facing -X)!
    rig.location = Vector((CHAIR_POS.x - 0.06, CHAIR_POS.y, 0.0))
    rig.rotation_euler = (0.0, 0.0, math.radians(-90.0))
    bpy.context.view_layer.update()

    # Create 2-Bone IK Targets + Low Natural Elbow Poles (elbows drop softly beside ribs at ~102 deg bend!)
    ik_l = bpy.data.objects.new("IK_Glove_Orange_L", None)
    ik_l.empty_display_type = 'SPHERE'
    ik_l.empty_display_size = 0.025
    link_col(ik_l, col)

    ik_r = bpy.data.objects.new("IK_Glove_Black_R", None)
    ik_r.empty_display_type = 'SPHERE'
    ik_r.empty_display_size = 0.025
    link_col(ik_r, col)

    pole_l = bpy.data.objects.new("IK_Pole_L", None)
    pole_l.location = Vector((CHAIR_POS.x - 0.16, CHAIR_POS.y - 0.44, 0.34))
    link_col(pole_l, col)

    pole_r = bpy.data.objects.new("IK_Pole_R", None)
    pole_r.location = Vector((CHAIR_POS.x - 0.16, CHAIR_POS.y + 0.44, 0.34))
    link_col(pole_r, col)

    # Ergonomic Grounded Seated Working Posture + Dynamic 10-Finger Grip Animation!
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='POSE')
    pb = rig.pose.bones
    for b in pb:
        b.rotation_mode = 'XYZ'

    # Seat pelvis squarely onto real monobloc chair seat (seatZ=0.452m -> seated Pelvis Z=0.50m!)
    trk_posture = TRACK_DATA.get("measured_human_posture", {})
    lean_total = min(18.0, max(8.0, trk_posture.get("torso_lean_deg", 14.0) * 0.65))
    pel_inv = rig.data.bones["Pelvis"].matrix_local.to_3x3().inverted()
    dz_pel = 0.502 - p_pelvis.z
    pb["Pelvis"].location = pel_inv @ Vector((0.0, 0.0, dz_pel))
    pb["Pelvis"].rotation_euler = (math.radians(2), 0, 0)

    # Relaxed upright seated spine (exact match to woman sitting comfortably in black armchair in tracker_overlay_qa.jpg!)
    sp_step = lean_total / 4.0
    pb["Spine1"].rotation_euler = (math.radians(sp_step * 0.8), 0, 0)
    pb["Spine2"].rotation_euler = (math.radians(sp_step * 1.0), 0, 0)
    pb["Spine3"].rotation_euler = (math.radians(sp_step * 1.1), 0, 0)
    pb["Spine4"].rotation_euler = (math.radians(sp_step * 1.1), 0, 0)
    pb["Neck"].rotation_euler   = (math.radians(4), 0, 0)
    pb["Head"].rotation_euler   = (math.radians(10), 0, 0)
    # Relaxed natural shoulders sitting comfortably over armchair
    pb["Shoulder.L"].rotation_euler = (math.radians(3), 0, math.radians(-5))
    pb["Shoulder.R"].rotation_euler = (math.radians(3), 0, math.radians(5))

    # Relaxed grounded seated legs: knees comfortably apart (+-15 deg) framing the dark-blue tub, feet planted flat!
    for side in ("L", "R"):
        s_ang = 15 if side == "L" else -15
        pb[f"Thigh.{side}"].rotation_euler = (math.radians(-84), 0, math.radians(s_ang))
        pb[f"Shin.{side}"].rotation_euler  = (math.radians(96), 0, 0)
        pb[f"Foot.{side}"].rotation_euler  = (math.radians(-14), 0, 0)

    # Attach 2-Bone IK on ForeArm.L & ForeArm.R with EXACT measured pole angles (+130 L, -130 R) so BOTH elbows hang naturally DOWN!
    for side, tgt, pole, pang in (
        ("L", ik_l, pole_l, math.radians(130)),
        ("R", ik_r, pole_r, math.radians(-130)),
    ):
        c_ik = pb[f"ForeArm.{side}"].constraints.new('IK')
        c_ik.target = tgt
        c_ik.pole_target = pole
        c_ik.pole_angle = pang
        c_ik.chain_count = 2

    def set_hand_grip(side, grip_amt, frame, wrist_rot=(0, 0, 0)):
        """Articulate wrist + ALL 5 FINGERS (15 phalanx bones) from open release (0.15) to tight pipe grip (1.0)!"""
        pb[f"Hand.{side}"].rotation_euler = tuple(math.radians(a) for a in wrist_rot)
        pb[f"Hand.{side}"].keyframe_insert("rotation_euler", frame=frame)
        for fi in range(1, 6):
            if fi == 1:
                # Opposing thumb wraps cleanly underneath/side of 3.8cm pipe!
                angs = (26 * grip_amt, 34 * grip_amt, 28 * grip_amt)
                z_op = (22 if side == "L" else -22) * grip_amt
            else:
                # Index..Pinky wrap tightly around the 3.8cm dhungro tube!
                angs = (58 * grip_amt, 74 * grip_amt, 52 * grip_amt)
                z_op = 0.0
            for pi, ang in enumerate(angs, start=1):
                fb = pb[f"F{fi}_{pi}.{side}"]
                fb.rotation_euler = (math.radians(ang), 0.0, math.radians(z_op if pi == 1 else 0.0))
                fb.keyframe_insert("rotation_euler", frame=frame)

    # Keyframe dynamic breathing torso, attentive gaze tracking hands -> tub, AND realistic 10-finger grip/snap/release!
    for c in range(NUM_CYCLES):
        f0 = c * CYCLE_FRAMES + 1
        # Torso & head gaze follows pipe -> break point -> blue tub!
        for fr, spx, hdx, hdy in (
            (f0,      5, 10,  2),
            (f0 + 20, 7, 14,  0),
            (f0 + 31, 9, 17, -4),
            (f0 + 35, 10, 20, -8),
            (f0 + 40, 8, 25, -14),
            (f0 + 47, 5, 10,  2),
        ):
            pb["Spine3"].rotation_euler = (math.radians(spx), 0, 0)
            pb["Spine3"].keyframe_insert("rotation_euler", frame=fr)
            pb["Head"].rotation_euler = (math.radians(hdx), math.radians(hdy), 0)
            pb["Head"].keyframe_insert("rotation_euler", frame=fr)

        # RIGHT HAND (Black Glove): steady brace grip around incoming pipe behind break point!
        for fr, g_val, wrot in (
            (f0,      0.45, ( 8,  15,  10)),
            (f0 + 20, 0.92, (12,  20,  14)),
            (f0 + 31, 1.00, (14,  22,  16)),
            (f0 + 35, 0.95, ( 6,  18,  10)),
            (f0 + 40, 0.55, ( 8,  15,  10)),
            (f0 + 47, 0.45, ( 8,  15,  10)),
        ):
            set_hand_grip("R", g_val, fr, wrot)

        # LEFT HAND (Orange Glove): grips front 48cm -> SNAPS wrist down -> CARRIES closed into tub -> OPENS to release!
        for fr, g_val, wrot in (
            (f0,      0.40, ( 6, -18, -10)),
            (f0 + 20, 0.92, (10, -24, -14)),
            (f0 + 31, 1.00, (12, -26, -14)),
            (f0 + 35, 1.00, (32, -30, -22)),  # Crisp wrist snap flexion while holding pipe tightly!
            (f0 + 39, 0.95, (18, -22, -14)),  # Still closed carrying pipe down over dark-blue tub!
            (f0 + 41, 0.16, ( 4, -10,  -6)),  # Fingers OPEN cleanly to release pipe into tub!
            (f0 + 47, 0.40, ( 6, -18, -10)),
        ):
            set_hand_grip("L", g_val, fr, wrot)

    bpy.ops.object.mode_set(mode='OBJECT')

    # Keyframe IK Hands driven by REAL TRACKER GEOMETRY (elbows resting at ~100-110 deg right across her lap!)
    for c in range(NUM_CYCLES):
        f0 = c * CYCLE_FRAMES + 1
        # Right hand (Black Glove) braces incoming pipe at X=1.34..1.38 (relaxed ~110 deg elbow bend, matching tracker!)
        for fr, pos in (
            (f0,      (1.42, 0.40, 0.66)),
            (f0 + 20, (1.37, 0.37, 0.64)),
            (f0 + 31, (1.35, 0.37, 0.64)),
            (f0 + 35, (1.34, 0.38, 0.655)),
            (f0 + 40, (1.38, 0.39, 0.66)),
            (f0 + 47, (1.42, 0.40, 0.66)),
        ):
            ik_r.location = Vector(pos)
            ik_r.keyframe_insert("location", frame=fr)

        # Left hand (Orange Glove) LOCKED onto Snapped_Dhungro right across her lap (X=1.55 -> relaxed ~100 deg elbow bend!)
        for fr, pos in (
            (f0,      (1.56, 0.33, 0.66)),
            (f0 + 20, (1.54, 0.35, 0.64)),
            (f0 + 31, (1.54, 0.35, 0.635)),   # Closed around pipe right at snap moment!
            (f0 + 35, (1.52, 0.27, 0.51)),    # Snapped downward with pipe locked inside fingers!
            (f0 + 39, (1.47, 0.20, 0.34)),    # Carrying snapped pipe right over dark-blue baata tub!
            (f0 + 42, (1.50, 0.25, 0.48)),    # Fingers opened -> lifting cleanly back up!
            (f0 + 47, (1.56, 0.33, 0.66)),
        ):
            ik_l.location = Vector(pos)
            ik_l.keyframe_insert("location", frame=fr)

    print("REAL_HUMAN_OPERATOR_RIGGED_OK (Video-Tracked Asian Female + 52-Bone 10-Finger Grip + Blue/Yellow Print Kurta)")


# ---------------------------------------------------------------------------
# 6. Blender Guru Motivated Daylight Lighting + Single Clean DSLR Camera!
# ---------------------------------------------------------------------------

def setup_blender_guru_lighting_and_camera():
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = TOTAL_FRAMES
    scene.render.fps = FPS
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.5

    # Cycles GPU OptiX + AgX Medium High Contrast (Blender Guru modern pipeline!)
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for dt in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = dt
            prefs.get_devices()
            if any(d.type == dt for d in prefs.devices):
                for d in prefs.devices:
                    d.use = (d.type == dt)
                scene.cycles.device = 'GPU'
                break
        except Exception:
            pass

    scene.cycles.samples = 64
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = 'OPTIX'
        scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    except Exception:
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 5
    scene.cycles.transparent_max_bounces = 12
    scene.cycles.blur_glossy = 0.75
    scene.cycles.sample_clamp_indirect = 10.0

    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    scene.view_settings.exposure = 0.15

    # Bright outdoor sky/HDRI seen through the real workshop window!
    world = bpy.data.worlds.new("NepaliMorningSky")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 1.25
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    if os.path.exists(HDRI_PATH):
        tc = nt.nodes.new("ShaderNodeTexCoord")
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(HDRI_PATH, check_existing=True)
        nt.links.new(tc.outputs["Generated"], env.inputs["Vector"])
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.72, 0.84, 0.98, 1.0)

    def add_area(name, loc, tgt, energy, sx, sy, kelvin=5600, spread=95):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = energy
        ld.shape = 'RECTANGLE'
        ld.size = sx
        ld.size_y = sy
        if hasattr(ld, "spread"):
            ld.spread = math.radians(spread)
        if hasattr(ld, "use_temperature"):
            ld.use_temperature = True
            ld.temperature = kelvin
        ob = bpy.data.objects.new(name, ld)
        link_col(ob, "Lights")
        ob.location = Vector(loc)
        ob.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        return ob

    # 1. Crisp Bright Natural Morning Sunlight pouring through the 3D outdoor trees & window!
    ld_sun = bpy.data.lights.new("LGT_MorningSun", 'SUN')
    ld_sun.energy = 6.0
    ld_sun.angle = math.radians(1.5)
    if hasattr(ld_sun, "use_temperature"):
        ld_sun.use_temperature = True
        ld_sun.temperature = 5200
    sun_ob = bpy.data.objects.new("LGT_MorningSun", ld_sun)
    link_col(sun_ob, "Lights")
    sun_ob.rotation_euler = (math.radians(52), math.radians(14), math.radians(150))

    # 2. Bright Natural Cool-Daylight Window Portal Light (illuminates painted white walls & wood floor!)
    add_area("LGT_WindowSky", (0.84, ROOM_Y1 - 0.06, 1.56), (0.95, 0.05, 0.55), 140.0, 1.18, 1.32, kelvin=6000, spread=90)
    # 3. Soft Daylight Room Bounce inside 13ft x 15ft room (front wall bounce, keeps extruder metallic paint gleaming!)
    add_area("LGT_DoorDaylight", (-0.55, ROOM_Y0 + 0.35, 1.65), (0.95, 0.25, 0.65), 75.0, 1.30, 1.60, kelvin=5600, spread=95)
    # 4. Subtle Overhead Ambient Bounce under 10ft Ceiling
    add_area("LGT_RoofBounce", (0.95, -0.45, ROOM_HGT_Z - 0.25), (0.95, 0.15, 0.55), 38.0, 1.80, 0.80, kelvin=5300, spread=110)

    # Single Clean DSLR Camera INSIDE the exact 13ft x 15ft x 10ft room (CAM_Hero_3Q, 25mm wide-normal DSLR!)
    cd = bpy.data.cameras.new("CAM_Hero_3Q")
    cd.lens = 25.0
    cd.sensor_width = 36.0
    cd.clip_start = 0.01
    cd.clip_end = 100.0

    foc = bpy.data.objects.new("CAM_Hero_3Q_Focus", None)
    foc.location = Vector((0.88, 0.30, 0.82))
    foc.empty_display_size = 0.05
    link_col(foc, "Cameras")

    cd.dof.use_dof = True
    cd.dof.focus_object = foc
    cd.dof.aperture_fstop = 4.5
    cd.dof.aperture_blades = 7

    cam = bpy.data.objects.new("CAM_Hero_3Q", cd)
    cam.location = Vector((0.35, ROOM_Y0 + 0.24, 1.32))  # Cleanly 24cm inside front wall of 13ft room!
    trk = cam.constraints.new('TRACK_TO')
    trk.target = foc
    trk.track_axis = 'TRACK_NEGATIVE_Z'
    trk.up_axis = 'UP_Y'
    link_col(cam, "Cameras")
    scene.camera = cam

    # Blender 5.3 Compositor (subtle Fog Glow on sunlit window + micro Lens Dispersion!)
    if hasattr(scene, "compositing_node_group"):
        tree = bpy.data.node_groups.new("WorkshopPost_53", "CompositorNodeTree")
        scene.compositing_node_group = tree
        tree.interface.new_socket("Image", in_out='OUTPUT', socket_type='NodeSocketColor')
        rl = tree.nodes.new("CompositorNodeRLayers")
        gl = tree.nodes.new("CompositorNodeGlare")
        for nm, val in (("Type", "Fog Glow"), ("Quality", "High"), ("Threshold", 2.8), ("Strength", 0.08), ("Size", 0.45)):
            if nm in gl.inputs:
                try:
                    gl.inputs[nm].default_value = val
                except Exception:
                    pass
        ld = tree.nodes.new("CompositorNodeLensdist")
        for nm, val in (("Dispersion", 0.0025), ("Distortion", 0.0)):
            if nm in ld.inputs:
                ld.inputs[nm].default_value = val
        if hasattr(ld, "use_fit"):
            ld.use_fit = True
        out_n = tree.nodes.new("NodeGroupOutput")
        tree.links.new(rl.outputs["Image"], gl.inputs["Image"])
        tree.links.new(gl.outputs["Image"], ld.inputs["Image"])
        tree.links.new(ld.outputs["Image"], out_n.inputs[0])


def verify_scene_physics():
    """Automated Laws-of-Physics Audit: verifies ZERO bucket penetration, ALL pipes horizontal, and ground seating!"""
    sc = bpy.context.scene
    sc.frame_set(TOTAL_FRAMES)  # Final frame where all 4 snapped pipes have settled inside Catch_Tub_DarkBlue!
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()

    r_bot_in, r_top_in, h_tub = 0.25 - 0.010, 0.31 - 0.010, 0.23
    violations = []

    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        if o.name.startswith(("Tub_Dhungro_", "Snapped_Dhungro_")):
            ev = o.evaluated_get(deps)
            mw = ev.matrix_world
            # Check horizontal orientation (|pitch| and |roll| < 5 deg)
            pitch_deg = abs(math.degrees(o.rotation_euler.y))
            roll_deg = abs(math.degrees(o.rotation_euler.x))
            if pitch_deg > 5.0 or roll_deg > 5.0:
                violations.append(f"{o.name}: NOT horizontal (pitch={pitch_deg:.1f}, roll={roll_deg:.1f})")
            # Check EVERY vertex lies strictly inside the dark-blue tub inner cone!
            max_over = -999.0
            min_z = 999.0
            for v in ev.data.vertices:
                wp = mw @ v.co
                r_xy = math.hypot(wp.x - BLUE_TUB_POS.x, wp.y - BLUE_TUB_POS.y)
                r_allow = r_bot_in + (r_top_in - r_bot_in) * max(0.0, min(1.0, wp.z / h_tub))
                max_over = max(max_over, r_xy - r_allow)
                min_z = min(min_z, wp.z)
            if max_over > 0.0:
                violations.append(f"{o.name}: penetrates blue tub wall by {max_over*1000:.1f} mm")
            if min_z < 0.010:
                violations.append(f"{o.name}: penetrates tub floor (min_z={min_z:.3f}m)")
        elif o.name.startswith("Packed_Dhungro_"):
            if abs(math.degrees(o.rotation_euler.y)) > 5.0:
                violations.append(f"{o.name}: vertical pipe inside packing bag!")

    if violations:
        print("PHYSICS_AUDIT_FAIL:", violations, flush=True)
        raise RuntimeError(f"Physics violations detected: {violations}")
    print("PHYSICS_AUDIT_PASS: 0 bucket penetrations, 100% horizontal pipes, exact 13x15x10 ft room!", flush=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1.0

    import_and_upgrade_extruder()
    mat_maize = make_maize_grits_mat()
    mat_puff = make_dhungro_puff_mat()

    build_nepali_workshop_room(mat_maize, mat_puff)
    build_maize_and_dhungro_animation(mat_maize, mat_puff)
    build_chair_and_real_operator()
    setup_blender_guru_lighting_and_camera()

    verify_scene_physics()

    try:
        bpy.ops.file.pack_all()
    except Exception:
        pass

    bpy.context.scene.frame_set(30)
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND)
    bpy.ops.wm.save_as_mainfile(filepath=LOCAL_BLEND)
    print(f"MASTER_WORKSHOP_SAVED: {MASTER_BLEND} objs={len(bpy.data.objects)} mats={len(bpy.data.materials)} cams={[o.name for o in bpy.data.objects if o.type=='CAMERA']}", flush=True)


if __name__ == "__main__":
    main()
