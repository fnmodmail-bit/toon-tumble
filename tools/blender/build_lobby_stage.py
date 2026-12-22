import bpy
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


def make_mat(name, hex_color, roughness=0.38, metallic=0.0, emission=None, emission_strength=0.0):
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


def bevel_smooth(obj, width=0.08, segments=3):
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


def build_lobby_stage():
    clear_scene()

    mat_stage_top = make_mat("StageTop", "#38BDF8", roughness=0.35)
    mat_stage_side = make_mat("StageSide", "#1D4ED8", roughness=0.4)
    mat_pink = make_mat("StagePink", "#FF2E7E", roughness=0.32)
    mat_yellow = make_mat("StageYellow", "#FFD633", roughness=0.28)
    mat_cyan = make_mat("StageCyan", "#00F5D4", roughness=0.25, emission="#00D9C8", emission_strength=0.65)
    mat_purple = make_mat("StagePurple", "#7C3AED", roughness=0.35)
    mat_white = make_mat("StageWhite", "#FFFDF7", roughness=0.3)
    mat_bulb = make_mat("StageBulb", "#FFFBEB", roughness=0.1, emission="#FFE156", emission_strength=1.5)
    mat_truss = make_mat("StageTruss", "#2B2D42", roughness=0.35, metallic=0.4)

    # 1. Multi-tiered beveled circular Fall Guys studio stage (Z=0 is floor surface!)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=9.2, depth=1.6, location=(0, 0, -0.82))
    base = bpy.context.active_object
    base.name = "StageBase"
    base.data.materials.append(mat_stage_top)
    bevel_smooth(base, 0.16, 3)

    # Lower tiered skirt
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=10.4, depth=1.2, location=(0, 0, -1.95))
    skirt = bpy.context.active_object
    skirt.name = "StageSkirt"
    skirt.data.materials.append(mat_stage_side)
    bevel_smooth(skirt, 0.18, 3)

    # Glowing cyan LED ring strip around stage rim
    bpy.ops.mesh.primitive_torus_add(major_radius=9.28, minor_radius=0.16, major_segments=48, minor_segments=12, location=(0, 0, -0.18))
    led_ring = bpy.context.active_object
    led_ring.name = "StageLEDRing"
    led_ring.data.materials.append(mat_cyan)
    bpy.ops.object.shade_smooth()

    # Center spotlight medallion pad (raised 0.04m)
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=3.6, depth=0.12, location=(0, -0.4, -0.02))
    pad = bpy.context.active_object
    pad.name = "CenterPad"
    pad.data.materials.append(mat_white)
    bevel_smooth(pad, 0.04, 2)

    bpy.ops.mesh.primitive_torus_add(major_radius=3.65, minor_radius=0.11, major_segments=36, minor_segments=10, location=(0, -0.4, 0.02))
    pad_rim = bpy.context.active_object
    pad_rim.name = "CenterPadRim"
    pad_rim.data.materials.append(mat_pink)
    bpy.ops.object.shade_smooth()

    # 2. Giant curved Fall Guys Game-Show Backdrop Arches (+Y in Blender -> -Z Behind Player!)
    for idx, (rad, thick, y_off, mat) in enumerate([
        (8.6, 0.52, 5.8, mat_pink),
        (10.4, 0.42, 7.2, mat_yellow),
        (12.2, 0.36, 8.6, mat_purple),
    ]):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=rad,
            minor_radius=thick,
            major_segments=48,
            minor_segments=14,
            location=(0, y_off, -0.4),
            rotation=(math.pi / 2, 0, 0),
        )
        arch = bpy.context.active_object
        arch.name = f"BackdropArch_{idx}"
        arch.data.materials.append(mat)
        bpy.ops.object.shade_smooth()

    # Glowing marquee light bulbs along the main pink arch!
    for i in range(13):
        ang = math.radians(12 + (i / 12) * 156)
        x = math.cos(ang) * 8.6
        z = math.sin(ang) * 8.6 - 0.4
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.26, location=(x, 5.25, z))
        bulb = bpy.context.active_object
        bulb.name = f"ArchBulb_{i}"
        bulb.data.materials.append(mat_bulb)
        bpy.ops.object.shade_smooth()

    # 3. Studio Spotlight Towers on left and right edges!
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.38, depth=7.5, location=(side * 8.2, 3.2, 3.4))
        post = bpy.context.active_object
        post.name = f"SpotTower_{side}"
        post.data.materials.append(mat_truss)
        bevel_smooth(post, 0.05, 2)

        # Studio lamp housing angled toward center
        bpy.ops.mesh.primitive_cone_add(
            vertices=16,
            radius1=0.72,
            radius2=0.32,
            depth=1.2,
            location=(side * 7.6, 2.7, 6.8),
            rotation=(0.45, side * 0.85, 0),
        )
        lamp = bpy.context.active_object
        lamp.name = f"SpotLamp_{side}"
        lamp.data.materials.append(mat_yellow)
        bevel_smooth(lamp, 0.05, 2)

    # 4. Sculpted inflatable-style colorful game-show bumper bollards around the back rim
    bollard_colors = [mat_pink, mat_yellow, mat_purple, mat_cyan]
    for i in range(7):
        ang = math.radians(-55 + (i / 6) * 110)
        x = math.sin(ang) * 8.1
        y = math.cos(ang) * 8.1
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.45, depth=1.25, location=(x, y, 0.62))
        bol = bpy.context.active_object
        bol.name = f"RimBollard_{i}"
        bol.data.materials.append(bollard_colors[i % len(bollard_colors)])
        bevel_smooth(bol, 0.14, 3)

    # Export!
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            apply_all(obj)

    path = os.path.join(OUT_DIR, "lobby_stage.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"Exported: {path}")


if __name__ == "__main__":
    build_lobby_stage()
