"""Render the sample battery and its working label as an RGBA sequence in Blender 4.3."""

import sys
from math import cos, pi, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector

out, *frames = sys.argv[sys.argv.index("--") + 1 :]
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 10
s.cycles.max_bounces = 3
s.cycles.use_denoising = False
s.render.resolution_x, s.render.resolution_y = 1080, 1536
s.render.film_transparent = True
s.render.image_settings.color_mode = "RGBA"
s.render.image_settings.compression = 12
s.world = bpy.data.worlds.new("Studio")
s.world.color = (0.13, 0.16, 0.3)
p = bpy.context.preferences.addons["cycles"].preferences
if sys.platform == "darwin":
    p.compute_device_type = "METAL"
    p.refresh_devices()
    for d in p.devices:
        d.use = d.type == "METAL"
    if any(d.use for d in p.devices):
        s.cycles.device = "GPU"


def finish(name, rgb, metal=0, rough=0.35):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    return m


white = finish("Porcelain", (0.78, 0.8, 0.88), 0.17, 0.23)
side = finish("Soft alloy", (0.38, 0.4, 0.47), 0.46)
dark = finish("Graphite", (0.018, 0.021, 0.036), 0.62)
steel = finish("Steel", (0.5, 0.53, 0.6), 0.85, 0.19)
paper = finish("Sticker", (0.93, 0.93, 0.95))
led = finish("LED", (0.03, 0.6, 0.87))
emission = led.node_tree.nodes.get("Principled BSDF").inputs
emission["Emission Color"].default_value = (0.12, 0.8, 1, 1)
emission["Emission Strength"].default_value = 3


def part(name, location, size, radius, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    o = bpy.context.object
    o.name, o.dimensions = name, size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    mod = o.modifiers.new("Fillet", "BEVEL")
    mod.width, mod.segments, mod.harden_normals = radius, 10, True
    o.modifiers.new("Normals", "WEIGHTED_NORMAL")


part("Rear", (0, 0.105, 0), (2.05, 0.64, 3.55), 0.15, side)
part("Gasket", (0, -0.17, 0.03), (2.035, 0.18, 3.465), 0.085, dark)
part("Cover", (0, -0.29, 0.032), (2.05, 0.31, 3.49), 0.145, white)
part("Indicator", (0, -0.446, 0.88), (0.092, 0.025, 1.08), 0.012, steel)
part("Lens", (0, -0.46, 0.88), (0.078, 0.012, 1.058), 0.005, dark)
for k in range(16):
    part(
        "Charge",
        (0, -0.467, 0.407 + k * 0.063),
        (0.047, 0.004, 0.021),
        0.002,
        led if k < 12 else side,
    )
for k in range(3):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.044,
        minor_radius=0.005,
        location=(0, -0.446, -k * 0.063),
        rotation=(pi / 2, 0, 0),
    )
    bpy.context.object.data.materials.append(steel)
for k in range(6):
    for radius, z, depth, mat in [
        (0.085, -1.79, 0.075, steel),
        (0.065, -1.848, 0.085, dark),
        (0.058, -1.896, 0.02, steel),
    ]:
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=32,
            radius=radius,
            depth=depth,
            location=(k * 0.235 - 0.59, 0.013, z),
        )
        bpy.context.object.data.materials.append(mat)

part("Product label", (0, -0.446, -1.045), (1.2, 0.009, 0.471), 0.004, paper)
qr = finish("Sample code", (1, 1, 1))
n = qr.node_tree.nodes
im = n.new("ShaderNodeTexImage")
im.image = bpy.data.images.load(str(Path(out) / "label.png"))
im.interpolation = "Closest"
qr.node_tree.links.new(
    im.outputs["Color"], n.get("Principled BSDF").inputs["Base Color"]
)
bpy.ops.mesh.primitive_plane_add(
    size=1.2, location=(0, -0.452, -1.045), rotation=(pi / 2, 0, 0)
)
bpy.context.object.data.materials.append(qr)
bpy.context.object.scale.y = 0.39


def point(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


for pos, color, w, h, power in [
    ((-3, -4, 4), (1, 0.96, 0.93), 2.5, 4, 490),
    ((2, 1.2, 3), (0.52, 0.72, 1), 2, 3, 640),
    ((4, -2, -1), (0.38, 0.52, 1), 1, 5, 160),
    ((-1, 2, -2), (0.18, 0.39, 1), 3, 1, 500),
]:
    bpy.ops.object.light_add(type="AREA", location=pos)
    o = bpy.context.object
    o.data.color, o.data.energy = color, power
    o.data.shape, o.data.size, o.data.size_y = "RECTANGLE", w, h
    point(o, (0, 0, 0))
bpy.ops.object.camera_add()
cam = s.camera = bpy.context.object
cam.data.lens = 64
for f in map(int, frames) if frames else range(210):
    t = f / 30
    p = min(1, max(0, (t - 1.7) / 2.8))
    a = p * p * p * (10 + p * (-15 + 6 * p))
    theta = radians(-14 + 6 * t + 9 * a)
    r = 4.92 + 0.19 * t + 5.25 * a
    z = -1.05 + a * 1.03
    cam.location = (sin(theta) * r, -cos(theta) * r - 0.45, z + 0.3 + a * 1.22)
    point(cam, (0, -0.45 + a * 0.42, z))
    s.render.filepath = str(Path(out) / f"{f:03}.png")
    bpy.ops.render.render(write_still=True)
