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


def make_mat(name, hex_color, roughness=0.35, metallic=0.0, emission=None, emission_strength=0.0):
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


def bevel_smooth(obj, width=0.05, segments=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()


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


# 1. Sculpted Fall Guys Mushroom Pinball Bumper (unit radius=1.0, height~1.4)
def build_obs_bumper():
    clear_scene()
    mat_base = make_mat("BumpBase", "#2B2D42", roughness=0.4)
    mat_cap = make_mat("BumpCap", "#FF2E7E", roughness=0.28)
    mat_ring = make_mat("BumpRing", "#FFE156", roughness=0.2, emission="#FFB703", emission_strength=0.45)
    mat_white = make_mat("BumpWhite", "#FFFFFF", roughness=0.25)

    # Chunky beveled base
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.86, depth=0.35, location=(0, 0, 0.175))
    b = bpy.context.active_object
    b.data.materials.append(mat_base)
    bevel_smooth(b, 0.04, 2)

    # Spring stem
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.58, depth=0.55, location=(0, 0, 0.58))
    stem = bpy.context.active_object
    stem.data.materials.append(mat_white)
    bpy.ops.object.shade_smooth()

    # Glossy mushroom bumper cushion cap
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1.02, depth=0.55, location=(0, 0, 1.05))
    cap = bpy.context.active_object
    cap.name = "BumperCap"
    cap.data.materials.append(mat_cap)
    bevel_smooth(cap, 0.14, 3)

    # Glowing yellow bumper ring around equator
    bpy.ops.mesh.primitive_torus_add(major_radius=1.03, minor_radius=0.11, major_segments=24, minor_segments=10, location=(0, 0, 1.02))
    ring = bpy.context.active_object
    ring.data.materials.append(mat_ring)
    bpy.ops.object.shade_smooth()

    # Top dome button
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=0.56, location=(0, 0, 1.28))
    dome = bpy.context.active_object
    dome.scale = (1.0, 1.0, 0.42)
    dome.data.materials.append(mat_white)
    bpy.ops.object.shade_smooth()

    export_glb("obs_bumper.glb")


# 2. Epic Stadium Finish Line Arch (width ~17m, height ~11m)
def build_obs_finish_arch():
    clear_scene()
    mat_pink = make_mat("ArchPink", "#FF2E7E", roughness=0.32)
    mat_gold = make_mat("ArchGold", "#FFD633", roughness=0.22, metallic=0.45)
    mat_cyan = make_mat("ArchCyan", "#00F5D4", roughness=0.2, emission="#00D9C8", emission_strength=0.6)
    mat_dark = make_mat("ArchDark", "#1E1B2E", roughness=0.4)
    mat_bulb = make_mat("ArchBulb", "#FFFBEB", roughness=0.1, emission="#FFE156", emission_strength=1.4)

    # Twin sculpted stadium pillars with beveled bases
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=1.15, depth=1.0, location=(side * 8.2, 0, 0.5))
        base = bpy.context.active_object
        base.data.materials.append(mat_dark)
        bevel_smooth(base, 0.12, 2)

        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.72, depth=8.2, location=(side * 8.2, 0, 4.8))
        pil = bpy.context.active_object
        pil.data.materials.append(mat_pink)
        bevel_smooth(pil, 0.08, 2)

        # Glowing cyan ring bands on pillars
        for z in (2.5, 5.2, 7.6):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.78, minor_radius=0.11, major_segments=18, minor_segments=8, location=(side * 8.2, 0, z))
            r = bpy.context.active_object
            r.data.materials.append(mat_cyan)
            bpy.ops.object.shade_smooth()

    # Sweeping curved top marquee arch
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 9.2))
    banner = bpy.context.active_object
    banner.scale = (18.2, 1.35, 2.2)
    banner.data.materials.append(mat_gold)
    bevel_smooth(banner, 0.22, 3)

    # Marquee bulbs across the front & back of banner
    for i in range(9):
        x = -7.2 + i * 1.8
        for y in (-0.72, 0.72):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.22, location=(x, y, 9.2))
            bulb = bpy.context.active_object
            bulb.name = f"ArchBulb_{i}_{y}"
            bulb.data.materials.append(mat_bulb)
            bpy.ops.object.shade_smooth()

    # Giant sculpted golden crown trophy perched on top of the finish arch!
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=1.25, depth=0.9, location=(0, 0, 10.9))
    cbase = bpy.context.active_object
    cbase.data.materials.append(mat_gold)
    bevel_smooth(cbase, 0.08, 2)

    for i in range(6):
        ang = (i / 6) * math.pi * 2
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.35, depth=0.95, location=(math.cos(ang) * 1.05, math.sin(ang) * 1.05, 11.75))
        sp = bpy.context.active_object
        sp.data.materials.append(mat_gold)
        bpy.ops.object.shade_smooth()

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.22, location=(math.cos(ang) * 1.05, math.sin(ang) * 1.05, 12.25))
        orb = bpy.context.active_object
        orb.data.materials.append(mat_cyan if i % 2 == 0 else mat_pink)
        bpy.ops.object.shade_smooth()

    export_glb("obs_finish_arch.glb")


# 3. Sculpted Sweeper Rotor Hub
def build_obs_sweeper_hub():
    clear_scene()
    mat_dark = make_mat("HubDark", "#252338", roughness=0.35, metallic=0.3)
    mat_yellow = make_mat("HubYellow", "#FFD633", roughness=0.28)
    mat_glow = make_mat("HubGlow", "#FF2E7E", roughness=0.15, emission="#FF2E7E", emission_strength=0.7)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=1.18, depth=0.45, location=(0, 0, 0.22))
    base = bpy.context.active_object
    base.data.materials.append(mat_dark)
    bevel_smooth(base, 0.06, 2)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.92, depth=1.1, location=(0, 0, 0.95))
    mid = bpy.context.active_object
    mid.data.materials.append(mat_yellow)
    bevel_smooth(mid, 0.08, 2)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=0.78, location=(0, 0, 1.55))
    cap = bpy.context.active_object
    cap.scale = (1.0, 1.0, 0.55)
    cap.data.materials.append(mat_glow)
    bpy.ops.object.shade_smooth()

    export_glb("obs_sweeper_hub.glb")


# 4. Sculpted Cartoon Padded Wrecking Ball (unit radius=1.0)
def build_obs_pendulum_bob():
    clear_scene()
    mat_ball = make_mat("BobMain", "#FF006E", roughness=0.32)
    mat_band = make_mat("BobBand", "#FFD633", roughness=0.25, metallic=0.3)
    mat_dark = make_mat("BobDark", "#1E1B2E", roughness=0.4)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=22, ring_count=16, radius=1.0, location=(0, 0, 0))
    ball = bpy.context.active_object
    ball.data.materials.append(mat_ball)
    bpy.ops.object.shade_smooth()

    # Equatorial armored band + bumper studs
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.14, major_segments=22, minor_segments=10, location=(0, 0, 0))
    band = bpy.context.active_object
    band.data.materials.append(mat_band)
    bpy.ops.object.shade_smooth()

    for i in range(8):
        ang = (i / 8) * math.pi * 2
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.18, location=(math.cos(ang) * 1.08, math.sin(ang) * 1.08, 0))
        stud = bpy.context.active_object
        stud.data.materials.append(mat_dark)
        bpy.ops.object.shade_smooth()

    # Top shackle loop
    bpy.ops.mesh.primitive_torus_add(major_radius=0.28, minor_radius=0.08, major_segments=14, minor_segments=8, location=(0, 0, 1.06), rotation=(math.pi / 2, 0, 0))
    ring = bpy.context.active_object
    ring.data.materials.append(mat_dark)
    bpy.ops.object.shade_smooth()

    export_glb("obs_pendulum_bob.glb")


# 5. Sculpted Spring Trampoline Bounce Pad (unit radius=1.0)
def build_obs_bounce_pad():
    clear_scene()
    mat_base = make_mat("PadBase", "#1E1B2E", roughness=0.4)
    mat_spring = make_mat("PadSpring", "#FFD633", roughness=0.25, metallic=0.5)
    mat_top = make_mat("PadTop", "#00F5D4", roughness=0.2, emission="#00D9C8", emission_strength=0.45)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=1.05, depth=0.18, location=(0, 0, 0.09))
    base = bpy.context.active_object
    base.data.materials.append(mat_base)
    bevel_smooth(base, 0.03, 2)

    # Twin coiled rings underneath
    for z in (0.24, 0.40):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.68, minor_radius=0.075, major_segments=20, minor_segments=8, location=(0, 0, z))
        sp = bpy.context.active_object
        sp.data.materials.append(mat_spring)
        bpy.ops.object.shade_smooth()

    # Cushioned glowing jump pad top
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=1.0, depth=0.22, location=(0, 0, 0.56))
    top = bpy.context.active_object
    top.data.materials.append(mat_top)
    bevel_smooth(top, 0.07, 2)

    export_glb("obs_bounce_pad.glb")


# 6. Floating Game-Show Stadium Blimp!
def build_env_blimp():
    clear_scene()
    mat_hull = make_mat("BlimpHull", "#FF2E7E", roughness=0.35)
    mat_stripe = make_mat("BlimpStripe", "#FFD633", roughness=0.3)
    mat_fin = make_mat("BlimpFin", "#00D9C8", roughness=0.35)
    mat_cab = make_mat("BlimpCab", "#1E1B2E", roughness=0.4)

    # Streamlined blimp hull
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=2.2, location=(0, 0, 0))
    hull = bpy.context.active_object
    hull.scale = (2.25, 1.0, 1.05)
    hull.data.materials.append(mat_hull)
    bpy.ops.object.shade_smooth()

    # Racing stripe ring around middle
    bpy.ops.mesh.primitive_torus_add(major_radius=2.22, minor_radius=0.22, major_segments=24, minor_segments=10, location=(0, 0, 0), rotation=(0, math.pi / 2, 0))
    st = bpy.context.active_object
    st.data.materials.append(mat_stripe)
    bpy.ops.object.shade_smooth()

    # 4 tail fins
    for rot_x in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-4.1, 0, 0))
        fin = bpy.context.active_object
        fin.scale = (1.6, 0.16, 1.9)
        fin.location = (-3.9, math.sin(rot_x) * 1.4, math.cos(rot_x) * 1.4)
        fin.rotation_euler = (rot_x, 0, 0)
        fin.data.materials.append(mat_fin)
        bevel_smooth(fin, 0.05, 2)

    # Gondola cabin underneath
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.2, 0, -2.55))
    cab = bpy.context.active_object
    cab.scale = (2.1, 0.9, 0.85)
    cab.data.materials.append(mat_cab)
    bevel_smooth(cab, 0.14, 2)

    export_glb("env_blimp.glb")


if __name__ == "__main__":
    build_obs_bumper()
    build_obs_finish_arch()
    build_obs_sweeper_hub()
    build_obs_pendulum_bob()
    build_obs_bounce_pad()
    build_env_blimp()
    print("ALL 6 DETAILED OBSTACLE & ENV BLENDER GLBs EXPORTED!")
