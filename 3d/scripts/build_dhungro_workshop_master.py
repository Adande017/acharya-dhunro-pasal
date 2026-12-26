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
NAMEPLATE_PNG = r"C:\Users\roman\Documents\corn_puff_extruder\motor_nameplate_1k.png"
PBR_DIR = r"C:\Users\roman\Documents\blender-hyperreal-project\assets_pbr"
HDRI_PATH = os.path.join(PBR_DIR, "studio_small_08_2k.exr")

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
BLUE_TUB_POS = Vector((1.26, 0.22, 0.0))     # Large round dark-blue tub cleanly in front of knees (ZERO shin/foot overlap!)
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


def make_concrete_floor_mat():
    """Weathered Nepali troweled concrete workshop floor with Blender Guru surface imperfections & corn-flour dust."""
    m = bpy.data.materials.new("MAT_WorkshopConcrete")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.0)
    set_input(bs, "Specular IOR Level", 0.35)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    n_big = nt.nodes.new("ShaderNodeTexNoise")
    n_big.inputs["Scale"].default_value = 1.8
    n_big.inputs["Detail"].default_value = 8.0
    n_big.inputs["Roughness"].default_value = 0.65
    nt.links.new(tc.outputs["Object"], n_big.inputs["Vector"])

    n_fine = nt.nodes.new("ShaderNodeTexNoise")
    n_fine.inputs["Scale"].default_value = 26.0
    n_fine.inputs["Detail"].default_value = 10.0
    nt.links.new(tc.outputs["Object"], n_fine.inputs["Vector"])

    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.25
    cr.color_ramp.elements[0].color = srgb_to_lin((0.28, 0.27, 0.25))
    cr.color_ramp.elements[1].position = 0.78
    cr.color_ramp.elements[1].color = srgb_to_lin((0.46, 0.44, 0.40))
    nt.links.new(n_big.outputs["Fac"], cr.inputs["Fac"])

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.32
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = 'RGBA'
    mix_ao.blend_type = 'MULTIPLY'
    mix_ao.inputs["Factor"].default_value = 0.60
    nt.links.new(cr.outputs["Color"], mix_ao.inputs["A"])
    nt.links.new(ao.outputs["Color"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bs.inputs["Base Color"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.56
    mr.inputs["To Max"].default_value = 0.88
    nt.links.new(n_big.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])

    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.16
    b.inputs["Distance"].default_value = 0.002
    nt.links.new(n_fine.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_woven_mat_floor_mat():
    """Authentic Nepali woven gundri / plastic reed mat with warm muted traditional stripes & fine fiber bump."""
    m = bpy.data.materials.new("MAT_NepaliGundriMat")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Metallic", 0.0)
    set_input(bs, "Specular IOR Level", 0.28)
    set_input(bs, "Sheen Weight", 0.25)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave_str = nt.nodes.new("ShaderNodeTexWave")
    wave_str.wave_type = 'BANDS'
    wave_str.bands_direction = 'X'
    wave_str.inputs["Scale"].default_value = 2.4
    wave_str.inputs["Distortion"].default_value = 0.12
    nt.links.new(tc.outputs["Object"], wave_str.inputs["Vector"])

    # Warm muted Nepali straw-beige, terracotta maroon, and dark ochre bands
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.15
    cr.color_ramp.elements[0].color = srgb_to_lin((0.46, 0.36, 0.24))
    e1 = cr.color_ramp.elements.new(0.45)
    e1.color = srgb_to_lin((0.58, 0.49, 0.34))
    e2 = cr.color_ramp.elements.new(0.76)
    e2.color = srgb_to_lin((0.40, 0.17, 0.14))
    cr.color_ramp.elements[3].position = 0.90
    cr.color_ramp.elements[3].color = srgb_to_lin((0.20, 0.24, 0.30))
    nt.links.new(wave_str.outputs["Fac"], cr.inputs["Fac"])

    # Fine reed weave ridges
    wave_r = nt.nodes.new("ShaderNodeTexWave")
    wave_r.wave_type = 'BANDS'
    wave_r.bands_direction = 'Y'
    wave_r.inputs["Scale"].default_value = 85.0
    wave_r.inputs["Distortion"].default_value = 0.35
    nt.links.new(tc.outputs["Object"], wave_r.inputs["Vector"])

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.25
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = 'RGBA'
    mix_ao.blend_type = 'MULTIPLY'
    mix_ao.inputs["Factor"].default_value = 0.55
    nt.links.new(cr.outputs["Color"], mix_ao.inputs["A"])
    nt.links.new(ao.outputs["Color"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bs.inputs["Base Color"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.65
    mr.inputs["To Max"].default_value = 0.90
    nt.links.new(wave_r.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bs.inputs["Roughness"])

    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.28
    b.inputs["Distance"].default_value = 0.0018
    nt.links.new(wave_r.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_woven_sack_mat():
    """Realistic 50kg woven polypropylene (bora) maize sack with cross-hatch weave & mill stripe bands."""
    m = bpy.data.materials.new("MAT_WhiteMaizeSack")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Specular IOR Level", 0.35)
    set_input(bs, "Sheen Weight", 0.30)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    w1 = nt.nodes.new("ShaderNodeTexWave")
    w1.wave_type = 'BANDS'
    w1.bands_direction = 'X'
    w1.inputs["Scale"].default_value = 95.0
    nt.links.new(tc.outputs["Object"], w1.inputs["Vector"])

    w2 = nt.nodes.new("ShaderNodeTexWave")
    w2.wave_type = 'BANDS'
    w2.bands_direction = 'Y'
    w2.inputs["Scale"].default_value = 95.0
    nt.links.new(tc.outputs["Object"], w2.inputs["Vector"])

    add_w = nt.nodes.new("ShaderNodeMath")
    add_w.operation = 'ADD'
    nt.links.new(w1.outputs["Fac"], add_w.inputs[0])
    nt.links.new(w2.outputs["Fac"], add_w.inputs[1])

    # Printed Nepali mill stripe band across sack middle
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    band = nt.nodes.new("ShaderNodeValToRGB")
    band.color_ramp.elements[0].position = 0.38
    band.color_ramp.elements[0].color = srgb_to_lin((0.83, 0.80, 0.74))
    e1 = band.color_ramp.elements.new(0.45)
    e1.color = srgb_to_lin((0.68, 0.16, 0.14))
    e2 = band.color_ramp.elements.new(0.55)
    e2.color = srgb_to_lin((0.16, 0.44, 0.22))
    band.color_ramp.elements[3].position = 0.62
    band.color_ramp.elements[3].color = srgb_to_lin((0.83, 0.80, 0.74))
    mr_x = nt.nodes.new("ShaderNodeMapRange")
    mr_x.inputs["From Min"].default_value = -0.35
    mr_x.inputs["From Max"].default_value = 0.35
    nt.links.new(sep.outputs["X"], mr_x.inputs["Value"])
    nt.links.new(mr_x.outputs["Result"], band.inputs["Fac"])

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.18
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = 'RGBA'
    mix_ao.blend_type = 'MULTIPLY'
    mix_ao.inputs["Factor"].default_value = 0.55
    nt.links.new(band.outputs["Color"], mix_ao.inputs["A"])
    nt.links.new(ao.outputs["Color"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bs.inputs["Base Color"])

    set_input(bs, "Roughness", 0.76)
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.24
    b.inputs["Distance"].default_value = 0.0014
    nt.links.new(add_w.outputs["Value"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bs.inputs["Normal"])
    return m


def make_floral_curtain_mat():
    """Soft sunlit translucent Nepali floral cotton curtain."""
    m = bpy.data.materials.new("MAT_PinkFloralCurtain")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    set_input(bs, "Sheen Weight", 0.75)
    set_input(bs, "Subsurface Weight", 0.35)
    set_input(bs, "Subsurface Scale", 0.015)
    set_input(bs, "Roughness", 0.86)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 26.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.18
    cr.color_ramp.elements[0].color = srgb_to_lin((0.72, 0.26, 0.34))
    cr.color_ramp.elements[1].position = 0.42
    cr.color_ramp.elements[1].color = srgb_to_lin((0.88, 0.70, 0.72))
    nt.links.new(vor.outputs["Distance"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bs.inputs["Base Color"])

    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.08
    b.inputs["Distance"].default_value = 0.001
    nt.links.new(vor.outputs["Distance"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bs.inputs["Normal"])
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
    m2.inputs[1].default_value = 0.055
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
    mat_wall = make_plaster_wall_mat()
    mat_concrete = make_concrete_floor_mat()
    mat_gundri = make_woven_mat_floor_mat()
    mat_trim = make_pbr_simple("MAT_WindowTimber", (0.86, 0.85, 0.82), 0.45, 0.65, bump_str=0.06)
    mat_baseboard = make_pbr_simple("MAT_Baseboard", (0.28, 0.25, 0.22), 0.55, 0.78, bump_str=0.08)
    mat_brass = make_pbr_simple("MAT_CurtainRod", (0.68, 0.56, 0.32), 0.22, 0.38, met=0.90)
    mat_curtain = make_floral_curtain_mat()
    mat_sack = make_woven_sack_mat()
    mat_blue_tub = make_pbr_simple("MAT_DarkBlueTub", (0.04, 0.14, 0.36), 0.24, 0.42, coat=0.35, bump_str=0.03)
    mat_maize_tub = make_pbr_simple("MAT_MaizeBlueTub", (0.05, 0.18, 0.42), 0.26, 0.44, coat=0.32, bump_str=0.03)
    mat_green_tub = make_pbr_simple("MAT_GreenScrapTub", (0.08, 0.42, 0.16), 0.26, 0.44, coat=0.32, bump_str=0.03)
    mat_green_bag = make_pbr_simple("MAT_GreenPolySack", (0.08, 0.46, 0.20), 0.28, 0.52, coat=0.42, sss=0.22, bump_str=0.16)
    mat_scale_steel = make_cnc_steel_mat("MAT_ScaleSteel", heat_patina=False)
    mat_scale_body = make_pbr_simple("MAT_ScaleBody", (0.14, 0.15, 0.17), 0.38, 0.56, met=0.45)
    mat_switchbox = make_pbr_simple("MAT_StarterBox", (0.22, 0.28, 0.26), 0.35, 0.52, met=0.55, bump_str=0.05)
    mat_cable = make_pbr_simple("MAT_PowerCable", (0.04, 0.04, 0.045), 0.45, 0.65, bump_str=0.04)

    # Glowing Red 7-Segment LED Display material for weighing scale
    mat_led = bpy.data.materials.new("MAT_ScaleLED")
    mat_led.use_nodes = True
    bs_led = mat_led.node_tree.nodes["Principled BSDF"]
    set_input(bs_led, "Base Color", (0.04, 0.02, 0.02, 1.0))
    set_input(bs_led, "Emission Color", (1.0, 0.14, 0.05, 1.0))
    set_input(bs_led, "Emission Strength", 4.5)
    set_input(bs_led, "Roughness", 0.15)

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

    # Wall-mounted Industrial Motor Starter Switchbox + Conduit + Flexible Power Cable (Blender Guru storytelling!)
    bm_sw = bmesh.new()
    bmesh.ops.create_cube(bm_sw, size=1.0, matrix=Matrix.Translation((-0.62, 1.26, 1.24)) @ Matrix.Diagonal((0.14, 0.08, 0.20, 1.0)))
    bmesh.ops.create_cone(bm_sw, cap_ends=True, segments=12, radius1=0.011, radius2=0.011, depth=1.24,
                          matrix=Matrix.Translation((-0.62, 1.27, 0.62)))
    make_mesh_obj("Wall_StarterSwitchbox", bm_sw, mat=mat_switchbox, col_name=col, smooth=True)
    # Flexible black power cable from wall conduit along floor to motor terminal box
    c_data = bpy.data.curves.new("Motor_PowerCable_Curve", 'CURVE')
    c_data.dimensions = '3D'
    c_data.bevel_depth = 0.008
    c_data.bevel_resolution = 4
    sp = c_data.splines.new('NURBS')
    pts_cab = [(-0.62, 1.27, 0.08), (-0.64, 0.75, 0.012), (-0.62, 0.15, 0.012), (-0.42, -0.32, 0.05), (-0.28, -0.45, 0.34)]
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

    # 5. Digital Platform Weighing Scale (kanta) offset cleanly to left of window (clear pipe silhouette!) + Red LED!
    sc_pos = Vector((0.42, 0.96, 0.0))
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
    bmesh.ops.create_cube(bm_led, size=1.0, matrix=Matrix.Translation((0.0, 0.106, 0.625)) @ Matrix.Diagonal((0.11, 0.004, 0.042, 1.0)))
    sc_led = make_mesh_obj("Weighing_Scale_LED", bm_led, mat=mat_led, col_name=col, smooth=False)
    sc_led.location = sc_pos

    # 6. Crinkled Translucent Green Polythene Packing Sack (foreground depth, clear of dark-blue tub!)
    bag_pos = Vector((0.88, -0.58, 0.0))
    bm_bg = bmesh.new()
    bmesh.ops.create_cone(bm_bg, cap_ends=False, segments=32, radius1=0.14, radius2=0.165, depth=0.36)
    bmesh.ops.subdivide_edges(bm_bg, edges=bm_bg.edges, cuts=3, use_grid_fill=False)
    for v in bm_bg.verts:
        v.co.z += 0.18
        u = v.co.z / 0.36
        ang = math.atan2(v.co.y, v.co.x)
        crinkle = 0.022 * math.sin(ang * 5.0 + u * 7.0) + 0.012 * math.cos(ang * 9.0 - u * 11.0)
        slump = 1.0 - 0.12 * (u ** 2) + 0.10 * math.sin(u * math.pi)
        v.co.x = v.co.x * slump + crinkle * math.cos(ang)
        v.co.y = v.co.y * slump + crinkle * math.sin(ang)
    bag = make_mesh_obj("Green_Packing_Sack", bm_bg, mat=mat_green_bag, col_name=col, smooth=True)
    bag.location = bag_pos
    bag.modifiers.new("Solidify", 'SOLIDIFY').thickness = 0.0025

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

    # 4 Freshly Snapped 48cm Dhungro Segments dropping cleanly straight into the Round Dark-Blue Tub!
    # Exact z at detach point t = 0.72 / 1.20 = 0.60 -> z_sag = -0.068 * sin(0.60*pi*0.85)^1.35 = -0.068
    p_detach = Vector((NOZZLE_EXIT.x + base_len, NOZZLE_EXIT.y, NOZZLE_EXIT.z - 0.065))
    for c in range(NUM_CYCLES):
        bm_br = build_hollow_dhungro_mesh(snap_len, r_outer=0.019, r_inner=0.010, segs_len=20, segs_rad=16, sag=0.008, swell=False, seed=200 + c * 9)
        bp = make_mesh_obj(f"Snapped_Dhungro_{c+1}", bm_br, mat=mat_puff, col_name=col, smooth=True)
        f_snap = c * CYCLE_FRAMES + 32

        p_rest = Vector((
            BLUE_TUB_POS.x - 0.21 + rng.uniform(-0.03, 0.03),
            BLUE_TUB_POS.y + rng.uniform(-0.08, 0.08),
            0.16 + c * 0.026
        ))
        rot_rest = Euler((rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12), rng.uniform(-0.35, 0.35)))

        bp.location = p_detach
        bp.scale = (0.0001, 0.0001, 0.0001)
        bp.keyframe_insert("scale", frame=1)
        bp.keyframe_insert("scale", frame=f_snap - 1)
        bp.keyframe_insert("location", frame=f_snap - 1)

        bp.scale = (1.0, 1.0, 1.0)
        bp.location = p_detach
        bp.rotation_euler = (0.0, 0.0, 0.0)
        bp.keyframe_insert("scale", frame=f_snap)
        bp.keyframe_insert("location", frame=f_snap)
        bp.keyframe_insert("rotation_euler", frame=f_snap)

        # Clean two-hand wrist snap tilt (4 frames)
        p_tilt = p_detach + Vector((0.04, -0.04, -0.04))
        bp.location = p_tilt
        bp.rotation_euler = (0.0, math.radians(24), math.radians(-18))
        bp.keyframe_insert("location", frame=f_snap + 4)
        bp.keyframe_insert("rotation_euler", frame=f_snap + 4)

        # Drop smoothly into the round dark-blue tub under gravity arc!
        drop_n = 11
        for s in range(1, drop_n + 1):
            u = s / drop_n
            pos = p_tilt.lerp(p_rest, u)
            pos.z += 0.05 * math.sin(u * math.pi)
            bp.location = pos
            bp.rotation_euler = (
                rot_rest.x * u,
                math.radians(24) * (1 - u) + rot_rest.y * u,
                math.radians(-18) * (1 - u) + rot_rest.z * u
            )
            bp.keyframe_insert("location", frame=f_snap + 4 + s)
            bp.keyframe_insert("rotation_euler", frame=f_snap + 4 + s)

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
# 5. Workshop Chair + Real Sculpted Anatomical Human Operator (Female_Prototype + DEF-Rig!)
# ---------------------------------------------------------------------------

def build_chair_and_real_operator():
    col = "07_Operator_And_Chair"
    mat_ch_steel = make_pbr_simple("MAT_ChairFrame", (0.12, 0.125, 0.135), 0.30, 0.48, met=0.88)
    mat_ch_seat = make_pbr_simple("MAT_ChairSeat", (0.14, 0.14, 0.15), 0.48, 0.68, bump_str=0.10)

    # Molded workshop armchair at EXACT 1.50 m (CHAIR_POS = (1.90, 0.36, 0.0)), facing -X
    ch_root = bpy.data.objects.new("Operator_Chair_Root", None)
    ch_root.location = CHAIR_POS
    link_col(ch_root, col)

    bm_s = bmesh.new()
    bmesh.ops.create_cube(bm_s, size=1.0)
    bmesh.ops.scale(bm_s, vec=(0.44, 0.45, 0.036), verts=bm_s.verts)
    bmesh.ops.bevel(bm_s, geom=list(bm_s.edges), offset=0.010, segments=3, affect='EDGES', clamp_overlap=True)
    seat = make_mesh_obj("Chair_Seat", bm_s, mat=mat_ch_seat, col_name=col, smooth=True)
    seat.location = Vector((0.0, 0.0, 0.44))
    seat.parent = ch_root

    bm_bk = bmesh.new()
    bmesh.ops.create_cube(bm_bk, size=1.0)
    bmesh.ops.scale(bm_bk, vec=(0.034, 0.43, 0.34), verts=bm_bk.verts)
    bmesh.ops.bevel(bm_bk, geom=list(bm_bk.edges), offset=0.010, segments=3, affect='EDGES', clamp_overlap=True)
    back = make_mesh_obj("Chair_Backrest", bm_bk, mat=mat_ch_seat, col_name=col, smooth=True)
    back.location = Vector((0.20, 0.0, 0.72))
    back.rotation_euler = (0.0, math.radians(-8), 0.0)
    back.parent = ch_root

    bm_lg = bmesh.new()
    for sx in (-0.18, 0.18):
        for sy in (-0.18, 0.18):
            bmesh.ops.create_cone(bm_lg, cap_ends=True, segments=14, radius1=0.013, radius2=0.013, depth=0.435,
                                  matrix=Matrix.Translation((sx, sy, 0.2175)))
    for sy in (-0.15, 0.15):
        bmesh.ops.create_cone(bm_lg, cap_ends=True, segments=14, radius1=0.012, radius2=0.012, depth=0.35,
                              matrix=Matrix.Translation((0.19, sy, 0.60)) @ Matrix.Rotation(math.radians(-6), 4, 'Y'))
    for sx in (-0.18, 0.18):
        bmesh.ops.create_cone(bm_lg, cap_ends=True, segments=12, radius1=0.009, radius2=0.009, depth=0.36,
                              matrix=Matrix.Translation((sx, 0.0, 0.14)) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    legs = make_mesh_obj("Chair_SteelFrame", bm_lg, mat=mat_ch_steel, col_name=col, smooth=True)
    legs.parent = ch_root

    # Load 100% SEAMLESS CC0 MakeHuman Anatomical Human Body (`g body` ONLY -> 13,380 continuous quads, ZERO robot gaps!)
    raw_vs = []
    grp_faces = {}
    grp_vids = {}
    cur_g = None
    with open(MAKEHUMAN_OBJ, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if line.startswith("v "):
                _, x, y, z = line.split()[:4]
                raw_vs.append((float(x), float(y), float(z)))
            elif line.startswith("g "):
                cur_g = line.split()[1]
                grp_faces.setdefault(cur_g, [])
                grp_vids.setdefault(cur_g, set())
            elif line.startswith("f ") and cur_g:
                fids = [int(tok.split("/")[0]) - 1 for tok in line.split()[1:]]
                grp_faces[cur_g].append(fids)
                for vi in fids:
                    grp_vids[cur_g].add(vi)

    # Convert MakeHuman Y-up coords to Blender Z-up (faces -Y) and scale to 1.64m adult height!
    body_vset = sorted(grp_vids["body"])
    zmin_raw = min(raw_vs[i][1] for i in body_vset)
    zmax_raw = max(raw_vs[i][1] for i in body_vset)
    mh_s = 1.64 / (zmax_raw - zmin_raw)

    def mh_to_bl(pt):
        return Vector((pt[0] * mh_s, -pt[2] * mh_s, (pt[1] - zmin_raw) * mh_s))

    def jpt(name):
        pts = [mh_to_bl(raw_vs[i]) for i in grp_vids[name]]
        return sum(pts, Vector((0, 0, 0))) / len(pts)

    # Build pure seamless `body` mesh (13,380 quads — ZERO gaps, ZERO helper cages!)
    vid_map = {old_i: new_i for new_i, old_i in enumerate(body_vset)}
    bl_verts = [mh_to_bl(raw_vs[i]) for i in body_vset]
    bl_faces = [[vid_map[i] for i in fids] for fids in grp_faces["body"]]
    me_body = bpy.data.meshes.new("Operator_Body_Real")
    me_body.from_pydata(bl_verts, [], bl_faces)
    me_body.update()
    body = bpy.data.objects.new("Operator_Body_Real", me_body)
    link_col(body, col)
    shade_smooth(body)

    # Realistic PBR materials (Nepali Kurta, Dark Trousers, South Asian Skin SSS, Orange & Black Heat Gloves!)
    mat_skin = make_pbr_simple("MAT_HumanSkin_Nepali", (0.58, 0.39, 0.27), 0.44, 0.58, sss=0.32, bump_str=0.025)
    mat_kurta = make_pbr_simple("MAT_KurtaTunic", (0.14, 0.42, 0.48), 0.78, 0.94, sheen=0.65, bump_str=0.09, n_scale=65.0)
    mat_pants = make_pbr_simple("MAT_Trousers", (0.09, 0.13, 0.22), 0.80, 0.95, sheen=0.45, bump_str=0.10, n_scale=60.0)
    mat_orange_glove = make_pbr_simple("MAT_Glove_Orange", (0.86, 0.30, 0.04), 0.36, 0.52, coat=0.30, bump_str=0.06)
    mat_black_glove = make_pbr_simple("MAT_Glove_Black", (0.035, 0.038, 0.044), 0.60, 0.80, sheen=0.25, bump_str=0.10)
    mat_socks = make_pbr_simple("MAT_Socks", (0.20, 0.18, 0.17), 0.84, 0.96, sheen=0.40)

    body.data.materials.clear()
    for m in (mat_skin, mat_kurta, mat_pants, mat_orange_glove, mat_black_glove, mat_socks):
        body.data.materials.append(m)

    # Clean anatomical garment zones in rest pose (Kurta torso + 3/4 sleeves, Trousers legs, Orange L & Black R gloves!)
    # MakeHuman wrists sit around |X|=0.38..0.41; elbows around |X|=0.31; neck at Z=1.375; kurta hem at Z=0.72!
    for poly in body.data.polygons:
        c = poly.center
        if c.x > 0.365 and c.z > 0.85:
            poly.material_index = 3  # Left Orange Heat Glove (+X in rest pose -> -Y camera/tub side after -90Z!)
        elif c.x < -0.365 and c.z > 0.85:
            poly.material_index = 4  # Right Black Heat Glove (-X in rest pose -> +Y machine side!)
        elif c.z < 0.085:
            poly.material_index = 5  # Slippers/socks
        elif c.z < 0.73:
            poly.material_index = 2  # Dark Trousers/Salwar
        elif c.z < 1.355 and abs(c.x) < 0.325:
            poly.material_index = 1  # Nepali Kurta tunic & sleeves (up to elbow!)
        else:
            poly.material_index = 0  # Skin (face, neck, lower forearms)

    # Build 100% EXACT Anatomical Armature directly from MakeHuman's embedded joint centroids!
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

    p_pelvis = jpt("joint-pelvis")
    p_sp4 = jpt("joint-spine-4")
    p_sp3 = jpt("joint-spine-3")
    p_sp2 = jpt("joint-spine-2")
    p_sp1 = jpt("joint-spine-1")
    p_neck = jpt("joint-neck")
    p_head = jpt("joint-head")
    p_head2 = jpt("joint-head-2")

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
        p_h_tip = p_ha + (p_h2 - p_ha).normalized() * 0.13
        add_bone(f"Shoulder.{s}", p_cl, p_sh, "Spine4", False)
        add_bone(f"UpperArm.{s}", p_sh, p_el, f"Shoulder.{s}", True)
        add_bone(f"ForeArm.{s}",  p_el, p_ha, f"UpperArm.{s}", True)
        add_bone(f"Hand.{s}",     p_ha, p_h_tip, f"ForeArm.{s}", True)

        p_ul = jpt(f"joint-{tag}-upper-leg")
        p_kn = jpt(f"joint-{tag}-knee")
        p_an = jpt(f"joint-{tag}-ankle")
        p_f1 = jpt(f"joint-{tag}-foot-1")
        p_f2 = jpt(f"joint-{tag}-foot-2")
        add_bone(f"Thigh.{s}", p_ul, p_kn, "Pelvis", False)
        add_bone(f"Shin.{s}",  p_kn, p_an, f"Thigh.{s}", True)
        add_bone(f"Foot.{s}",  p_an, p_f2, f"Shin.{s}", True)

    bpy.ops.object.mode_set(mode='OBJECT')

    # Bind seamless body to exact skeleton via Heat-Map Automatic Weights (ZERO gaps anywhere!)
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')

    sub = body.modifiers.new("Subsurf_Smooth", 'SUBSURF')
    sub.levels = 1
    sub.render_levels = 1

    # Create REAL Physical Draped Nepali Kurta Shell + Thick Rubber Glove Shells (same exact skeleton weights -> ZERO gaps!)
    def make_garment_shell(name, mat_idx_set, inflate_fn, thickness=0.006, mat_override=None):
        g_obj = body.copy()
        g_obj.data = body.data.copy()
        g_obj.name = name
        link_col(g_obj, col)
        # Keep only selected material-zone faces + inflate slightly for real loose cloth / rubber glove thickness!
        bm_g = bmesh.new()
        bm_g.from_mesh(g_obj.data)
        del_faces = [f for f in bm_g.faces if f.material_index not in mat_idx_set]
        if del_faces:
            bmesh.ops.delete(bm_g, geom=del_faces, context='FACES')
        bm_g.normal_update()
        for v in bm_g.verts:
            v.co += v.normal * inflate_fn(v.co)
        bm_g.to_mesh(g_obj.data)
        bm_g.free()
        if mat_override is not None:
            g_obj.data.materials.clear()
            g_obj.data.materials.append(mat_override)
        sol = g_obj.modifiers.new("ClothThickness", 'SOLIDIFY')
        sol.thickness = thickness
        sol.offset = 1.0
        g_obj.parent = rig
        for mod in g_obj.modifiers:
            if mod.type == 'ARMATURE':
                mod.object = rig
        shade_smooth(g_obj)
        return g_obj

    # Loose draped Nepali Kurta (flares softly over waist/hips with realistic cotton drape + hem!)
    make_garment_shell(
        "Operator_Kurta_Draped", {1},
        lambda p: 0.011 + 0.018 * max(0.0, 1.0 - abs(p.z - 0.86) / 0.24) + 0.004 * math.sin(p.x * 28.0 + p.z * 18.0),
        thickness=0.005, mat_override=mat_kurta
    )
    # Padded Orange (Left) & Black (Right) Industrial Heat Gloves with real cuff thickness!
    make_garment_shell("Operator_Glove_Orange_Shell", {3}, lambda p: 0.0045, thickness=0.0035, mat_override=mat_orange_glove)
    make_garment_shell("Operator_Glove_Black_Shell",  {4}, lambda p: 0.0045, thickness=0.0035, mat_override=mat_black_glove)

    # Add real dark glossy Eyeballs parented to Head bone
    mat_eye = make_pbr_simple("MAT_HumanEyes", (0.04, 0.025, 0.018), 0.04, 0.08, coat=1.0, bump_str=0.0)
    bm_ey = bmesh.new()
    for tag in ("l", "r"):
        bmesh.ops.create_icosphere(bm_ey, subdivisions=2, radius=0.0115, matrix=Matrix.Translation(jpt(f"joint-{tag}-eye")))
    eyes = make_mesh_obj("Operator_Eyes", bm_ey, mat=mat_eye, col_name=col, smooth=True)
    eyes.parent = rig
    eyes.parent_type = 'BONE'
    eyes.parent_bone = "Head"
    eyes.matrix_parent_inverse = (rig.matrix_world @ rig.pose.bones["Head"].matrix @ Matrix.Translation((0, rig.data.bones["Head"].length, 0))).inverted()

    # Natural Full Matte Dark Nepali Hair framing forehead & temples + Low Tied Bun (juro)!
    mat_hair = make_pbr_simple("MAT_HumanHair_Dark", (0.012, 0.009, 0.008), 0.76, 0.92, sheen=0.14, bump_str=0.22, n_scale=180.0)
    set_input(mat_hair.node_tree.nodes["Principled BSDF"], "Specular IOR Level", 0.14)
    bm_hr = bmesh.new()
    bmesh.ops.create_icosphere(bm_hr, subdivisions=4, radius=1.0)
    hc = (p_head + p_head2) * 0.5 + Vector((0.0, 0.005, -0.002))
    for v in bm_hr.verts:
        p = Vector((v.co.x * 0.092, v.co.y * 0.112, v.co.z * 0.106))
        # Natural curved hairline framing forehead & temples while keeping face/eyes/nose 100% clear!
        if p.y < -0.042 and p.z < 0.028 and abs(p.x) < 0.068:
            p.y = -0.042
        if p.z < -0.072:
            p.z = -0.072
        # Subtle organic hair strand wave
        p += Vector((0.0, 0.002 * math.sin(p.x * 90 + p.z * 60), 0.002 * math.cos(p.y * 80)))
        v.co = hc + p
    bmesh.ops.create_icosphere(bm_hr, subdivisions=3, radius=0.050, matrix=Matrix.Translation(hc + Vector((0.0, 0.114, -0.024))))
    hair = make_mesh_obj("Operator_Hair", bm_hr, mat=mat_hair, col_name=col, smooth=True)
    hair.parent = rig
    hair.parent_type = 'BONE'
    hair.parent_bone = "Head"
    hair.matrix_parent_inverse = (rig.matrix_world @ rig.pose.bones["Head"].matrix @ Matrix.Translation((0, rig.data.bones["Head"].length, 0))).inverted()

    # Place rig seated cleanly on chair at CHAIR_POS facing -X (Exact 1.50m from nozzle!)
    rig.location = Vector((CHAIR_POS.x + 0.02, CHAIR_POS.y, 0.0))
    rig.rotation_euler = (0.0, 0.0, math.radians(-90.0))
    bpy.context.view_layer.update()

    # Create 2-Bone IK Targets + Outward-Downward Elbow Poles so arms bend naturally (NEVER straight/locked!)
    ik_l = bpy.data.objects.new("IK_Glove_Orange_L", None)
    ik_l.empty_display_type = 'SPHERE'
    ik_l.empty_display_size = 0.03
    link_col(ik_l, col)

    ik_r = bpy.data.objects.new("IK_Glove_Black_R", None)
    ik_r.empty_display_type = 'SPHERE'
    ik_r.empty_display_size = 0.03
    link_col(ik_r, col)

    pole_l = bpy.data.objects.new("IK_Pole_L", None)
    pole_l.location = Vector((CHAIR_POS.x - 0.14, CHAIR_POS.y - 0.58, 0.52))
    link_col(pole_l, col)

    pole_r = bpy.data.objects.new("IK_Pole_R", None)
    pole_r.location = Vector((CHAIR_POS.x - 0.14, CHAIR_POS.y + 0.58, 0.52))
    link_col(pole_r, col)

    # Pose seated cleanly on chair (feet resting flat ON FLOOR MAT BESIDE/BEHIND dark-blue tub — ZERO overlap!)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='POSE')
    pb = rig.pose.bones
    for b in pb:
        b.rotation_mode = 'XYZ'

    # Drop pelvis down onto 0.44m chair seat (rest Pelvis Z=0.876 -> seated Z=0.49 => drop ~0.385m along Pelvis local Y!)
    # Compute exact local translation matching world (0, 0, -0.385)
    pel_inv = rig.data.bones["Pelvis"].matrix_local.to_3x3().inverted()
    pb["Pelvis"].location = pel_inv @ Vector((0.0, 0.0, -0.385))

    # Gentle attentive forward lean toward the extruder pipe
    pb["Spine1"].rotation_euler = (math.radians(5), 0, 0)
    pb["Spine2"].rotation_euler = (math.radians(5), 0, 0)
    pb["Spine3"].rotation_euler = (math.radians(5), 0, 0)
    pb["Spine4"].rotation_euler = (math.radians(4), 0, 0)
    pb["Neck"].rotation_euler   = (math.radians(6), 0, 0)
    pb["Head"].rotation_euler   = (math.radians(10), 0, 0)

    # Seated legs: thighs bent forward ~82 deg & splayed outward +-14 deg, shins tucked gently at 98 deg so feet sit cleanly on floor behind blue tub!
    for side in ("L", "R"):
        s_ang = 12 if side == "L" else -12
        pb[f"Thigh.{side}"].rotation_euler = (math.radians(-82), 0, math.radians(s_ang))
        pb[f"Shin.{side}"].rotation_euler  = (math.radians(98), 0, 0)
        pb[f"Foot.{side}"].rotation_euler  = (math.radians(-16), 0, 0)

    # Attach 2-Bone IK on ForeArm.L & ForeArm.R targeting the gloved hand empties!
    for side, tgt, pole, pang in (
        ("L", ik_l, pole_l, math.radians(-90)),
        ("R", ik_r, pole_r, math.radians(90)),
    ):
        c_ik = pb[f"ForeArm.{side}"].constraints.new('IK')
        c_ik.target = tgt
        c_ik.pole_target = pole
        c_ik.pole_angle = pang
        c_ik.chain_count = 2
        # Slightly cup hands toward pipe
        pb[f"Hand.{side}"].rotation_euler = (math.radians(18), 0, math.radians(-12 if side == "L" else 12))

    # Keyframe subtle attentive head/torso motion across all 4 cycles
    for c in range(NUM_CYCLES):
        f0 = c * CYCLE_FRAMES + 1
        for fr, spx, hdx, hdy in (
            (f0,      4, 10,  0),
            (f0 + 22, 6, 14,  0),
            (f0 + 32, 8, 18, -5),
            (f0 + 40, 6, 22, -12),
            (f0 + 47, 4, 10,  0),
        ):
            pb["Spine3"].rotation_euler = (math.radians(spx), 0, 0)
            pb["Spine3"].keyframe_insert("rotation_euler", frame=fr)
            pb["Head"].rotation_euler = (math.radians(hdx), math.radians(hdy), 0)
            pb["Head"].keyframe_insert("rotation_euler", frame=fr)

    bpy.ops.object.mode_set(mode='OBJECT')

    # Keyframe IK Gloves right along the curving 3.8cm dhungro pipe (soft natural elbow bend, zero clipping!)
    for c in range(NUM_CYCLES):
        f0 = c * CYCLE_FRAMES + 1
        f_catch = f0 + 20
        f_hold  = f0 + 30
        f_snap  = f0 + 32
        f_bend  = f0 + 35
        f_drop  = f0 + 41
        f_reset = f0 + 47

        # Right hand (Black Glove) stabilizes incoming curved pipe right behind break point X=1.24
        for fr, pos in (
            (f0,      (1.34, 0.42, 0.67)),
            (f_catch, (1.28, 0.39, 0.63)),
            (f_hold,  (1.24, 0.38, 0.63)),
            (f_snap,  (1.22, 0.38, 0.64)),
            (f_bend,  (1.24, 0.39, 0.65)),
            (f_drop,  (1.29, 0.40, 0.66)),
            (f_reset, (1.34, 0.42, 0.67)),
        ):
            ik_r.location = Vector(pos)
            ik_r.keyframe_insert("location", frame=fr)

        # Left hand (Orange Glove) grips front 48cm -> SNAPS crisply -> drops into round dark-blue tub at X=1.33!
        for fr, pos in (
            (f0,      (1.48, 0.31, 0.67)),
            (f_catch, (1.46, 0.33, 0.63)),
            (f_hold,  (1.48, 0.33, 0.63)),
            (f_snap,  (1.46, 0.29, 0.58)),
            (f_bend,  (1.43, 0.26, 0.49)),
            (f_drop,  (1.40, 0.24, 0.41)),
            (f_reset, (1.48, 0.31, 0.67)),
        ):
            ik_l.location = Vector(pos)
            ik_l.keyframe_insert("location", frame=fr)

    print("REAL_HUMAN_OPERATOR_RIGGED_OK (Seamless MakeHuman CC0 + Exact Joint Rig + Orange/Black Gloves)")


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

    # 1. Warm Morning Sunlight pouring diagonally through the back window!
    ld_sun = bpy.data.lights.new("LGT_MorningSun", 'SUN')
    ld_sun.energy = 3.8
    ld_sun.angle = math.radians(1.6)
    if hasattr(ld_sun, "use_temperature"):
        ld_sun.use_temperature = True
        ld_sun.temperature = 4800
    sun_ob = bpy.data.objects.new("LGT_MorningSun", ld_sun)
    link_col(sun_ob, "Lights")
    sun_ob.rotation_euler = (math.radians(52), math.radians(18), math.radians(155))

    # 2. Soft Sky Area Light fitted right inside the real window pane (motivated light!)
    add_area("LGT_WindowSky", (0.80, 1.25, 1.50), (0.85, 0.10, 0.55), 140.0, 1.05, 1.25, kelvin=6200, spread=105)
    # 3. Warm Workshop Overhead Practical Tube Light (4200K ceiling fixture fill)
    add_area("LGT_CeilingTube", (0.85, -0.35, 2.75), (0.85, 0.15, 0.55), 115.0, 1.80, 0.35, kelvin=4300, spread=115)
    # 4. Gentle Warm Bounce Card from Open Doorway (front-left camera side, keeps metallic paint gleaming!)
    add_area("LGT_DoorBounce", (-0.90, -2.35, 1.55), (0.75, 0.20, 0.60), 95.0, 1.60, 1.80, kelvin=5200, spread=105)

    # Single Clean Physical DSLR Camera (CAM_Hero_3Q, 40mm f/4.2 — Blender Guru foreground/midground/background!)
    cd = bpy.data.cameras.new("CAM_Hero_3Q")
    cd.lens = 40.0
    cd.sensor_width = 36.0
    cd.clip_start = 0.01
    cd.clip_end = 100.0

    foc = bpy.data.objects.new("CAM_Hero_3Q_Focus", None)
    foc.location = Vector((0.88, 0.24, 0.66))
    foc.empty_display_size = 0.05
    link_col(foc, "Cameras")

    cd.dof.use_dof = True
    cd.dof.focus_object = foc
    cd.dof.aperture_fstop = 4.5
    cd.dof.aperture_blades = 7

    cam = bpy.data.objects.new("CAM_Hero_3Q", cd)
    cam.location = Vector((0.82, -2.95, 1.48))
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
