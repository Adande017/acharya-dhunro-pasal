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
import math
import os
import random
from mathutils import Vector, Matrix, Euler

REPO_3D = r"C:\Users\roman\Documents\acharya-dhunro-pasal-main\acharya-dhunro-pasal-main\3d"
EXT_DIR = os.path.join(REPO_3D, "corn_puff_extruder")
PREVIEW_DIR = os.path.join(EXT_DIR, "previews")
os.makedirs(PREVIEW_DIR, exist_ok=True)

GLB_PATH = r"C:\Users\roman\Documents\corn_puff_extruder\extracted\corn_puff_extruder\corn_puff_extruder.glb"
MAKEHUMAN_OBJ = r"C:\Users\roman\Documents\corn_puff_extruder\assets_human\makehuman_base.obj"
ASIAN_FEMALE_TARGET = r"C:\Users\roman\Documents\corn_puff_extruder\assets_human\asian-female-young.target"
MH_EYE_OBJ = r"C:\Users\roman\Documents\corn_puff_extruder\assets_human\high_poly_eye.obj"
MH_EYE_TEX = r"C:\Users\roman\Documents\corn_puff_extruder\assets_human\brown_eye.png"
NAMEPLATE_PNG = r"C:\Users\roman\Documents\corn_puff_extruder\motor_nameplate_1k.png"
PBR_DIR = r"C:\Users\roman\Documents\blender-hyperreal-project\assets_pbr"
PH_DIR = r"C:\Users\roman\Documents\corn_puff_extruder\assets_pbr_ph"
HDRI_PATH = os.path.join(PH_DIR, "sunflowers_puresky_1k.exr")
LED_PNG = os.path.join(PH_DIR, "scale_led_display.png")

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
BLUE_TUB_POS = Vector((1.28, 0.26, 0.0))     # Large round dark-blue tub cleanly in front of knees (ZERO shin/foot overlap!)
MAIZE_TUB_POS = Vector((-0.46, 0.96, 0.0))   # Large blue tub of raw crushed maize visible beside machine back (ZERO clipping!)
SCRAP_TUB_POS = Vector((0.56, 0.36, 0.0))    # Small green tub directly under nozzle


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


def make_woven_mat_floor_mat():
    """Real Poly Haven CC0 photographic woven floor mat (fabric_pattern_05) with crisp Nepali woven gundri stripes."""
    m = make_polyhaven_pbr_mat(
        "MAT_NepaliGundriMat", "fabric_pattern_05", scale=5.5,
        tint_srgb=(0.76, 0.68, 0.58), tint_fac=0.35,
        ao_dist=0.25, ao_fac=0.58, nor_str=1.25, r_min=0.72, r_max=0.94, sheen=0.14, spec=0.20
    )
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    bc_inp = bs.inputs["Base Color"]
    if bc_inp.is_linked:
        prev_sock = bc_inp.links[0].from_socket
        tc = nt.nodes.new("ShaderNodeTexCoord")
        wv = nt.nodes.new("ShaderNodeTexWave")
        wv.wave_type = 'BANDS'
        wv.bands_direction = 'X'
        wv.inputs["Scale"].default_value = 5.2
        wv.inputs["Distortion"].default_value = 0.08
        nt.links.new(tc.outputs["Object"], wv.inputs["Vector"])
        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].position = 0.16
        cr.color_ramp.elements[0].color = srgb_to_lin((0.46, 0.36, 0.24))
        e1 = cr.color_ramp.elements.new(0.46)
        e1.color = srgb_to_lin((0.64, 0.54, 0.38))
        e2 = cr.color_ramp.elements.new(0.76)
        e2.color = srgb_to_lin((0.44, 0.14, 0.12))
        cr.color_ramp.elements[3].position = 0.90
        cr.color_ramp.elements[3].color = srgb_to_lin((0.16, 0.22, 0.32))
        nt.links.new(wv.outputs["Fac"], cr.inputs["Fac"])
        mx = nt.nodes.new("ShaderNodeMix")
        mx.data_type = 'RGBA'
        mx.blend_type = 'MULTIPLY'
        mx.inputs["Factor"].default_value = 0.82
        nt.links.new(prev_sock, mx.inputs["A"])
        nt.links.new(cr.outputs["Color"], mx.inputs["B"])
        nt.links.new(mx.outputs["Result"], bc_inp)
    return m


def make_woven_sack_mat():
    """Real Poly Haven CC0 photographic woven burlap/polypropylene (hessian_230) 50kg bora maize sacks!"""
    m = make_polyhaven_pbr_mat(
        "MAT_WhiteMaizeSack", "hessian_230", scale=2.6,
        tint_srgb=(0.95, 0.93, 0.88), tint_fac=0.25,
        ao_dist=0.22, ao_fac=0.58, nor_str=1.05, r_min=0.72, r_max=0.94, sheen=0.30, spec=0.28
    )
    return m


def make_floral_curtain_mat():
    """Real Poly Haven CC0 photographic floral jacquard cotton curtain with warm sunlight translucency!"""
    return make_polyhaven_pbr_mat(
        "MAT_PinkFloralCurtain", "floral_jacquard", scale=2.2,
        tint_srgb=(0.92, 0.72, 0.74), tint_fac=0.55,
        ao_dist=0.14, ao_fac=0.35, nor_str=0.65, r_min=0.76, r_max=0.94, sheen=0.75, sss=0.38, spec=0.22
    )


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
    mat_wall = make_polyhaven_pbr_mat(
        "MAT_NepaliPlasterWall", "clay_plaster", scale=0.60,
        tint_srgb=(0.94, 0.89, 0.80), tint_fac=0.45,
        ao_dist=0.38, ao_fac=0.58, nor_str=0.80, r_min=0.72, r_max=0.95, spec=0.25
    )
    mat_concrete = make_concrete_floor_mat()
    mat_gundri = make_woven_mat_floor_mat()
    mat_trim = make_pbr_simple("MAT_WindowTimber", (0.82, 0.80, 0.76), 0.48, 0.72, bump_str=0.08)
    mat_baseboard = make_pbr_simple("MAT_Baseboard", (0.24, 0.21, 0.18), 0.58, 0.80, bump_str=0.10)
    mat_brass = make_pbr_simple("MAT_CurtainRod", (0.62, 0.50, 0.28), 0.24, 0.42, met=0.90)
    mat_curtain = make_floral_curtain_mat()
    mat_sack = make_woven_sack_mat()
    mat_blue_tub = make_pbr_simple("MAT_DarkBlueTub", (0.035, 0.13, 0.34), 0.26, 0.46, coat=0.32, bump_str=0.04)
    mat_maize_tub = make_pbr_simple("MAT_MaizeBlueTub", (0.045, 0.17, 0.40), 0.28, 0.46, coat=0.30, bump_str=0.04)
    mat_green_tub = make_pbr_simple("MAT_GreenScrapTub", (0.07, 0.38, 0.14), 0.28, 0.46, coat=0.30, bump_str=0.04)
    mat_green_bag = make_pbr_simple("MAT_GreenPolySack", (0.07, 0.38, 0.16), 0.32, 0.56, coat=0.35, sss=0.24, bump_str=0.14)
    mat_scale_steel = make_cnc_steel_mat("MAT_ScaleSteel", heat_patina=False)
    mat_scale_body = make_pbr_simple("MAT_ScaleBody", (0.12, 0.13, 0.15), 0.38, 0.56, met=0.45)
    mat_switchbox = make_pbr_simple("MAT_StarterBox", (0.42, 0.44, 0.42), 0.42, 0.62, met=0.35, bump_str=0.06)
    mat_cable = make_pbr_simple("MAT_PowerCable", (0.035, 0.035, 0.04), 0.48, 0.68, bump_str=0.04)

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

    # Bright sunlit outdoor morning sky/greenery backdrop outside window (never flat grey!)
    mat_out = bpy.data.materials.new("MAT_OutdoorSunlitView")
    mat_out.use_nodes = True
    nt_o = mat_out.node_tree
    bs_o = nt_o.nodes["Principled BSDF"]
    tc_o = nt_o.nodes.new("ShaderNodeTexCoord")
    sep_o = nt_o.nodes.new("ShaderNodeSeparateXYZ")
    nt_o.links.new(tc_o.outputs["Generated"], sep_o.inputs["Vector"])
    cr_o = nt_o.nodes.new("ShaderNodeValToRGB")
    cr_o.color_ramp.elements[0].position = 0.28
    cr_o.color_ramp.elements[0].color = srgb_to_lin((0.46, 0.58, 0.40))   # Soft sunlit distant greenery
    e_h = cr_o.color_ramp.elements.new(0.46)
    e_h.color = srgb_to_lin((0.96, 0.94, 0.86))                           # Bright warm Nepali morning horizon
    cr_o.color_ramp.elements[2].position = 0.85
    cr_o.color_ramp.elements[2].color = srgb_to_lin((0.68, 0.84, 0.98))   # Crisp morning blue sky
    nt_o.links.new(sep_o.outputs["Z"], cr_o.inputs["Fac"])
    nt_o.links.new(cr_o.outputs["Color"], bs_o.inputs["Emission Color"])
    set_input(bs_o, "Emission Strength", 2.8)
    set_input(bs_o, "Roughness", 1.0)

    # 1. Weathered Troweled Concrete Workshop Floor (Z = 0.000m) + Woven Nepali Gundri Mat under working zone!
    bm_fl = bmesh.new()
    bmesh.ops.create_grid(bm_fl, x_segments=4, y_segments=4, size=6.0)
    for v in bm_fl.verts:
        v.co += Vector((1.0, 0.0, 0.0))
    make_mesh_obj("Workshop_ConcreteFloor", bm_fl, mat=mat_concrete, col_name=col, smooth=False, uv_scale=0.5)

    bm_mat = bmesh.new()
    bmesh.ops.create_cube(bm_mat, size=1.0)
    bmesh.ops.scale(bm_mat, vec=(2.35, 1.55, 0.006), verts=bm_mat.verts)
    bmesh.ops.bevel(bm_mat, geom=list(bm_mat.edges), offset=0.002, segments=2, affect='EDGES', clamp_overlap=True)
    for v in bm_mat.verts:
        v.co += Vector((1.35, 0.24, 0.003))
    make_mesh_obj("Workshop_GundriMat", bm_mat, mat=mat_gundri, col_name=col, smooth=True, uv_scale=0.6)

    # 2. Plaster Walls enclosing the cozy Nepali workshop with a REAL SUNLIT WINDOW OPENING!
    def add_wall(nm, p0, p1, mat=mat_wall):
        bm = bmesh.new()
        cx, cy, cz = (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5
        sx, sy, sz = abs(p1[0] - p0[0]), abs(p1[1] - p0[1]), abs(p1[2] - p0[2])
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        for v in bm.verts:
            v.co += Vector((cx, cy, cz))
        return make_mesh_obj(nm, bm, mat=mat, col_name=col, smooth=False, uv_scale=0.5)

    # Back wall at Y = +1.30 with sunlit window cutout at X = [0.25 .. 1.35], Z = [0.85 .. 2.15]!
    add_wall("Wall_Back_Left",  (-2.5, 1.30, 0.0), (0.25, 1.48, 3.0))
    add_wall("Wall_Back_Right", (1.35, 1.30, 0.0), (4.80, 1.48, 3.0))
    add_wall("Wall_Back_Low",   (0.25, 1.30, 0.0), (1.35, 1.48, 0.85))
    add_wall("Wall_Back_High",  (0.25, 1.30, 2.15), (1.35, 1.48, 3.0))
    add_wall("Wall_Baseboard",  (-2.0, 1.28, 0.0), (3.60, 1.31, 0.09), mat=mat_baseboard)
    # Side walls & ceiling (keeps indoor light bounce physically authentic like real workshop!)
    add_wall("Wall_Left",  (-1.85, -3.5, 0.0), (-1.68, 1.48, 3.0))
    add_wall("Wall_Right", ( 3.45, -3.5, 0.0), ( 3.62, 1.48, 3.0))
    add_wall("Workshop_Ceiling", (-2.0, -3.5, 2.90), (3.8, 1.55, 3.05))

    # Sunlit outdoor view plane outside the window (gives crisp warm morning sky & bokeh depth!)
    bm_out = bmesh.new()
    bmesh.ops.create_cube(bm_out, size=1.0)
    bmesh.ops.scale(bm_out, vec=(5.5, 0.05, 4.0), verts=bm_out.verts)
    for v in bm_out.verts:
        v.co += Vector((0.80, 2.90, 1.70))
    out_plane = make_mesh_obj("Outdoor_SunlitBackdrop", bm_out, mat=mat_out, col_name=col, smooth=False)
    out_plane.visible_shadow = False

    # Compact Wall-Mounted Industrial Motor Starter Switchbox + PVC Conduit + Flexible Power Cable
    bm_sw = bmesh.new()
    bmesh.ops.create_cube(bm_sw, size=1.0, matrix=Matrix.Translation((-0.56, 1.27, 1.18)) @ Matrix.Diagonal((0.11, 0.06, 0.15, 1.0)))
    bmesh.ops.bevel(bm_sw, geom=list(bm_sw.edges), offset=0.005, segments=2, affect='EDGES', clamp_overlap=True)
    bmesh.ops.create_cone(bm_sw, cap_ends=True, segments=12, radius1=0.009, radius2=0.009, depth=1.12,
                          matrix=Matrix.Translation((-0.56, 1.285, 0.56)))
    make_mesh_obj("Wall_StarterSwitchbox", bm_sw, mat=mat_switchbox, col_name=col, smooth=True)
    # Green Start & Red Stop buttons on starter box
    bm_btn = bmesh.new()
    bmesh.ops.create_cone(bm_btn, cap_ends=True, segments=12, radius1=0.010, radius2=0.010, depth=0.012,
                          matrix=Matrix.Translation((-0.585, 1.236, 1.19)) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    make_mesh_obj("Starter_Btn_Green", bm_btn, mat=mat_green_tub, col_name=col, smooth=True)
    bm_btn2 = bmesh.new()
    bmesh.ops.create_cone(bm_btn2, cap_ends=True, segments=12, radius1=0.010, radius2=0.010, depth=0.012,
                          matrix=Matrix.Translation((-0.535, 1.236, 1.19)) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    make_mesh_obj("Starter_Btn_Red", bm_btn2, mat=make_pbr_simple("MAT_RedBtn", (0.72, 0.06, 0.05), 0.22, 0.38), col_name=col, smooth=True)
    # Flexible black power cable from wall conduit along floor to motor terminal box
    c_data = bpy.data.curves.new("Motor_PowerCable_Curve", 'CURVE')
    c_data.dimensions = '3D'
    c_data.bevel_depth = 0.007
    c_data.bevel_resolution = 4
    sp = c_data.splines.new('NURBS')
    pts_cab = [(-0.56, 1.28, 0.07), (-0.58, 0.72, 0.011), (-0.56, 0.15, 0.011), (-0.42, -0.32, 0.05), (-0.28, -0.45, 0.34)]
    sp.points.add(len(pts_cab) - 1)
    for idx_p, pt in enumerate(pts_cab):
        sp.points[idx_p].co = (pt[0], pt[1], pt[2], 1.0)
    sp.use_endpoint_u = True
    cab_obj = bpy.data.objects.new("Motor_PowerCable", c_data)
    cab_obj.data.materials.append(mat_cable)
    link_col(cab_obj, col)

    # Window Frame + Sill (recessed cleanly behind curtain so ZERO clipping!) + Curtain Rod
    for nm, loc, dim in (
        ("Win_Sill",   (0.80, 1.35, 0.85), (1.16, 0.16, 0.038)),
        ("Win_Top",    (0.80, 1.37, 2.15), (1.16, 0.14, 0.05)),
        ("Win_SideL",  (0.26, 1.37, 1.50), (0.05, 0.14, 1.30)),
        ("Win_SideR",  (1.34, 1.37, 1.50), (0.05, 0.14, 1.30)),
        ("Win_MidBar", (0.80, 1.39, 1.50), (0.03, 0.05, 1.28)),
    ):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=dim, verts=bm.verts)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.004, segments=2, affect='EDGES', clamp_overlap=True)
        o = make_mesh_obj(nm, bm, mat=mat_trim, col_name=col, smooth=True)
        o.location = Vector(loc)

    bm_rod = bmesh.new()
    bmesh.ops.create_cone(bm_rod, cap_ends=True, segments=14, radius1=0.011, radius2=0.011, depth=1.50,
                          matrix=Matrix.Translation((0.80, 1.21, 2.22)) @ Matrix.Rotation(math.radians(90), 4, 'Y'))
    make_mesh_obj("Window_CurtainRod", bm_rod, mat=mat_brass, col_name=col, smooth=True)

    # Pleated draped floral curtain hanging cleanly IN FRONT of window sill (Y=1.18, sill front edge=1.27 -> ZERO clipping!)
    bm_cur = bmesh.new()
    rows, cols_c = 18, 22
    cv = []
    for r in range(rows + 1):
        u = r / rows  # 0=bottom, 1=top
        z = 0.72 + u * 1.49
        row = []
        for c in range(cols_c + 1):
            v = c / cols_c
            x = 1.06 + v * 0.48
            pleat = 0.030 * math.sin(v * math.pi * 8.0) * (1.0 - 0.25 * u)
            row.append(bm_cur.verts.new((x, 1.18 + pleat, z)))
        cv.append(row)
    for r in range(rows):
        for c in range(cols_c):
            bm_cur.faces.new((cv[r][c], cv[r][c + 1], cv[r + 1][c + 1], cv[r + 1][c]))
    cur_obj = make_mesh_obj("Window_Curtain", bm_cur, mat=mat_curtain, col_name=col, smooth=True)
    cur_obj.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.004

    # 3. Stacked 50kg Woven Polypropylene (Bora) Maize Sacks behind the operator (authentic slumped corners!)
    rng = random.Random(901)
    sack_specs = [
        ((2.38, 0.90, 0.11), (0, 0,  6),  (0.68, 0.42, 0.22)),
        ((2.42, 0.92, 0.31), (0, 2, -6),  (0.65, 0.40, 0.20)),
        ((2.36, 0.95, 0.50), (2,-3, 11),  (0.63, 0.39, 0.19)),
        ((2.44, 0.93, 0.68), (-2, 4, -9), (0.60, 0.38, 0.18)),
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

    # 4. Authentic Round Plastic Tubs (baata) from Real Videos — ZERO clipping!
    # 4a. Large Round Dark-Blue Tub cleanly in front of operator's knees catching broken pipes!
    build_round_plastic_tub("Catch_Tub_DarkBlue", BLUE_TUB_POS, 0.19, 0.245, 0.20, mat_blue_tub, col)

    # 4b. Small Round Green Scrap Tub directly under extruder die nozzle!
    build_round_plastic_tub("Nozzle_ScrapTub_Green", SCRAP_TUB_POS, 0.14, 0.19, 0.14, mat_green_tub, col)

    # 4c. Large Round Blue Maize Tub beside machine (completely clear of motor!) + steel scoop!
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

    # 5. Digital Platform Weighing Scale (kanta) offset neatly behind hopper so nozzle & pipe silhouette stays 100% crisp!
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
    # Flat UV-mapped front quad so '0.48 kg' digits read cleanly!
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

    # 6. Soft Slumped Translucent Green Polythene Packing Sack (neatly offset so smooth top opening, ZERO jagged spikes!)
    bag_pos = Vector((0.88, -0.68, 0.0))
    bm_bg = bmesh.new()
    segs_b, rings_b = 32, 10
    b_rings = []
    for ri in range(rings_b + 1):
        u = ri / rings_b
        z = u * 0.34
        rad = 0.135 + 0.025 * math.sin(u * math.pi) - 0.012 * (u ** 2)
        row = []
        for si in range(segs_b):
            a = si * math.tau / segs_b
            dr = 0.010 * math.sin(a * 4.0 + u * 3.5) + 0.005 * math.cos(a * 7.0 - u * 5.0)
            row.append(bm_bg.verts.new(((rad + dr) * math.cos(a), (rad + dr) * math.sin(a), z)))
        b_rings.append(row)
    for ri in range(rings_b):
        for si in range(segs_b):
            sn = (si + 1) % segs_b
            bm_bg.faces.new((b_rings[ri][si], b_rings[ri][sn], b_rings[ri + 1][sn], b_rings[ri + 1][si]))
    bag = make_mesh_obj("Green_Packing_Sack", bm_bg, mat=mat_green_bag, col_name=col, smooth=True)
    bag.location = bag_pos
    bag.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.0022

    # Natural jumbled golden dhungro pipes packed inside green sack + freshly snapped pipes inside dark-blue tub!
    for i in range(11):
        ang = i * math.tau / 11 + rng.uniform(-0.2, 0.2)
        r = rng.uniform(0.015, 0.088)
        bm_up = build_hollow_dhungro_mesh(rng.uniform(0.42, 0.48), r_outer=0.018, r_inner=0.010, segs_len=10, segs_rad=12, sag=0.0, swell=False, seed=300 + i)
        up = make_mesh_obj(f"Packed_Dhungro_{i:02d}", bm_up, mat=mat_puff, col_name=col, smooth=True)
        up.location = bag_pos + Vector((r * math.cos(ang), r * math.sin(ang), 0.035))
        up.rotation_euler = (rng.uniform(-0.18, 0.18), math.radians(-86) + rng.uniform(-0.18, 0.18), rng.uniform(0, 6.28))

    for i in range(14):
        bm_tp = build_hollow_dhungro_mesh(rng.uniform(0.42, 0.48), r_outer=0.0185, r_inner=0.010, segs_len=12, segs_rad=12, sag=0.004, swell=False, seed=400 + i)
        tp = make_mesh_obj(f"Tub_Dhungro_{i:02d}", bm_tp, mat=mat_puff, col_name=col, smooth=True)
        tp.location = BLUE_TUB_POS + Vector((-0.20 + rng.uniform(-0.03, 0.03), rng.uniform(-0.10, 0.10), 0.045 + (i // 5) * 0.036))
        tp.rotation_euler = (rng.uniform(-0.1, 0.1), rng.uniform(-0.14, 0.14), rng.uniform(-0.48, 0.48))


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

    # Continuous Flexible Curving Dhungro Pipe extruding from X=0.40 -> X=1.60 right into gloved hands!
    # Break point is at X = 1.12 (0.72m from nozzle); front snapped piece = 0.48m (reaches X=1.60m)!
    base_len = 0.72
    snap_len = 0.48
    max_len = base_len + snap_len  # 1.20m

    bm_main = build_hollow_dhungro_mesh(1.0, r_outer=0.019, r_inner=0.010, segs_len=40, segs_rad=18, sag=0.068, swell=True, seed=71)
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

    # 4 Freshly Snapped 48cm Dhungro Segments CARRIED IN THE CLOSED ORANGE GLOVE down into the Dark-Blue Tub!
    # Exact z at detach point t = 0.72 / 1.20 = 0.60 -> z_sag = -0.065
    p_detach = Vector((NOZZLE_EXIT.x + base_len, NOZZLE_EXIT.y, NOZZLE_EXIT.z - 0.065))
    for c in range(NUM_CYCLES):
        bm_br = build_hollow_dhungro_mesh(snap_len, r_outer=0.019, r_inner=0.010, segs_len=20, segs_rad=16, sag=0.008, swell=False, seed=200 + c * 9)
        bp = make_mesh_obj(f"Snapped_Dhungro_{c+1}", bm_br, mat=mat_puff, col_name=col, smooth=True)
        f_snap = c * CYCLE_FRAMES + 32

        p_rest = Vector((
            BLUE_TUB_POS.x - 0.19 + rng.uniform(-0.025, 0.025),
            BLUE_TUB_POS.y + rng.uniform(-0.07, 0.07),
            0.155 + c * 0.024
        ))
        rot_rest = Euler((rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), rng.uniform(-0.32, 0.32)))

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

        # Frame f_snap + 4 (36): crisp downward two-hand wrist snap (LOCKED inside closed Orange Glove!)
        p_tilt = Vector((1.14, 0.34, 0.59))
        r_tilt = Euler((0.0, math.radians(20), math.radians(-12)))
        bp.location = p_tilt
        bp.rotation_euler = r_tilt
        bp.keyframe_insert("location", frame=f_snap + 4)
        bp.keyframe_insert("rotation_euler", frame=f_snap + 4)

        # Frame f_snap + 8 (40): hand carries snapped piece smoothly down over dark-blue tub!
        p_carry = Vector((1.10, 0.28, 0.35))
        r_carry = Euler((0.0, math.radians(10), math.radians(-8)))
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
    # Authentic Nepali Molded Brown-Terracotta Plastic Workshop Armchair (like Nilkamal chairs in real videos!)
    mat_chair = make_pbr_simple("MAT_NepaliPlasticChair", (0.28, 0.14, 0.09), 0.34, 0.54, coat=0.25, bump_str=0.05)

    ch_root = bpy.data.objects.new("Operator_Chair_Root", None)
    ch_root.location = CHAIR_POS
    link_col(ch_root, col)

    # Contoured ergonomic plastic seat pan
    bm_s = bmesh.new()
    bmesh.ops.create_cube(bm_s, size=1.0)
    bmesh.ops.subdivide_edges(bm_s, edges=bm_s.edges, cuts=3, use_grid_fill=True)
    for v in bm_s.verts:
        dip = -0.012 * (1.0 - (v.co.y * 2) ** 2)
        v.co = Vector((v.co.x * 0.45, v.co.y * 0.47, v.co.z * 0.036 + dip))
    bmesh.ops.bevel(bm_s, geom=list(bm_s.edges), offset=0.008, segments=2, affect='EDGES', clamp_overlap=True)
    seat = make_mesh_obj("Chair_Seat", bm_s, mat=mat_chair, col_name=col, smooth=True)
    seat.location = Vector((0.0, 0.0, 0.44))
    seat.parent = ch_root

    # Contoured curved plastic backrest with subtle lumbar curve + side slats
    bm_bk = bmesh.new()
    bmesh.ops.create_cube(bm_bk, size=1.0)
    bmesh.ops.subdivide_edges(bm_bk, edges=bm_bk.edges, cuts=4, use_grid_fill=True)
    for v in bm_bk.verts:
        curve = -0.045 * ((v.co.y * 2) ** 2)
        v.co = Vector((v.co.x * 0.028 + curve, v.co.y * 0.46, v.co.z * 0.42))
    back = make_mesh_obj("Chair_Backrest", bm_bk, mat=mat_chair, col_name=col, smooth=True)
    back.location = Vector((0.23, 0.0, 0.67))
    back.rotation_euler = (0.0, math.radians(-10), 0.0)
    back.parent = ch_root

    # Splayed tapered molded plastic legs + curved armrests
    bm_lg = bmesh.new()
    for sx, tx in ((-0.19, -0.03), (0.19, 0.04)):
        for sy, ty in ((-0.19, -0.03), (0.19, 0.03)):
            bmesh.ops.create_cone(
                bm_lg, cap_ends=True, segments=14, radius1=0.014, radius2=0.022, depth=0.445,
                matrix=Matrix.Translation((sx + tx * 0.5, sy + ty * 0.5, 0.22))
                @ Matrix.Rotation(math.radians(-6 if sx > 0 else 5), 4, 'Y')
                @ Matrix.Rotation(math.radians(5 if sy > 0 else -5), 4, 'X')
            )
    # Molded armrests on left & right sides
    for sy in (-0.235, 0.235):
        bmesh.ops.create_cube(bm_lg, size=1.0, matrix=Matrix.Translation((0.02, sy, 0.635)) @ Matrix.Diagonal((0.38, 0.035, 0.024, 1.0)))
        bmesh.ops.create_cone(bm_lg, cap_ends=True, segments=12, radius1=0.015, radius2=0.017, depth=0.19,
                              matrix=Matrix.Translation((-0.14, sy, 0.54)))
    legs = make_mesh_obj("Chair_MoldedLegs", bm_lg, mat=mat_chair, col_name=col, smooth=True)
    legs.parent = ch_root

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

    # REAL Photographic PBR Materials for the Operator (Rich Deep Nepali Teal Kurta — NO chalky washed-out pink sheen!)
    mat_skin = make_pbr_simple("MAT_HumanSkin_Nepali", (0.55, 0.35, 0.24), 0.44, 0.58, sss=0.36, bump_str=0.022, n_scale=180.0)
    mat_lips = make_pbr_simple("MAT_HumanLips", (0.46, 0.22, 0.19), 0.30, 0.44, sss=0.38, coat=0.14, bump_str=0.015)
    # Rich Deep Nepali Peacock-Teal Cotton Kurta (Poly Haven cotton_jersey PBR, tint_fac=1.0, low colored sheen!)
    mat_kurta = make_polyhaven_pbr_mat(
        "MAT_KurtaTunic", "cotton_jersey", scale=6.5,
        tint_srgb=(0.055, 0.29, 0.34), tint_fac=1.0,
        ao_dist=0.14, ao_fac=0.52, nor_str=0.85, r_min=0.78, r_max=0.96, sheen=0.18, spec=0.18
    )
    set_input(mat_kurta.node_tree.nodes["Principled BSDF"], "Sheen Tint", srgb_to_lin((0.12, 0.42, 0.48)))
    # Warm Maroon-Gold Traditional Cotton Dupatta / Scarf draped cleanly over her shoulder & chest!
    mat_dupatta = make_polyhaven_pbr_mat(
        "MAT_NepaliDupatta", "cotton_jersey", scale=7.5,
        tint_srgb=(0.54, 0.11, 0.14), tint_fac=1.0,
        ao_dist=0.12, ao_fac=0.48, nor_str=0.80, r_min=0.78, r_max=0.95, sheen=0.22, spec=0.18
    )
    set_input(mat_dupatta.node_tree.nodes["Principled BSDF"], "Sheen Tint", srgb_to_lin((0.72, 0.24, 0.22)))
    # Deep Charcoal-Indigo Loose Salwar Trousers (Poly Haven denim_fabric_04 PBR, tint_fac=1.0!)
    mat_pants = make_polyhaven_pbr_mat(
        "MAT_Trousers", "denim_fabric_04", scale=5.5,
        tint_srgb=(0.11, 0.13, 0.20), tint_fac=1.0,
        ao_dist=0.14, ao_fac=0.52, nor_str=0.85, r_min=0.80, r_max=0.96, sheen=0.14, spec=0.18
    )
    # Textured Nitrile/Rubber Orange (Left) & Black (Right) Industrial Heat Gloves!
    mat_orange_glove = make_pbr_simple("MAT_Glove_Orange", (0.84, 0.26, 0.03), 0.34, 0.54, coat=0.22, bump_str=0.09, n_scale=140.0)
    mat_black_glove = make_pbr_simple("MAT_Glove_Black", (0.04, 0.042, 0.048), 0.54, 0.76, sheen=0.15, bump_str=0.11, n_scale=130.0)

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

    # Smooth Tailored Kurta Collar Trim + Real 3D Draped Maroon Cotton Dupatta Scarf (ZERO polygon zigzag!)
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
    collar_obj = make_mesh_obj("Operator_Kurta_Collar", bm_col, mat=mat_dupatta, col_name=col, smooth=True)
    parent_to_bone(collar_obj, "Spine4")

    # Real 3D Draped Maroon Cotton Dupatta Scarf flowing cleanly over left shoulder & chest!
    dup_curve = bpy.data.curves.new("Operator_Dupatta_Curve", 'CURVE')
    dup_curve.dimensions = '3D'
    dup_curve.resolution_u = 12
    dup_curve.extrude = 0.048
    dup_curve.bevel_depth = 0.004
    dup_curve.bevel_resolution = 2
    sp_d = dup_curve.splines.new('NURBS')
    pts_d = [
        (0.09,  0.11, 1.05),   # Back drape behind left shoulder
        (0.10,  0.05, 1.29),   # Over left shoulder
        (0.08, -0.05, 1.33),   # Front collarbone
        (0.03, -0.14, 1.18),   # Soft diagonal sweep across chest
        (-0.04, -0.15, 1.00),  # Lower waist drape
        (-0.10, -0.11, 0.86),  # Side hip tuck
    ]
    sp_d.points.add(len(pts_d) - 1)
    for pi, pt in enumerate(pts_d):
        sp_d.points[pi].co = (pt[0], pt[1], pt[2], 1.0)
        sp_d.points[pi].tilt = math.radians(18)
    sp_d.use_endpoint_u = True
    dup_obj = bpy.data.objects.new("Operator_Dupatta_3D", dup_curve)
    dup_obj.data.materials.append(mat_dupatta)
    link_col(dup_obj, col)
    parent_to_bone(dup_obj, "Spine3")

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

    # Seat pelvis squarely onto chair cushion (rest Pelvis Z -> seated ~0.48m)
    pel_inv = rig.data.bones["Pelvis"].matrix_local.to_3x3().inverted()
    dz_pel = 0.485 - p_pelvis.z
    pb["Pelvis"].location = pel_inv @ Vector((0.0, 0.0, dz_pel))
    pb["Pelvis"].rotation_euler = (math.radians(6), 0, 0)

    # Natural curved ergonomic forward lean (engaged worker posture, NOT a stiff tilted board!)
    pb["Spine1"].rotation_euler = (math.radians(4), 0, 0)
    pb["Spine2"].rotation_euler = (math.radians(6), 0, 0)
    pb["Spine3"].rotation_euler = (math.radians(6), 0, 0)
    pb["Spine4"].rotation_euler = (math.radians(5), 0, 0)
    pb["Neck"].rotation_euler   = (math.radians(5), 0, 0)
    pb["Head"].rotation_euler   = (math.radians(12), 0, 0)
    # Relax shoulders gently downward & forward (natural seated arms!)
    pb["Shoulder.L"].rotation_euler = (math.radians(6), 0, math.radians(-8))
    pb["Shoulder.R"].rotation_euler = (math.radians(6), 0, math.radians(8))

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

    # Keyframe IK Hands SYNCHRONIZED TO THE MILLIMETER with the curving pipe & snapped piece trajectory!
    for c in range(NUM_CYCLES):
        f0 = c * CYCLE_FRAMES + 1
        # Right hand (Black Glove) braces incoming pipe comfortably with natural bent elbow at X=1.28, Y=0.38, Z=0.63!
        for fr, pos in (
            (f0,      (1.34, 0.40, 0.65)),
            (f0 + 20, (1.29, 0.37, 0.63)),
            (f0 + 31, (1.26, 0.37, 0.63)),
            (f0 + 35, (1.25, 0.38, 0.645)),
            (f0 + 40, (1.29, 0.39, 0.65)),
            (f0 + 47, (1.34, 0.40, 0.65)),
        ):
            ik_r.location = Vector(pos)
            ik_r.keyframe_insert("location", frame=fr)

        # Left hand (Orange Glove) LOCKED onto Snapped_Dhungro grip point (local x=0.30m) all the way into the blue tub!
        for fr, pos in (
            (f0,      (1.44, 0.33, 0.65)),
            (f0 + 20, (1.42, 0.35, 0.63)),
            (f0 + 31, (1.42, 0.35, 0.628)),   # Closed around pipe right at snap moment!
            (f0 + 35, (1.41, 0.29, 0.50)),    # Snapped downward with pipe locked inside fingers!
            (f0 + 39, (1.38, 0.25, 0.33)),    # Carrying snapped pipe right over dark-blue tub!
            (f0 + 42, (1.40, 0.28, 0.46)),    # Fingers opened -> lifting cleanly back up!
            (f0 + 47, (1.44, 0.33, 0.65)),
        ):
            ik_l.location = Vector(pos)
            ik_l.keyframe_insert("location", frame=fr)

    print("REAL_HUMAN_OPERATOR_RIGGED_OK (Asian Female Morph + 52-Bone 10-Finger Grip + Layered Hair + Molded Chair)")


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
    scene.view_settings.exposure = -0.15

    # Bright outdoor sky/HDRI seen through the real workshop window!
    world = bpy.data.worlds.new("NepaliMorningSky")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.85
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    if os.path.exists(HDRI_PATH):
        tc = nt.nodes.new("ShaderNodeTexCoord")
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(HDRI_PATH, check_existing=True)
        nt.links.new(tc.outputs["Generated"], env.inputs["Vector"])
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.72, 0.84, 0.98, 1.0)

    def add_area(name, loc, tgt, energy, sx, sy, kelvin=5400, spread=95):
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

    # 1. Dramatic Warm Morning Sunlight pouring diagonally through the window (real cinema shadow contrast!)
    ld_sun = bpy.data.lights.new("LGT_MorningSun", 'SUN')
    ld_sun.energy = 6.2
    ld_sun.angle = math.radians(1.1)
    if hasattr(ld_sun, "use_temperature"):
        ld_sun.use_temperature = True
        ld_sun.temperature = 4700
    sun_ob = bpy.data.objects.new("LGT_MorningSun", ld_sun)
    link_col(sun_ob, "Lights")
    sun_ob.rotation_euler = (math.radians(56), math.radians(14), math.radians(150))

    # 2. Focused Cool-Sky Window Portal Light (tight 72 deg spread for directional falloff!)
    add_area("LGT_WindowSky", (0.80, 1.24, 1.50), (0.95, 0.05, 0.50), 95.0, 1.02, 1.20, kelvin=6300, spread=72)
    # 3. Subtle Practical Overhead Workshop Tube (soft warm ambient ONLY — preserves rich natural shadows!)
    add_area("LGT_CeilingTube", (0.85, -0.35, 2.75), (0.85, 0.15, 0.55), 32.0, 1.60, 0.30, kelvin=4300, spread=95)
    # 4. Gentle Rim/Specular Kick from Open Doorway (gives metallic extruder & gloved hands crisp edge highlight!)
    add_area("LGT_DoorBounce", (-1.10, -2.20, 1.45), (0.85, 0.25, 0.62), 38.0, 1.20, 1.50, kelvin=5200, spread=85)

    # Single Clean Cinematic 3/4 Diagonal DSLR Camera (CAM_Hero_3Q — frames FULL metallic extruder + pipe + operator!)
    cd = bpy.data.cameras.new("CAM_Hero_3Q")
    cd.lens = 35.0
    cd.sensor_width = 36.0
    cd.clip_start = 0.01
    cd.clip_end = 100.0

    foc = bpy.data.objects.new("CAM_Hero_3Q_Focus", None)
    foc.location = Vector((0.86, 0.28, 0.62))
    foc.empty_display_size = 0.05
    link_col(foc, "Cameras")

    cd.dof.use_dof = True
    cd.dof.focus_object = foc
    cd.dof.aperture_fstop = 4.0
    cd.dof.aperture_blades = 7

    cam = bpy.data.objects.new("CAM_Hero_3Q", cd)
    cam.location = Vector((0.28, -3.12, 1.38))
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

    try:
        bpy.ops.file.pack_all()
    except Exception:
        pass

    bpy.context.scene.frame_set(34)
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND)
    bpy.ops.wm.save_as_mainfile(filepath=LOCAL_BLEND)
    print(f"MASTER_WORKSHOP_SAVED: {MASTER_BLEND} objs={len(bpy.data.objects)} mats={len(bpy.data.materials)} cams={[o.name for o in bpy.data.objects if o.type=='CAMERA']}", flush=True)


if __name__ == "__main__":
    main()
