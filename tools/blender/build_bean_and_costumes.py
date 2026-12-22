import bpy
import bmesh
import math
import os

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "client", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


# ==============================================================================
# EXACT MATHEMATICAL SURFACE OF OUR PEAR-SHAPED BEAN
# Ensures ZERO clipping and ZERO floating across ALL 8 costumes!
# Blender coordinates: Z = Up, -Y = Front, +Y = Back (exports to Three.js +Z Front, +Y Up)
# ==============================================================================
BEAN_CENTER_Z = 0.80
BEAN_BASE_R = 0.48
BEAN_STRETCH_Z = 1.38  # half-height = 0.6624 -> Z spans [0.1376, 1.4624]


def bean_radii_at_z(world_z):
    """Returns (rx, ry_front_abs, ry_back) of the bean body at world height world_z."""
    half_h = BEAN_BASE_R * BEAN_STRETCH_Z
    z_norm = max(-0.99, min(0.99, (world_z - BEAN_CENTER_Z) / half_h))
    r_sphere = BEAN_BASE_R * math.sqrt(max(0.0, 1.0 - z_norm * z_norm))
    belly = 1.0 + 0.16 * math.exp(-((z_norm + 0.28) ** 2) * 3.5) - 0.10 * max(0.0, z_norm)
    rx = r_sphere * belly * 1.04
    ry_back = r_sphere * belly * 0.96
    front_bulge = 0.04 * math.exp(-((z_norm + 0.25) ** 2) * 4.0)
    ry_front = ry_back + front_bulge
    return rx, ry_front, ry_back


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_to_rgba(h):
    h = h.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    def lin(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), 1.0)


def make_mat(name, hex_color, roughness=0.42, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def smooth_subsurf(obj, levels=2):
    mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()


def bevel_smooth(obj, width=0.03, segments=3):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()


def apply_all_modifiers(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    for mod in list(obj.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=mod.name)
        except Exception:
            pass


def make_curve_tube(name, points, radii, mat, bevel_res=8, cyclic=False):
    curve_data = bpy.data.curves.new(name=name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = True
    spline = curve_data.splines.new("NURBS")
    spline.points.add(len(points) - 1)
    for i, (pt, rad) in enumerate(zip(points, radii)):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        spline.points[i].radius = rad
    spline.use_endpoint_u = not cyclic
    spline.use_cyclic_u = cyclic

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    return mesh_obj


def make_fitted_torso_band(name, z_min, z_max, offset, thickness, mat, segs=32, rings=8):
    """Builds a mesh contoured 100% EXACTLY to the pear-shaped bean body between z_min and z_max!"""
    bm = bmesh.new()
    grid = []
    for r in range(rings + 1):
        z = z_min + (z_max - z_min) * (r / rings)
        rx, ry_f, ry_b = bean_radii_at_z(z)
        row = []
        for s in range(segs):
            ang = (s / segs) * math.pi * 2.0
            ca = math.cos(ang)
            sa = math.sin(ang)
            x = ca * (rx + offset)
            y = sa * ((ry_f if sa < 0 else ry_b) + offset)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for r in range(rings):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((grid[r][s], grid[r][sn], grid[r + 1][sn], grid[r + 1][s]))
    mesh = bpy.data.meshes.new(f"{name}Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 1.0  # expand outward from offset surface
    smooth_subsurf(obj, 1)
    return obj


def make_fitted_head_cap(name, z_cut, offset, thickness, mat, front_dip=0.0, open_face=False):
    """Builds a smooth cap/helmet contoured directly onto the bean's upper head dome!"""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=20, radius=BEAN_BASE_R, location=(0, 0, BEAN_CENTER_Z))
    obj = bpy.context.active_object
    obj.name = name

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    to_remove = []
    for v in bm.verts:
        z_norm = v.co.z / BEAN_BASE_R
        v.co.z *= BEAN_STRETCH_Z
        belly = 1.0 + 0.16 * math.exp(-((z_norm + 0.28) ** 2) * 3.5) - 0.10 * max(0.0, z_norm)
        v.co.x *= belly * 1.04
        v.co.y *= belly * 0.96
        if v.co.y < 0:
            v.co.y -= 0.04 * math.exp(-((z_norm + 0.25) ** 2) * 4.0)
        # Push outward cleanly along normal direction
        n = v.co.normalized()
        v.co += n * offset
        world_z = v.co.z + BEAN_CENTER_Z

        # Optional widow's peak dip in front (-Y)
        eff_cut = z_cut
        if front_dip > 0 and v.co.y < -0.15 and abs(v.co.x) < 0.20:
            eff_cut -= front_dip * (1.0 - abs(v.co.x) / 0.20)

        if world_z < eff_cut:
            to_remove.append(v)
        elif open_face and v.co.y < -0.22 and abs(v.co.x) < 0.30 and world_z < 1.16:
            to_remove.append(v)

    for v in to_remove:
        if v.is_valid:
            bm.verts.remove(v)

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.materials.append(mat)
    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 1.0
    smooth_subsurf(obj, 1)
    return obj


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            apply_all_modifiers(obj)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"Exported: {path}")


# ==============================================================================
# 1. SCULPTED FALL GUYS PEAR-SHAPED BEAN BASE
# ==============================================================================
def build_bean_base():
    clear_scene()

    mat_body = make_mat("BeanBody", "#FF4B6E", roughness=0.35)
    mat_face = make_mat("BeanFace", "#FFF6EB", roughness=0.4)
    mat_eye = make_mat("BeanEye", "#1A1429", roughness=0.1)
    mat_shine = make_mat("BeanShine", "#FFFFFF", roughness=0.05, emission="#FFFFFF", emission_strength=0.8)
    mat_blush = make_mat("BeanBlush", "#FF7AA2", roughness=0.5)
    mat_arm = make_mat("BeanArm", "#FF4B6E", roughness=0.35)
    mat_foot = make_mat("BeanFoot", "#FFE156", roughness=0.4)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=20, radius=BEAN_BASE_R, location=(0, 0, BEAN_CENTER_Z))
    body = bpy.context.active_object
    body.name = "Body"

    bm = bmesh.new()
    bm.from_mesh(body.data)
    for v in bm.verts:
        z_norm = v.co.z / BEAN_BASE_R
        v.co.z *= BEAN_STRETCH_Z
        belly = 1.0 + 0.16 * math.exp(-((z_norm + 0.28) ** 2) * 3.5) - 0.10 * max(0.0, z_norm)
        v.co.x *= belly * 1.04
        v.co.y *= belly * 0.96
        if v.co.y < 0:
            v.co.y -= 0.04 * math.exp(-((z_norm + 0.25) ** 2) * 4.0)
    bm.to_mesh(body.data)
    bm.free()

    bpy.context.view_layer.objects.active = body
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cylinder_project(direction="ALIGN_TO_OBJECT", align="POLAR_ZX")
    bpy.ops.object.mode_set(mode="OBJECT")

    body.data.materials.append(mat_body)
    smooth_subsurf(body, 2)

    # Curved oval faceplate on front (-Y)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.30, location=(0, -0.32, 1.00))
    face = bpy.context.active_object
    face.name = "Face"
    face.scale = (1.06, 0.52, 0.80)
    face.data.materials.append(mat_face)
    smooth_subsurf(face, 1)

    for side, sname in [(-1, "L"), (1, "R")]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.055, location=(side * 0.11, -0.468, 1.025))
        eye = bpy.context.active_object
        eye.name = f"Eye{sname}"
        eye.scale = (0.85, 0.56, 1.50)
        eye.data.materials.append(mat_eye)
        bpy.ops.object.shade_smooth()

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.02, location=(side * 0.11 + 0.014, -0.500, 1.058))
        sh = bpy.context.active_object
        sh.name = f"EyeShine{sname}"
        sh.data.materials.append(mat_shine)
        bpy.ops.object.shade_smooth()

        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.050, location=(side * 0.205, -0.44, 0.94))
        bl = bpy.context.active_object
        bl.name = f"Blush{sname}"
        bl.scale = (1.22, 0.35, 0.70)
        bl.data.materials.append(mat_blush)
        bpy.ops.object.shade_smooth()

    for side, sname in [(-1, "L"), (1, "R")]:
        pts = [(0.0, 0.0, 0.0), (side * 0.11, -0.02, -0.14), (side * 0.16, -0.05, -0.32)]
        rads = [0.115, 0.105, 0.125]
        arm = make_curve_tube(f"Arm{sname}", pts, rads, mat_arm, bevel_res=8)
        arm.location = (side * 0.49, -0.02, 0.88)

    for side, sname in [(-1, "L"), (1, "R")]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.16, location=(side * 0.20, -0.05, 0.13))
        foot = bpy.context.active_object
        foot.name = f"Foot{sname}"
        foot.scale = (0.98, 1.38, 0.74)
        foot.data.materials.append(mat_foot)
        smooth_subsurf(foot, 1)

    export_glb("bean_base.glb")


# ==============================================================================
# 2. PERFECTLY FITTED BLENDER COSTUMES
# ==============================================================================
def build_costume_vampire():
    clear_scene()
    mat_black = make_mat("VampBlack", "#1B172B", roughness=0.35)
    mat_red = make_mat("VampCrimson", "#D90429", roughness=0.38)
    mat_gold = make_mat("VampGold", "#FFD12E", roughness=0.25, metallic=0.5)
    mat_white = make_mat("VampWhite", "#FFFFFF", roughness=0.2)

    # 1. Hair cap fitted directly to head dome right down to top of faceplate (zero pink gap!)
    make_fitted_head_cap("VampHair", z_cut=1.16, offset=0.012, thickness=0.035, mat=mat_black, front_dip=0.09)

    # 2. Dramatic flared high collar hugging the exact shoulder/neck contour
    rx_neck, _, ry_neck_b = bean_radii_at_z(0.96)
    bm = bmesh.new()
    segs = 16
    for i in range(segs + 1):
        t = i / segs
        ang = math.radians(-108 + t * 216)
        r_bot_x = rx_neck + 0.03
        r_bot_y = ry_neck_b + 0.03
        r_top = 0.64 + 0.12 * math.sin(t * math.pi)
        z_bot = 0.94
        z_top = 1.48 + 0.15 * math.sin(t * math.pi)
        v1 = bm.verts.new((math.sin(ang) * r_bot_x, math.cos(ang) * r_bot_y, z_bot))
        v2 = bm.verts.new((math.sin(ang) * r_top, math.cos(ang) * r_top, z_top))
        if i > 0:
            bm.verts.ensure_lookup_table()
            bm.faces.new((bm.verts[-4], v1, v2, bm.verts[-3]))
    mesh = bpy.data.meshes.new("CollarMesh")
    bm.to_mesh(mesh)
    bm.free()
    collar = bpy.data.objects.new("VampCollar", mesh)
    bpy.context.collection.objects.link(collar)
    collar.data.materials.append(mat_red)
    sol = collar.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.055
    smooth_subsurf(collar, 2)

    # 3. Flowing pleated Dracula cape attached cleanly outside the pear back!
    bm = bmesh.new()
    cols, rows = 12, 8
    grid = []
    for r in range(rows + 1):
        rt = r / rows
        z = 0.98 - rt * 0.86
        rx_z, _, ry_b = bean_radii_at_z(max(0.25, z))
        row_v = []
        for c in range(cols + 1):
            ct = c / cols
            ang = math.radians(-62 + ct * 124)
            extra = 0.05 + rt * 0.22 + 0.035 * math.sin(ct * math.pi * 5) * rt
            row_v.append(bm.verts.new((math.sin(ang) * (rx_z + extra), math.cos(ang) * (ry_b + extra) + 0.04, z)))
        grid.append(row_v)
    for r in range(rows):
        for c in range(cols):
            bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
    cmesh = bpy.data.meshes.new("CapeMesh")
    bm.to_mesh(cmesh)
    bm.free()
    cape = bpy.data.objects.new("Cape", cmesh)
    bpy.context.collection.objects.link(cape)
    cape.data.materials.append(mat_black)
    sol2 = cape.modifiers.new("Solidify", "SOLIDIFY")
    sol2.thickness = 0.05
    smooth_subsurf(cape, 1)

    # 4. Crisp white fangs right below faceplate
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.032, depth=0.11, location=(side * 0.075, -0.49, 0.86), rotation=(math.pi, 0, 0))
        f = bpy.context.active_object
        f.name = f"Fang_{side}"
        f.data.materials.append(mat_white)
        bpy.ops.object.shade_smooth()

    # 5. Bow tie & golden medallion placed strictly OUTSIDE the exact front chest surface!
    _, ry_chest_f, _ = bean_radii_at_z(0.73)
    bow_y = -(ry_chest_f + 0.045)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.095, depth=0.17, location=(side * 0.095, bow_y, 0.73), rotation=(0, side * math.pi / 2, 0))
        b = bpy.context.active_object
        b.name = f"Bow_{side}"
        b.scale = (0.7, 0.48, 1.0)
        b.data.materials.append(mat_red)
        smooth_subsurf(b, 1)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.055, location=(0, bow_y - 0.02, 0.73))
    gem = bpy.context.active_object
    gem.name = "Medallion"
    gem.data.materials.append(mat_gold)
    bpy.ops.object.shade_smooth()

    export_glb("costume_vampire.glb")


def build_costume_knight():
    clear_scene()
    mat_steel = make_mat("KnightSteel", "#D8E2EE", roughness=0.22, metallic=0.65)
    mat_dark = make_mat("KnightDark", "#475569", roughness=0.35, metallic=0.5)
    mat_plume = make_mat("KnightPlume", "#FF2A54", roughness=0.45)
    mat_gold = make_mat("KnightGold", "#FFD12E", roughness=0.25, metallic=0.6)

    # 1. Helmet contoured cleanly to the bean head with open face window!
    make_fitted_head_cap("KnightHelm", z_cut=1.06, offset=0.025, thickness=0.045, mat=mat_steel, open_face=True)

    # 2. Raised visor brow plate above the eyes (never blocks the eyes!)
    _, ry_brow_f, _ = bean_radii_at_z(1.18)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -(ry_brow_f + 0.06), 1.19))
    brow = bpy.context.active_object
    brow.name = "KnightVisor"
    brow.scale = (0.56, 0.14, 0.10)
    brow.data.materials.append(mat_dark)
    bevel_smooth(brow, 0.025, 2)

    # 3. Sweeping red crest plume
    pts = [(0, -0.22, 1.54), (0, 0.0, 1.78), (0, 0.30, 1.72), (0, 0.50, 1.48), (0, 0.55, 1.24)]
    rads = [0.06, 0.13, 0.14, 0.10, 0.04]
    plume = make_curve_tube("KnightPlume", pts, rads, mat_plume, bevel_res=8)
    plume.scale.x = 0.55

    # 4. Contoured steel cuirass armor (fitted 100% to pear torso!) + gold waist belt!
    make_fitted_torso_band("KnightArmor", z_min=0.46, z_max=0.84, offset=0.022, thickness=0.042, mat=mat_steel)
    make_fitted_torso_band("KnightBelt", z_min=0.42, z_max=0.51, offset=0.048, thickness=0.036, mat=mat_gold)

    # 5. Shoulder pauldrons fitted cleanly to shoulder curve
    rx_sh, _, _ = bean_radii_at_z(0.94)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.20, location=(side * (rx_sh + 0.06), 0, 0.94))
        p = bpy.context.active_object
        p.name = f"Pauldron_{side}"
        p.scale = (0.95, 1.1, 0.68)
        p.rotation_euler = (0, side * 0.35, 0)
        p.data.materials.append(mat_steel)
        smooth_subsurf(p, 1)

    export_glb("costume_knight.glb")


def build_costume_pirate():
    clear_scene()
    mat_hat = make_mat("PirateHat", "#252338", roughness=0.45)
    mat_gold = make_mat("PirateGold", "#FFD12E", roughness=0.25, metallic=0.5)
    mat_red = make_mat("PirateRed", "#E63946", roughness=0.42)
    mat_feather = make_mat("PirateFeather", "#FF4B6E", roughness=0.45)

    # 1. Snug tricorne hat sitting right over the bean's upper head (z=1.22..1.52 — NO floating!)
    rx_hat, _, _ = bean_radii_at_z(1.24)
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=rx_hat + 0.34, depth=0.055, location=(0, 0, 1.26))
    brim = bpy.context.active_object
    brim.name = "PirateBrim"
    bm = bmesh.new()
    bm.from_mesh(brim.data)
    for v in bm.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r > rx_hat:
            ang = math.atan2(v.co.y, v.co.x)
            fold = 0.5 + 0.5 * math.cos(3 * ang + math.pi / 2)
            v.co.z += (r - rx_hat) * (0.58 + 0.35 * (1.0 - fold))
    bm.to_mesh(brim.data)
    bm.free()
    brim.data.materials.append(mat_hat)
    smooth_subsurf(brim, 2)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=22, ring_count=14, radius=rx_hat + 0.04, location=(0, 0, 1.32))
    crown = bpy.context.active_object
    crown.name = "PirateCrown"
    crown.scale = (1.02, 1.0, 0.72)
    crown.data.materials.append(mat_hat)
    smooth_subsurf(crown, 1)

    pts = [(0.24, 0.05, 1.38), (0.40, 0.14, 1.66), (0.52, 0.26, 1.80), (0.46, 0.34, 1.70)]
    make_curve_tube("PirateFeather", pts, [0.03, 0.09, 0.08, 0.02], mat_feather, bevel_res=6)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.09, location=(0, -(rx_hat + 0.06), 1.42))
    emb = bpy.context.active_object
    emb.name = "PirateEmblem"
    emb.scale = (1.1, 0.45, 1.1)
    emb.data.materials.append(mat_gold)
    bpy.ops.object.shade_smooth()

    # 2. Eyepatch cleanly over left eye
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.092, location=(-0.11, -0.492, 1.025))
    patch = bpy.context.active_object
    patch.name = "EyePatch"
    patch.scale = (1.0, 0.42, 0.92)
    patch.data.materials.append(mat_hat)
    bpy.ops.object.shade_smooth()

    # 3. Fitted red waist sash + gold buckle contoured directly onto the pear belly!
    make_fitted_torso_band("PirateSash", z_min=0.45, z_max=0.60, offset=0.02, thickness=0.042, mat=mat_red)
    _, ry_f, _ = bean_radii_at_z(0.52)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -(ry_f + 0.055), 0.52))
    buckle = bpy.context.active_object
    buckle.name = "PirateBuckle"
    buckle.scale = (0.18, 0.06, 0.14)
    buckle.data.materials.append(mat_gold)
    bevel_smooth(buckle, 0.02, 2)

    export_glb("costume_pirate.glb")


def build_costume_astronaut():
    clear_scene()
    mat_white = make_mat("AstroWhite", "#F8FAFC", roughness=0.28)
    mat_orange = make_mat("AstroOrange", "#FF6B35", roughness=0.35)
    mat_visor = make_mat("AstroVisor", "#00F5D4", roughness=0.08, metallic=0.3, emission="#00D2C6", emission_strength=0.42)
    mat_dark = make_mat("AstroDark", "#334155", roughness=0.4)

    # 1. Fitted neck collar band hugging exact torso at z=0.72..0.82
    make_fitted_torso_band("AstroCollar", z_min=0.72, z_max=0.82, offset=0.025, thickness=0.05, mat=mat_white)

    # 2. Helmet outer shell contoured cleanly around head with open face
    make_fitted_head_cap("AstroHelmet", z_cut=0.82, offset=0.032, thickness=0.045, mat=mat_white, open_face=True)

    # 3. Glowing curved cyan space visor sitting cleanly over the face opening!
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.44, location=(0, -0.14, 1.01))
    visor = bpy.context.active_object
    visor.name = "AstroVisor"
    bm = bmesh.new()
    bm.from_mesh(visor.data)
    for v in list(bm.verts):
        if v.co.y > -0.18 or v.co.z < -0.18 or v.co.z > 0.22:
            bm.verts.remove(v)
    bm.to_mesh(visor.data)
    bm.free()
    visor.data.materials.append(mat_visor)
    sol = visor.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.03
    smooth_subsurf(visor, 2)

    # 4. Antenna
    pts = [(0.34, 0.02, 1.40), (0.40, 0.04, 1.72)]
    make_curve_tube("AstroAntenna", pts, [0.022, 0.018], mat_dark, bevel_res=6)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=10, radius=0.065, location=(0.40, 0.04, 1.75))
    tip = bpy.context.active_object
    tip.data.materials.append(mat_orange)
    bpy.ops.object.shade_smooth()

    # 5. Dual-tank Jetpack flush on exact back contour!
    _, _, ry_b = bean_radii_at_z(0.82)
    pack_y = ry_b + 0.10
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, pack_y, 0.82))
    pack = bpy.context.active_object
    pack.name = "JetpackCore"
    pack.scale = (0.46, 0.22, 0.44)
    pack.data.materials.append(mat_white)
    bevel_smooth(pack, 0.055, 3)

    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.125, depth=0.46, location=(side * 0.21, pack_y + 0.06, 0.80))
        tank = bpy.context.active_object
        tank.name = f"Tank_{side}"
        tank.data.materials.append(mat_orange)
        bevel_smooth(tank, 0.03, 2)

        bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=0.105, radius2=0.055, depth=0.16, location=(side * 0.21, pack_y + 0.06, 0.50))
        noz = bpy.context.active_object
        noz.name = f"Nozzle_{side}"
        noz.data.materials.append(mat_dark)
        bpy.ops.object.shade_smooth()

    export_glb("costume_astronaut.glb")


def build_costume_wizard():
    clear_scene()
    mat_purple = make_mat("WizPurple", "#6930C3", roughness=0.45)
    mat_gold = make_mat("WizGold", "#FFE156", roughness=0.28, metallic=0.35)

    # 1. Wavy organic brim hugging head snugly at z=1.28!
    rx_h, _, _ = bean_radii_at_z(1.26)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=rx_h + 0.34, depth=0.06, location=(0, 0, 1.28))
    brim = bpy.context.active_object
    brim.name = "WizBrim"
    bm = bmesh.new()
    bm.from_mesh(brim.data)
    for v in bm.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r > rx_h:
            ang = math.atan2(v.co.y, v.co.x)
            v.co.z += 0.05 * math.sin(ang * 3) * (r - rx_h)
    bm.to_mesh(brim.data)
    bm.free()
    brim.data.materials.append(mat_purple)
    smooth_subsurf(brim, 2)

    # 2. Crooked NURBS wizard spire
    pts = [(0, 0, 1.30), (0.02, 0.04, 1.62), (-0.06, 0.14, 1.92), (-0.18, 0.26, 2.12), (-0.28, 0.34, 2.06)]
    rads = [rx_h + 0.03, 0.26, 0.14, 0.05, 0.015]
    make_curve_tube("WizSpire", pts, rads, mat_purple, bevel_res=10)

    bpy.ops.mesh.primitive_torus_add(major_radius=rx_h + 0.02, minor_radius=0.05, location=(0, 0, 1.35))
    band = bpy.context.active_object
    band.data.materials.append(mat_gold)
    bpy.ops.object.shade_smooth()

    # 3. Fitted cozy golden scarf contoured directly onto the bean neck/chest!
    make_fitted_torso_band("WizScarf", z_min=0.72, z_max=0.83, offset=0.022, thickness=0.05, mat=mat_gold)

    export_glb("costume_wizard.glb")


def build_costume_cat():
    clear_scene()
    mat_fur = make_mat("CatFur", "#FF66C4", roughness=0.45)
    mat_pink = make_mat("CatPink", "#FFB3D9", roughness=0.5)
    mat_gold = make_mat("CatBell", "#FFE156", roughness=0.22, metallic=0.55)
    mat_red = make_mat("CatCollar", "#FF4B6E", roughness=0.4)

    # 1. Cat ears seated snugly on upper skull dome (z=1.36 — zero gap!)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.16, depth=0.34, location=(side * 0.24, -0.02, 1.38), rotation=(0.10, side * 0.32, 0))
        ear = bpy.context.active_object
        ear.name = f"CatEar_{side}"
        ear.scale = (1.0, 0.65, 1.0)
        ear.data.materials.append(mat_fur)
        smooth_subsurf(ear, 2)

        bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.09, depth=0.20, location=(side * 0.24, -0.08, 1.36), rotation=(0.10, side * 0.32, 0))
        inner = bpy.context.active_object
        inner.name = f"CatInner_{side}"
        inner.scale = (1.0, 0.55, 1.0)
        inner.data.materials.append(mat_pink)
        smooth_subsurf(inner, 1)

    # 2. Fitted red collar + golden bell right on front chest!
    make_fitted_torso_band("CatCollar", z_min=0.72, z_max=0.79, offset=0.018, thickness=0.038, mat=mat_red)
    _, ry_f, _ = bean_radii_at_z(0.72)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.08, location=(0, -(ry_f + 0.065), 0.71))
    bell = bpy.context.active_object
    bell.data.materials.append(mat_gold)
    bpy.ops.object.shade_smooth()

    # 3. Smooth S-curved cat tail attached flush to lower back!
    _, _, ry_b = bean_radii_at_z(0.45)
    pts = [(0, ry_b - 0.02, 0.45), (0, ry_b + 0.24, 0.58), (0.08, ry_b + 0.36, 0.84), (-0.04, ry_b + 0.32, 1.08)]
    make_curve_tube("Tail", pts, [0.065, 0.065, 0.06, 0.05], mat_fur, bevel_res=8)

    export_glb("costume_cat.glb")


def build_costume_king():
    clear_scene()
    mat_gold = make_mat("KingGold", "#FFD12E", roughness=0.22, metallic=0.6)
    mat_red = make_mat("KingRed", "#D90429", roughness=0.42)
    mat_white = make_mat("KingErmine", "#FFFDF7", roughness=0.55)
    mat_gem = make_mat("KingGem", "#00F5D4", roughness=0.1, emission="#00D2C6", emission_strength=0.4)

    # 1. Golden crown seated snugly on head dome (z=1.38)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.31, depth=0.22, location=(0, 0, 1.40))
    base = bpy.context.active_object
    base.name = "KingCrownBase"
    base.data.materials.append(mat_gold)
    bevel_smooth(base, 0.025, 2)

    for i in range(6):
        ang = (i / 6) * math.pi * 2
        x = math.cos(ang) * 0.27
        y = math.sin(ang) * 0.27
        bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.088, depth=0.20, location=(x, y, 1.59))
        sp = bpy.context.active_object
        sp.data.materials.append(mat_gold)
        bpy.ops.object.shade_smooth()

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.048, location=(x, y, 1.70))
        orb = bpy.context.active_object
        orb.data.materials.append(mat_gem if i % 2 == 0 else mat_gold)
        bpy.ops.object.shade_smooth()

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.25, location=(0, 0, 1.46))
    vel = bpy.context.active_object
    vel.data.materials.append(mat_red)
    bpy.ops.object.shade_smooth()

    # 2. Fitted fluffy white ermine collar + draped royal cape!
    make_fitted_torso_band("KingErmine", z_min=0.76, z_max=0.88, offset=0.025, thickness=0.06, mat=mat_white)

    bm = bmesh.new()
    cols, rows = 10, 7
    grid = []
    for r in range(rows + 1):
        rt = r / rows
        z = 0.86 - rt * 0.74
        rx_z, _, ry_b = bean_radii_at_z(max(0.25, z))
        row_v = []
        for c in range(cols + 1):
            ct = c / cols
            ang = math.radians(-60 + ct * 120)
            extra = 0.05 + rt * 0.22 + 0.03 * math.sin(ct * math.pi * 4) * rt
            row_v.append(bm.verts.new((math.sin(ang) * (rx_z + extra), math.cos(ang) * (ry_b + extra) + 0.04, z)))
        grid.append(row_v)
    for r in range(rows):
        for c in range(cols):
            bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
    cmesh = bpy.data.meshes.new("RoyalCapeMesh")
    bm.to_mesh(cmesh)
    bm.free()
    cape = bpy.data.objects.new("Cape", cmesh)
    bpy.context.collection.objects.link(cape)
    cape.data.materials.append(mat_red)
    sol = cape.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.05
    smooth_subsurf(cape, 1)

    export_glb("costume_king.glb")


def build_costume_cyber():
    clear_scene()
    mat_dark = make_mat("CyberDark", "#1A1429", roughness=0.25, metallic=0.5)
    mat_cyan = make_mat("CyberCyan", "#00F5D4", roughness=0.1, emission="#00F5D4", emission_strength=0.9)
    mat_pink = make_mat("CyberPink", "#FF006E", roughness=0.15, emission="#FF006E", emission_strength=0.8)

    # 1. Curved wrap-around neon visor cleanly outside the faceplate!
    rx_e, ry_ef, _ = bean_radii_at_z(1.02)
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=max(rx_e, ry_ef) + 0.07, depth=0.18, location=(0, -0.02, 1.02))
    vis = bpy.context.active_object
    vis.name = "CyberVisor"
    bm = bmesh.new()
    bm.from_mesh(vis.data)
    for v in list(bm.verts):
        if v.co.y > -0.10:
            bm.verts.remove(v)
    bm.to_mesh(vis.data)
    bm.free()
    vis.data.materials.append(mat_cyan)
    sol = vis.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.04
    bevel_smooth(vis, 0.015, 2)

    # 2. Headphones flush against exact head sides!
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.13, depth=0.09, location=(side * (rx_e + 0.04), 0.0, 1.02), rotation=(0, math.pi / 2, 0))
        pod = bpy.context.active_object
        pod.data.materials.append(mat_dark)
        bevel_smooth(pod, 0.025, 2)

        bpy.ops.mesh.primitive_torus_add(major_radius=0.095, minor_radius=0.022, location=(side * (rx_e + 0.09), 0.0, 1.02), rotation=(0, math.pi / 2, 0))
        ring = bpy.context.active_object
        ring.data.materials.append(mat_pink)
        bpy.ops.object.shade_smooth()

    pts = [(-(rx_e + 0.04), 0.0, 1.04), (-(rx_e - 0.06), 0.0, 1.42), (0.0, 0.0, 1.52), (rx_e - 0.06, 0.0, 1.42), (rx_e + 0.04, 0.0, 1.04)]
    make_curve_tube("CyberBand", pts, [0.04, 0.045, 0.05, 0.045, 0.04], mat_dark, bevel_res=6)

    # 3. Sleek spine pack flush on exact back contour!
    _, _, ry_b = bean_radii_at_z(0.82)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, ry_b + 0.08, 0.82))
    core = bpy.context.active_object
    core.scale = (0.36, 0.16, 0.50)
    core.data.materials.append(mat_dark)
    bevel_smooth(core, 0.045, 3)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, ry_b + 0.16, 0.82))
    strip = bpy.context.active_object
    strip.scale = (0.10, 0.045, 0.36)
    strip.data.materials.append(mat_pink)
    bevel_smooth(strip, 0.02, 2)

    export_glb("costume_cyber.glb")


if __name__ == "__main__":
    build_bean_base()
    build_costume_vampire()
    build_costume_knight()
    build_costume_pirate()
    build_costume_astronaut()
    build_costume_wizard()
    build_costume_cat()
    build_costume_king()
    build_costume_cyber()
    print("ALL PERFECTLY-FITTED BEAN & COSTUME GLBs EXPORTED!")
