import bpy
import bmesh
import math
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

for col in list(bpy.data.collections):
    bpy.data.collections.remove(col)

def get_collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col

col_frame = get_collection("01_Base_Frame")
col_motor = get_collection("02_Electric_Motor")
col_drive = get_collection("03_Pulley_And_Belts")
col_extruder = get_collection("04_Extruder_Head_And_Die")
col_hopper = get_collection("05_Feed_Hopper")

def move_to_col(obj, col):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    col.objects.link(obj)

def add_bevel(obj, width=0.003, segments=2):
    mod = obj.modifiers.new(name="Editable_Bevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'

def make_textured_mat(name, base_color, metallic=0.4, roughness=0.35, noise_scale=35.0, bump_strength=0.08, brushed=False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes["Principled BSDF"]

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    if brushed:
        mapping.inputs["Scale"].default_value = (1.0, 28.0, 28.0)
    else:
        mapping.inputs["Scale"].default_value = (1.0, 1.0, 1.0)
    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])

    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.65
    links.new(mapping.outputs["Vector"], noise.inputs["Vector"])

    # Subtle color variation
    mix_col = nodes.new("ShaderNodeMix")
    mix_col.data_type = 'RGBA'
    mix_col.inputs["Factor"].default_value = 0.18
    mix_col.inputs[6].default_value = (*base_color, 1.0)
    mix_col.inputs[7].default_value = (
        max(0.0, base_color[0] * 0.72),
        max(0.0, base_color[1] * 0.72),
        max(0.0, base_color[2] * 0.72),
        1.0,
    )
    links.new(noise.outputs["Fac"], mix_col.inputs["Factor"])
    links.new(mix_col.outputs[2], bsdf.inputs["Base Color"])

    # Roughness variation
    map_rough = nodes.new("ShaderNodeMapRange")
    map_rough.inputs["To Min"].default_value = max(0.05, roughness - 0.10)
    map_rough.inputs["To Max"].default_value = min(0.95, roughness + 0.12)
    links.new(noise.outputs["Fac"], map_rough.inputs["Value"])
    links.new(map_rough.outputs["Result"], bsdf.inputs["Roughness"])

    bsdf.inputs["Metallic"].default_value = metallic

    # Surface micro-bump (hammered paint / brushed steel / cast iron)
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.002
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat

mat_blue = make_textured_mat("FrameBlue", (0.03, 0.30, 0.78), metallic=0.38, roughness=0.36, noise_scale=42.0, bump_strength=0.06)
mat_green = make_textured_mat("HopperGreen", (0.07, 0.44, 0.21), metallic=0.40, roughness=0.38, noise_scale=48.0, bump_strength=0.05)
mat_flywheel = make_textured_mat("FlywheelRed", (0.56, 0.06, 0.08), metallic=0.45, roughness=0.38, noise_scale=55.0, bump_strength=0.10)
mat_iron = make_textured_mat("CastIronDark", (0.14, 0.15, 0.17), metallic=0.72, roughness=0.42, noise_scale=65.0, bump_strength=0.12)
mat_steel = make_textured_mat("MachinedSteel", (0.78, 0.80, 0.84), metallic=0.92, roughness=0.22, noise_scale=85.0, bump_strength=0.03, brushed=True)
mat_motor = make_textured_mat("MotorGrey", (0.24, 0.26, 0.29), metallic=0.68, roughness=0.38, noise_scale=50.0, bump_strength=0.09)
mat_belt = make_textured_mat("V_BeltRubber", (0.04, 0.04, 0.045), metallic=0.02, roughness=0.88, noise_scale=90.0, bump_strength=0.14)

PULLEY_X = -0.18
BIG_WHEEL_POS = Vector((PULLEY_X, 0.0, 0.68))
BIG_WHEEL_R = 0.24
MOT_Y = -0.83
MOT_Z = 0.22
MOTOR_PULLEY_POS = Vector((PULLEY_X, MOT_Y, MOT_Z))
MOTOR_PULLEY_R = 0.055

bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0))
frame_root = bpy.context.active_object
frame_root.name = "MASTER_Base_Frame"
move_to_col(frame_root, col_frame)

frame_beams = [
    ("Bottom_Rail_Right", (0.10, -0.94, 0.03), (0.85, 0.06, 0.06)),
    ("Bottom_Rail_Left",  (0.10,  0.22, 0.03), (0.85, 0.06, 0.06)),
    ("Cross_Rail_Back",   (-0.30, -0.36, 0.03), (0.06, 1.22, 0.06)),
    ("Cross_Rail_Front",  ( 0.50, -0.36, 0.03), (0.06, 1.22, 0.06)),
    ("Cross_Rail_Mid",    ( 0.05, -0.36, 0.03), (0.06, 1.22, 0.06)),
    ("Motor_Mount_Inner", ( 0.08, -0.75, 0.07), (0.48, 0.05, 0.04)),
    ("Motor_Mount_Outer", ( 0.08, -0.91, 0.07), (0.48, 0.05, 0.04)),
    ("Stand_Leg_BR",      (-0.05, -0.18, 0.33), (0.05, 0.05, 0.54)),
    ("Stand_Leg_BL",      (-0.05,  0.18, 0.33), (0.05, 0.05, 0.54)),
    ("Stand_Leg_FR",      ( 0.28, -0.18, 0.33), (0.05, 0.05, 0.54)),
    ("Stand_Leg_FL",      ( 0.28,  0.18, 0.33), (0.05, 0.05, 0.54)),
    ("Stand_Brace_Right", (0.115, -0.18, 0.32), (0.33, 0.04, 0.04)),
    ("Stand_Brace_Left",  (0.115,  0.18, 0.32), (0.33, 0.04, 0.04)),
    ("Top_Mounting_Plate",(0.115,  0.00, 0.60), (0.38, 0.42, 0.03)),
]
for name, loc, dim in frame_beams:
    bpy.ops.mesh.primitive_cube_add(location=loc)
    b = bpy.context.active_object
    b.name = name
    b.dimensions = dim
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(b, 0.003, 2)
    b.data.materials.append(mat_blue)
    b.parent = frame_root
    move_to_col(b, col_frame)

for idx, (px, py) in enumerate([(-0.29, -0.94), (-0.29, 0.22), (0.49, -0.94), (0.49, 0.22)]):
    bpy.ops.mesh.primitive_cube_add(location=(px, py, -0.005))
    pad = bpy.context.active_object
    pad.name = f"Frame_Foot_Pad_{idx+1}"
    pad.dimensions = (0.09, 0.09, 0.015)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(pad, 0.002, 2)
    pad.data.materials.append(mat_iron)
    pad.parent = frame_root
    move_to_col(pad, col_frame)

for idx, (bx, by) in enumerate([(-0.04, -0.16), (-0.04, 0.16), (0.27, -0.16), (0.27, 0.16)]):
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.011, depth=0.012, location=(bx, by, 0.62))
    bolt = bpy.context.active_object
    bolt.name = f"Top_Plate_Bolt_{idx+1}"
    add_bevel(bolt, 0.001, 1)
    bolt.data.materials.append(mat_steel)
    bolt.parent = frame_root
    move_to_col(bolt, col_frame)

bpy.ops.object.empty_add(type='ARROWS', location=(0.06, MOT_Y, MOT_Z))
motor_root = bpy.context.active_object
motor_root.name = "MASTER_Motor_Assembly"
move_to_col(motor_root, col_motor)

bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.13, depth=0.30, location=(0.06, MOT_Y, MOT_Z), rotation=(0, math.radians(90), 0))
motor = bpy.context.active_object
motor.name = "Motor_Body"
add_bevel(motor, 0.005, 2)
motor.data.materials.append(mat_motor)
motor.parent = motor_root
motor.matrix_parent_inverse = motor_root.matrix_world.inverted()
move_to_col(motor, col_motor)

bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=16, radius=0.128, location=(0.205, MOT_Y, MOT_Z))
cowl = bpy.context.active_object
cowl.name = "Motor_Fan_Cowl"
cowl.scale = (0.85, 1.0, 1.0)
bpy.ops.object.transform_apply(scale=True)
cowl.data.materials.append(mat_motor)
cowl.parent = motor_root
cowl.matrix_parent_inverse = motor_root.matrix_world.inverted()
move_to_col(cowl, col_motor)

for i in range(16):
    angle = math.radians(i * (360 / 16))
    fy = MOT_Y + math.cos(angle) * 0.132
    fz = MOT_Z + math.sin(angle) * 0.132
    bpy.ops.mesh.primitive_cube_add(location=(0.06, fy, fz), rotation=(angle, 0, 0))
    fin = bpy.context.active_object
    fin.name = f"Motor_Fin_{i+1:02d}"
    fin.dimensions = (0.25, 0.012, 0.008)
    bpy.ops.object.transform_apply(scale=True)
    fin.data.materials.append(mat_motor)
    fin.parent = motor_root
    fin.matrix_parent_inverse = motor_root.matrix_world.inverted()
    move_to_col(fin, col_motor)

bpy.ops.mesh.primitive_cube_add(location=(0.06, MOT_Y + 0.13, MOT_Z + 0.04))
tbox = bpy.context.active_object
tbox.name = "Motor_Terminal_Box"
tbox.dimensions = (0.09, 0.08, 0.07)
bpy.ops.object.transform_apply(scale=True)
add_bevel(tbox, 0.004, 2)
tbox.data.materials.append(mat_motor)
tbox.parent = motor_root
tbox.matrix_parent_inverse = motor_root.matrix_world.inverted()
move_to_col(tbox, col_motor)

bpy.ops.mesh.primitive_torus_add(major_segments=24, minor_segments=10, major_radius=0.022, minor_radius=0.006, location=(0.06, MOT_Y, MOT_Z + 0.15))
eye = bpy.context.active_object
eye.name = "Motor_Eyebolt"
eye.data.materials.append(mat_steel)
eye.parent = motor_root
eye.matrix_parent_inverse = motor_root.matrix_world.inverted()
move_to_col(eye, col_motor)

bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.018, depth=0.16, location=(-0.14, MOT_Y, MOT_Z), rotation=(0, math.radians(90), 0))
m_shaft = bpy.context.active_object
m_shaft.name = "Motor_Shaft"
m_shaft.data.materials.append(mat_steel)
m_shaft.parent = motor_root
m_shaft.matrix_parent_inverse = motor_root.matrix_world.inverted()
move_to_col(m_shaft, col_motor)

bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=MOTOR_PULLEY_R, depth=0.048, location=MOTOR_PULLEY_POS, rotation=(0, math.radians(90), 0))
m_pulley = bpy.context.active_object
m_pulley.name = "Motor_Pulley"
add_bevel(m_pulley, 0.002, 2)
m_pulley.data.materials.append(mat_steel)
m_pulley.parent = motor_root
m_pulley.matrix_parent_inverse = motor_root.matrix_world.inverted()
move_to_col(m_pulley, col_motor)

bpy.ops.object.empty_add(type='CIRCLE', location=BIG_WHEEL_POS, rotation=(0, math.radians(90), 0))
wheel_root = bpy.context.active_object
wheel_root.name = "MASTER_Flywheel_Assembly"
move_to_col(wheel_root, col_drive)

bpy.ops.mesh.primitive_torus_add(major_segments=64, minor_segments=16, major_radius=BIG_WHEEL_R, minor_radius=0.024, location=BIG_WHEEL_POS, rotation=(0, math.radians(90), 0))
flywheel = bpy.context.active_object
flywheel.name = "Flywheel_Rim"
flywheel.data.materials.append(mat_flywheel)
flywheel.parent = wheel_root
flywheel.matrix_parent_inverse = wheel_root.matrix_world.inverted()
move_to_col(flywheel, col_drive)

bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.048, depth=0.058, location=BIG_WHEEL_POS, rotation=(0, math.radians(90), 0))
hub = bpy.context.active_object
hub.name = "Flywheel_Hub"
hub.data.materials.append(mat_iron)
hub.parent = wheel_root
hub.matrix_parent_inverse = wheel_root.matrix_world.inverted()
move_to_col(hub, col_drive)

for i in range(6):
    ang = math.radians(i * 60)
    bpy.ops.mesh.primitive_cube_add(location=BIG_WHEEL_POS, rotation=(ang, 0, 0))
    spoke = bpy.context.active_object
    spoke.name = f"Flywheel_Spoke_{i+1}"
    spoke.dimensions = (0.022, BIG_WHEEL_R * 1.9, 0.032)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(spoke, 0.002, 2)
    spoke.data.materials.append(mat_flywheel)
    spoke.parent = wheel_root
    spoke.matrix_parent_inverse = wheel_root.matrix_world.inverted()
    move_to_col(spoke, col_drive)

def create_tangent_belt_yz(p1, r1, p2, r2, x_offset, name):
    dy = p2.y - p1.y
    dz = p2.z - p1.z
    dist = math.hypot(dy, dz)
    base_angle = math.atan2(dz, dy)
    alpha = math.acos((r1 - r2) / dist)
    curve_data = bpy.data.curves.new(name, type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.bevel_depth = 0.006
    curve_data.bevel_resolution = 4
    spline = curve_data.splines.new('POLY')
    pts = []
    a0, a1 = base_angle + alpha, base_angle - alpha + 2 * math.pi
    b0, b1 = base_angle - alpha, base_angle + alpha
    for i in range(25):
        a = a0 + (a1 - a0) * (i / 24)
        pts.append((PULLEY_X + x_offset, p1.y + r1 * math.cos(a), p1.z + r1 * math.sin(a), 1))
    for i in range(13):
        a = b0 + (b1 - b0) * (i / 12)
        pts.append((PULLEY_X + x_offset, p2.y + r2 * math.cos(a), p2.z + r2 * math.sin(a), 1))
    spline.points.add(len(pts) - 1)
    for i, coord in enumerate(pts):
        spline.points[i].co = coord
    spline.use_cyclic_u = True
    belt_obj = bpy.data.objects.new(name, curve_data)
    col_drive.objects.link(belt_obj)
    belt_obj.data.materials.append(mat_belt)

create_tangent_belt_yz(BIG_WHEEL_POS, BIG_WHEEL_R, MOTOR_PULLEY_POS, MOTOR_PULLEY_R, -0.010, "V_Belt_Outer")
create_tangent_belt_yz(BIG_WHEEL_POS, BIG_WHEEL_R, MOTOR_PULLEY_POS, MOTOR_PULLEY_R,  0.010, "V_Belt_Inner")

bpy.ops.object.empty_add(type='ARROWS', location=(0.14, 0.0, 0.68))
ext_root = bpy.context.active_object
ext_root.name = "MASTER_Extruder_Assembly"
move_to_col(ext_root, col_extruder)

bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.068, depth=0.31, location=(0.14, 0.0, 0.68), rotation=(0, math.radians(90), 0))
barrel = bpy.context.active_object
barrel.name = "Extruder_Barrel"
add_bevel(barrel, 0.004, 2)
barrel.data.materials.append(mat_blue)
barrel.parent = ext_root
barrel.matrix_parent_inverse = ext_root.matrix_world.inverted()
move_to_col(barrel, col_extruder)

bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.088, depth=0.028, location=(0.285, 0.0, 0.68), rotation=(0, math.radians(90), 0))
flange = bpy.context.active_object
flange.name = "Barrel_Front_Flange"
add_bevel(flange, 0.003, 2)
flange.data.materials.append(mat_blue)
flange.parent = ext_root
flange.matrix_parent_inverse = ext_root.matrix_world.inverted()
move_to_col(flange, col_extruder)

for i in range(6):
    ang = math.radians(i * 60)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.009, depth=0.014, location=(0.302, math.cos(ang) * 0.075, 0.68 + math.sin(ang) * 0.075), rotation=(0, math.radians(90), 0))
    fbolt = bpy.context.active_object
    fbolt.name = f"Flange_Bolt_{i+1}"
    fbolt.data.materials.append(mat_steel)
    fbolt.parent = ext_root
    fbolt.matrix_parent_inverse = ext_root.matrix_world.inverted()
    move_to_col(fbolt, col_extruder)

screw_curve = bpy.data.curves.new("Auger_Helix", type='CURVE')
screw_curve.dimensions = '3D'
screw_curve.bevel_depth = 0.008
s_spline = screw_curve.splines.new('POLY')
s_pts = []
for i in range(91):
    t = i / 90
    ang = t * 6 * 2 * math.pi
    s_pts.append((-0.02 + t * 0.33, math.cos(ang) * 0.036, 0.68 + math.sin(ang) * 0.036, 1))
s_spline.points.add(len(s_pts) - 1)
for i, c in enumerate(s_pts):
    s_spline.points[i].co = c
screw_obj = bpy.data.objects.new("Internal_Auger_Screw", screw_curve)
col_extruder.objects.link(screw_obj)
screw_obj.data.materials.append(mat_steel)
screw_obj.parent = ext_root
screw_obj.matrix_parent_inverse = ext_root.matrix_world.inverted()

bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.078, depth=0.062, location=(0.34, 0.0, 0.68), rotation=(0, math.radians(90), 0))
die_nut = bpy.context.active_object
die_nut.name = "Die_Lock_Nut"
add_bevel(die_nut, 0.003, 2)
die_nut.data.materials.append(mat_steel)
die_nut.parent = ext_root
die_nut.matrix_parent_inverse = ext_root.matrix_world.inverted()
move_to_col(die_nut, col_extruder)

bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, cap_tris=False, segments=36, radius1=0.046, radius2=0.036, depth=0.13)
me = bpy.data.meshes.new("Dhungro_Pipe_Die_Nozzle")
bm.to_mesh(me)
bm.free()
dhungro_nozzle = bpy.data.objects.new("Dhungro_Pipe_Die_Nozzle", me)
dhungro_nozzle.location = (0.435, 0.0, 0.68)
dhungro_nozzle.rotation_euler = (0, math.radians(90), 0)
col_extruder.objects.link(dhungro_nozzle)
mod_solid = dhungro_nozzle.modifiers.new(name="Editable_Wall_Thickness", type='SOLIDIFY')
mod_solid.thickness = 0.014
dhungro_nozzle.data.materials.append(mat_steel)
dhungro_nozzle.parent = ext_root
dhungro_nozzle.matrix_parent_inverse = ext_root.matrix_world.inverted()

for idx, y_rod in enumerate([-0.045, 0.045]):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.009, depth=0.40, location=(0.30, y_rod, 0.60), rotation=(0, math.radians(90), 0))
    rod = bpy.context.active_object
    rod.name = f"Guide_Rod_{idx+1}"
    rod.data.materials.append(mat_steel)
    rod.parent = ext_root
    rod.matrix_parent_inverse = ext_root.matrix_world.inverted()
    move_to_col(rod, col_extruder)

bpy.ops.mesh.primitive_cube_add(location=(0.49, 0.0, 0.63))
bracket = bpy.context.active_object
bracket.name = "Front_Cutter_Bracket"
bracket.dimensions = (0.02, 0.115, 0.095)
bpy.ops.object.transform_apply(scale=True)
add_bevel(bracket, 0.003, 2)
bracket.data.materials.append(mat_green)
bracket.parent = ext_root
bracket.matrix_parent_inverse = ext_root.matrix_world.inverted()
move_to_col(bracket, col_extruder)

bm_h = bmesh.new()
bmesh.ops.create_cone(bm_h, cap_ends=False, cap_tris=False, segments=4, radius1=0.058, radius2=0.195, depth=0.22)
me_h = bpy.data.meshes.new("Feed_Hopper")
bm_h.to_mesh(me_h)
bm_h.free()
hopper = bpy.data.objects.new("Feed_Hopper", me_h)
hopper.location = (0.08, 0.0, 0.87)
hopper.rotation_euler = (0, 0, math.radians(45))
col_hopper.objects.link(hopper)
mod_h_solid = hopper.modifiers.new(name="Editable_Sheet_Thickness", type='SOLIDIFY')
mod_h_solid.thickness = 0.004
add_bevel(hopper, 0.002, 2)
hopper.data.materials.append(mat_green)

bpy.ops.object.shade_smooth()
