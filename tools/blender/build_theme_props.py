import bpy
import bmesh
import math
import os

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "client", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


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


def make_mat(name, hex_color, roughness=0.4, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def apply_all(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    for m in list(obj.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=m.name)
        except Exception:
            pass


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            apply_all(obj)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"Exported: {path}")


# 1. Ice Crystal Cluster (for Arctic / Ice Slide map)
def build_prop_crystal():
    clear_scene()
    m1 = make_mat("IceMain", "#67E8F9", roughness=0.15, emission="#22D3EE", emission_strength=0.35)
    m2 = make_mat("IceLight", "#E0F2FE", roughness=0.1, emission="#BAE6FD", emission_strength=0.25)

    specs = [
        ((0, 0, 1.8), (0.65, 0.65, 3.6), (0.05, 0.04, 0), m1),
        ((-0.75, 0.25, 1.1), (0.45, 0.45, 2.2), (0.15, -0.28, 0.4), m2),
        ((0.72, -0.2, 1.3), (0.48, 0.48, 2.6), (-0.12, 0.24, -0.3), m1),
    ]
    for idx, (loc, sc, rot, mat) in enumerate(specs):
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=1.0, radius2=0.12, depth=1.0, location=loc, rotation=rot)
        c = bpy.context.active_object
        c.name = f"Crystal_{idx}"
        c.scale = sc
        c.data.materials.append(mat)
    export_glb("prop_crystal.glb")


# 2. Frosted Giant Donut (for Candy Kingdom map)
def build_prop_donut():
    clear_scene()
    mat_dough = make_mat("Dough", "#F4A261", roughness=0.5)
    mat_icing = make_mat("Icing", "#FF66C4", roughness=0.25)
    mat_sp1 = make_mat("Sp1", "#FFE156", roughness=0.3)
    mat_sp2 = make_mat("Sp2", "#00F5D4", roughness=0.3)

    bpy.ops.mesh.primitive_torus_add(major_radius=1.8, minor_radius=0.72, major_segments=28, minor_segments=14, location=(0, 0, 2.4), rotation=(math.pi / 2, 0, 0))
    dough = bpy.context.active_object
    dough.name = "DonutBase"
    dough.data.materials.append(mat_dough)
    bpy.ops.object.shade_smooth()

    bpy.ops.mesh.primitive_torus_add(major_radius=1.8, minor_radius=0.75, major_segments=28, minor_segments=14, location=(0, -0.08, 2.4), rotation=(math.pi / 2, 0, 0))
    icing = bpy.context.active_object
    icing.name = "DonutIcing"
    icing.scale = (1.0, 0.55, 1.0)
    icing.data.materials.append(mat_icing)
    bpy.ops.object.shade_smooth()

    for i in range(10):
        ang = (i / 10) * math.pi * 2
        x = math.cos(ang) * 1.8
        z = 2.4 + math.sin(ang) * 1.8
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.09, depth=0.35, location=(x, -0.52, z), rotation=(0, ang + 0.6, 0))
        sp = bpy.context.active_object
        sp.data.materials.append(mat_sp1 if i % 2 == 0 else mat_sp2)
        bpy.ops.object.shade_smooth()
    export_glb("prop_donut.glb")


# 3. Sculpted Floating Asteroid (for Space Low-Gravity map)
def build_prop_asteroid():
    clear_scene()
    mat_rock = make_mat("AstroRock", "#4C1D95", roughness=0.65)
    mat_glow = make_mat("AstroOre", "#00F5D4", roughness=0.2, emission="#00F5D4", emission_strength=0.9)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.9, location=(0, 0, 0))
    rock = bpy.context.active_object
    rock.name = "Asteroid"
    bm = bmesh.new()
    bm.from_mesh(rock.data)
    for i, v in enumerate(bm.verts):
        n = 0.82 + 0.34 * abs(math.sin(v.co.x * 2.1 + v.co.y * 1.7 + v.co.z * 2.9))
        v.co *= n
    bm.to_mesh(rock.data)
    bm.free()
    rock.data.materials.append(mat_rock)

    for i in range(4):
        ang = (i / 4) * math.pi * 2
        bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=0.35, depth=1.1, location=(math.cos(ang) * 1.6, math.sin(ang) * 1.6, 0.4), rotation=(0.4, 0.4, ang))
        ore = bpy.context.active_object
        ore.data.materials.append(mat_glow)
    export_glb("prop_asteroid.glb")


# 4. Obsidian Lava Pillar (for Volcano map)
def build_prop_volcano():
    clear_scene()
    mat_basalt = make_mat("Basalt", "#2B2233", roughness=0.6)
    mat_lava = make_mat("LavaGlow", "#FF5400", roughness=0.2, emission="#FF4800", emission_strength=1.2)

    bpy.ops.mesh.primitive_cylinder_add(vertices=7, radius=1.2, depth=5.8, location=(0, 0, 2.9))
    pil = bpy.context.active_object
    pil.name = "LavaPillar"
    pil.data.materials.append(mat_basalt)

    bpy.ops.mesh.primitive_torus_add(major_radius=1.24, minor_radius=0.16, major_segments=14, minor_segments=8, location=(0, 0, 2.2))
    r1 = bpy.context.active_object
    r1.data.materials.append(mat_lava)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.24, minor_radius=0.16, major_segments=14, minor_segments=8, location=(0, 0, 4.2))
    r2 = bpy.context.active_object
    r2.data.materials.append(mat_lava)
    export_glb("prop_volcano.glb")


# 5. Tropical Palm Tree (for Jungle Temple map)
def build_prop_palm():
    clear_scene()
    mat_trunk = make_mat("PalmTrunk", "#B07D62", roughness=0.6)
    mat_leaf = make_mat("PalmLeaf", "#2EC4B6", roughness=0.45)

    # Curved trunk via NURBS
    curve_data = bpy.data.curves.new(name="Trunk", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = 6
    curve_data.use_fill_caps = True
    sp = curve_data.splines.new("NURBS")
    pts = [(0, 0, 0), (0.2, 0, 1.8), (0.65, 0, 3.6), (0.95, 0, 5.2)]
    rads = [0.42, 0.34, 0.27, 0.20]
    sp.points.add(len(pts) - 1)
    for i, (pt, rad) in enumerate(zip(pts, rads)):
        sp.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        sp.points[i].radius = rad
    sp.use_endpoint_u = True
    trunk = bpy.data.objects.new("PalmTrunk", curve_data)
    bpy.context.collection.objects.link(trunk)
    trunk.data.materials.append(mat_trunk)
    bpy.context.view_layer.objects.active = trunk
    bpy.ops.object.select_all(action="DESELECT")
    trunk.select_set(True)
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.shade_smooth()

    for i in range(6):
        ang = (i / 6) * math.pi * 2
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.65, depth=2.6, location=(0.95 + math.cos(ang) * 1.15, math.sin(ang) * 1.15, 5.15), rotation=(0, 1.32, ang))
        leaf = bpy.context.active_object
        leaf.scale = (0.35, 1.0, 1.0)
        leaf.data.materials.append(mat_leaf)
        bpy.ops.object.shade_smooth()
    export_glb("prop_palm.glb")


# 6. Cyber Neon Portal Arch (for Cyber Run map)
def build_prop_neon_arch():
    clear_scene()
    mat_dark = make_mat("CyberFrame", "#1A1429", roughness=0.3)
    mat_cyan = make_mat("CyberGlow", "#00F5D4", roughness=0.1, emission="#00F5D4", emission_strength=1.2)
    mat_pink = make_mat("CyberPink", "#FF006E", roughness=0.1, emission="#FF006E", emission_strength=1.2)

    bpy.ops.mesh.primitive_torus_add(major_radius=9.5, minor_radius=0.52, major_segments=28, minor_segments=10, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0))
    outer = bpy.context.active_object
    outer.data.materials.append(mat_dark)
    bpy.ops.object.shade_smooth()

    bpy.ops.mesh.primitive_torus_add(major_radius=8.9, minor_radius=0.22, major_segments=28, minor_segments=8, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0))
    inner = bpy.context.active_object
    inner.data.materials.append(mat_cyan)
    bpy.ops.object.shade_smooth()

    for side in (-1, 1):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(side * 9.5, 0, 2.2))
        strip = bpy.context.active_object
        strip.scale = (0.35, 0.8, 3.6)
        strip.data.materials.append(mat_pink)
    export_glb("prop_neon_arch.glb")


if __name__ == "__main__":
    build_prop_crystal()
    build_prop_donut()
    build_prop_asteroid()
    build_prop_volcano()
    build_prop_palm()
    build_prop_neon_arch()
    print("ALL 6 THEMED BLENDER PROPS EXPORTED!")
