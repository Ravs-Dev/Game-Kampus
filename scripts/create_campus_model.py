"""Create a lightweight GLB campus model from the UBBG floor-plan massing.

The source plan is architectural 2D documentation, so this script intentionally
creates a simplified 3D massing model instead of pretending to know exact
elevations. The layout keeps the four main building groups and the open
circulation space visible from a third-person game camera.
"""

from __future__ import annotations

import math
import os
from pathlib import Path

import bpy


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "models" / "kampus.glb"


def rgb(hex_value: str) -> tuple[float, float, float]:
    value = hex_value.lstrip("#")
    return tuple(int(value[index : index + 2], 16) / 255 for index in (0, 2, 4))


def make_material(
    name: str,
    color: str,
    roughness: float = 0.75,
    metallic: float = 0.0,
    alpha: float = 1.0,
) -> bpy.types.Material:
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*rgb(color), alpha)
    material.use_nodes = True

    principled = material.node_tree.nodes.get("Principled BSDF")
    if principled:
        principled.inputs["Base Color"].default_value = (*rgb(color), alpha)
        principled.inputs["Roughness"].default_value = roughness
        principled.inputs["Metallic"].default_value = metallic
        if "Alpha" in principled.inputs:
            principled.inputs["Alpha"].default_value = alpha

    if alpha < 1.0:
        material.surface_render_method = "DITHERED"
    return material


def apply_bevel(obj: bpy.types.Object, amount: float) -> None:
    if amount <= 0:
        return
    modifier = obj.modifiers.new(name="Soft edges", type="BEVEL")
    modifier.width = amount
    modifier.segments = 2
    modifier.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    obj.select_set(False)


def add_box(
    name: str,
    dimensions: tuple[float, float, float],
    location: tuple[float, float, float],
    material: bpy.types.Material,
    bevel: float = 0.0,
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler = rotation
    obj.data.materials.append(material)
    apply_bevel(obj, bevel)
    return obj


def add_cylinder(
    name: str,
    radius: float,
    depth: float,
    location: tuple[float, float, float],
    material: bpy.types.Material,
    vertices: int = 12,
    rotation: tuple[float, float, float] = (-math.pi / 2, 0.0, 0.0),
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=depth,
        location=location,
    )
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = rotation
    obj.data.materials.append(material)
    return obj


def add_icosphere(
    name: str,
    radius: float,
    location: tuple[float, float, float],
    material: bpy.types.Material,
    scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_ico_sphere_add(
        subdivisions=2,
        radius=radius,
        location=location,
    )
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    return obj


def add_text_label(
    name: str,
    text: str,
    location: tuple[float, float, float],
    size: float,
    material: bpy.types.Material,
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> bpy.types.Object:
    bpy.ops.object.text_add(location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.body = text
    obj.data.align_x = "CENTER"
    obj.data.align_y = "CENTER"
    obj.data.size = size
    obj.data.extrude = 0.025
    obj.data.bevel_depth = 0.008
    obj.rotation_euler = rotation
    obj.data.materials.append(material)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)
    return obj


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for datablocks in (
        bpy.data.meshes,
        bpy.data.curves,
        bpy.data.materials,
        bpy.data.cameras,
        bpy.data.lights,
    ):
        for datablock in list(datablocks):
            if datablock.users == 0:
                datablocks.remove(datablock)


def add_window_row(
    code: str,
    center_x: float,
    center_z: float,
    length: float,
    width: float,
    y: float,
    window_material: bpy.types.Material,
    frame_material: bpy.types.Material,
) -> None:
    front_z = center_z - width / 2 - 0.06
    back_z = center_z + width / 2 + 0.06
    usable_length = max(4.0, length - 4.0)
    count = max(2, int(usable_length // 3.2))
    spacing = usable_length / count

    for index in range(count):
        x = center_x - usable_length / 2 + spacing * (index + 0.5)
        for side, z in (("Front", front_z), ("Back", back_z)):
            add_box(
                f"Window_{code}_{side}_{index}",
                (1.45, 1.12, 0.08),
                (x, y, z),
                window_material,
                bevel=0.025,
            )
            add_box(
                f"WindowFrame_{code}_{side}_{index}",
                (1.62, 1.28, 0.035),
                (x, y, z + (0.045 if side == "Front" else -0.045)),
                frame_material,
                bevel=0.018,
            )

    front_x = center_x - length / 2 - 0.06
    back_x = center_x + length / 2 + 0.06
    usable_width = max(4.0, width - 4.0)
    side_count = max(2, int(usable_width // 3.2))
    side_spacing = usable_width / side_count

    for index in range(side_count):
        z = center_z - usable_width / 2 + side_spacing * (index + 0.5)
        for side, x in (("Left", front_x), ("Right", back_x)):
            add_box(
                f"Window_{code}_{side}_{index}",
                (0.08, 1.12, 1.45),
                (x, y, z),
                window_material,
                bevel=0.025,
            )


def add_gable_roof(
    code: str,
    center_x: float,
    center_z: float,
    length: float,
    width: float,
    roof_y: float,
    roof_material: bpy.types.Material,
    accent_material: bpy.types.Material,
) -> None:
    """Add the shallow orange gable roof seen on the UBBG buildings."""
    pitch = math.radians(18.0)
    panel_width = width / 2.0 + 1.15
    panel_length = length + 1.35
    drop = math.sin(pitch) * panel_width / 2.0
    panel_y = roof_y + 0.38 + drop

    for side in (-1, 1):
        add_box(
            f"Roof_{code}_Slope{side}",
            (panel_length, 0.24, panel_width),
            (center_x, panel_y, center_z + side * (width / 4.0 + 0.12)),
            roof_material,
            bevel=0.06,
            rotation=(side * pitch, 0.0, 0.0),
        )

    ridge_y = roof_y + 0.38 + drop * 2.0
    add_box(
        f"Roof_{code}_Ridge",
        (panel_length, 0.34, 0.48),
        (center_x, ridge_y, center_z),
        accent_material,
        bevel=0.06,
    )
    for side in (-1, 1):
        add_box(
            f"Roof_{code}_Eave{side}",
            (panel_length + 0.18, 0.22, 0.26),
            (center_x, roof_y + 0.28, center_z + side * (width / 2.0 + 0.35)),
            accent_material,
            bevel=0.04,
        )


def add_building_block(
    code: str,
    center_x: float,
    center_z: float,
    length: float,
    width: float,
    floors: int,
    body_material: bpy.types.Material,
    accent_material: bpy.types.Material,
    window_material: bpy.types.Material,
    roof_material: bpy.types.Material,
    label_material: bpy.types.Material,
    label: str,
    sign_material: bpy.types.Material | None = None,
) -> float:
    floor_height = 3.25
    body_height = 3.0
    pad_material = make_material(f"Paving_{code}", "#C8D1D5", roughness=0.9)

    add_box(
        f"PathPad_{code}",
        (length + 3.2, 0.12, width + 3.2),
        (center_x, 0.06, center_z),
        pad_material,
        bevel=0.25,
    )

    for floor_index in range(floors):
        floor_y = 0.38 + floor_index * floor_height + body_height / 2
        add_box(
            f"Building_{code}_Wall_Floor{floor_index + 1}",
            (length, body_height, width),
            (center_x, floor_y, center_z),
            body_material,
            bevel=0.12,
        )
        add_box(
            f"Slab_{code}_Floor{floor_index + 1}",
            (length + 0.55, 0.18, width + 0.55),
            (center_x, 0.38 + floor_index * floor_height, center_z),
            accent_material,
            bevel=0.04,
        )

        window_y = 0.38 + floor_index * floor_height + 1.78
        add_window_row(
            code,
            center_x,
            center_z,
            length,
            width,
            window_y,
            window_material,
            accent_material,
        )

        for x in (center_x - length / 2 + 0.28, center_x + length / 2 - 0.28):
            for z in (center_z - width / 2 - 0.02, center_z + width / 2 + 0.02):
                add_box(
                    f"Column_{code}_{floor_index}_{x:.1f}_{z:.1f}",
                    (0.32, body_height + 0.08, 0.32),
                    (x, floor_y, z),
                    accent_material,
                    bevel=0.04,
                )

    total_height = 0.38 + floors * floor_height
    roof_y = total_height + 0.18
    add_box(
        f"RoofBase_{code}",
        (length + 1.0, 0.42, width + 1.0),
        (center_x, roof_y, center_z),
        roof_material,
        bevel=0.12,
    )
    add_gable_roof(
        code,
        center_x,
        center_z,
        length,
        width,
        roof_y,
        roof_material,
        accent_material,
    )

    # Main entrance faces the negative-Z side, matching the approach shown in
    # the plan. Stairs and the door are decorative and intentionally not
    # included in the collision naming convention.
    door_z = center_z - width / 2 - 0.08
    add_box(
        f"Door_{code}",
        (2.5, 2.25, 0.1),
        (center_x, 1.48, door_z),
        window_material,
        bevel=0.04,
    )
    add_box(
        f"Canopy_{code}",
        (4.0, 0.22, 1.25),
        (center_x, 2.75, door_z - 0.58),
        accent_material,
        bevel=0.08,
    )
    for step_index in range(3):
        add_box(
            f"Stair_{code}_{step_index}",
            (4.0, 0.18, 0.42),
            (
                center_x,
                0.16 + step_index * 0.16,
                door_z - 0.58 - step_index * 0.4,
            ),
            accent_material,
            bevel=0.035,
        )

    if sign_material is not None and code in {"A", "B", "C", "D"}:
        sign_length = min(max(8.0, length * 0.68), 22.0)
        sign_y = total_height - 0.78
        subtitle_size = max(0.22, min(0.34, sign_length / 52.0))
        for side, facade_z, rotation, side_name in (
            (-1, center_z - width / 2.0 - 0.10, math.pi / 2.0, "Front"),
            (1, center_z + width / 2.0 + 0.10, -math.pi / 2.0, "Back"),
        ):
            add_box(
                f"FacadeSign_{code}_{side_name}",
                (sign_length, 1.38, 0.16),
                (center_x, sign_y, facade_z),
                accent_material,
                bevel=0.06,
            )
            text_z = facade_z + side * 0.10
            add_text_label(
                f"Facade{side_name}_{code}_UBBG",
                "UBBG",
                (center_x, sign_y + 0.20, text_z),
                1.14,
                sign_material,
                rotation=(rotation, 0.0, 0.0),
            )
            add_text_label(
                f"Facade{side_name}_{code}_Name",
                "UNIVERSITAS BINA BANGSA GETSEMPENA",
                (center_x, sign_y - 0.39, text_z),
                subtitle_size,
                sign_material,
                rotation=(rotation, 0.0, 0.0),
            )
    return roof_y + 0.6


def add_connector(
    code: str,
    center_x: float,
    center_z: float,
    length: float,
    width: float,
    body_material: bpy.types.Material,
    accent_material: bpy.types.Material,
    roof_material: bpy.types.Material,
    window_material: bpy.types.Material,
) -> None:
    """Join the plan's adjacent masses into a more believable campus cluster."""
    floor_height = 3.25
    body_height = 2.72
    floors = 2
    for floor_index in range(floors):
        floor_y = 0.38 + floor_index * floor_height + body_height / 2.0
        add_box(
            f"Building_{code}_Wall_Floor{floor_index + 1}",
            (length, body_height, width),
            (center_x, floor_y, center_z),
            body_material,
            bevel=0.10,
        )
        add_box(
            f"Slab_{code}_Floor{floor_index + 1}",
            (length + 0.45, 0.18, width + 0.45),
            (center_x, 0.38 + floor_index * floor_height, center_z),
            accent_material,
            bevel=0.03,
        )
        add_window_row(
            f"{code}_{floor_index + 1}",
            center_x,
            center_z,
            length,
            width,
            0.38 + floor_index * floor_height + 1.55,
            window_material,
            accent_material,
        )

    roof_y = 0.38 + floors * floor_height + 0.18
    add_box(
        f"Roof_{code}",
        (length + 0.75, 0.32, width + 0.75),
        (center_x, roof_y, center_z),
        roof_material,
        bevel=0.08,
    )
    add_gable_roof(
        code,
        center_x,
        center_z,
        length,
        width,
        roof_y,
        roof_material,
        accent_material,
    )


def add_road_segment(
    name: str,
    center_x: float,
    center_z: float,
    length: float,
    width: float,
    road_material: bpy.types.Material,
    line_material: bpy.types.Material,
    horizontal: bool = True,
) -> None:
    dimensions = (length, 0.08, width) if horizontal else (width, 0.08, length)
    add_box(name, dimensions, (center_x, 0.14, center_z), road_material, bevel=0.08)

    dash_length = 2.8
    dash_count = max(1, int((length - 4) // (dash_length * 2.0)))
    for index in range(dash_count):
        offset = -length / 2 + 3.0 + index * (dash_length * 2.0)
        if horizontal:
            location = (center_x + offset, 0.205, center_z)
            dimensions = (dash_length, 0.035, 0.12)
        else:
            location = (center_x, 0.205, center_z + offset)
            dimensions = (0.12, 0.035, dash_length)
        add_box(f"RoadLine_{name}_{index}", dimensions, location, line_material, bevel=0.01)


def add_tree(
    index: int,
    x: float,
    z: float,
    scale: float,
    trunk_material: bpy.types.Material,
    foliage_material: bpy.types.Material,
) -> None:
    add_cylinder(f"TreeTrunk_{index}", 0.22 * scale, 2.2 * scale, (x, 1.1 * scale, z), trunk_material)
    add_icosphere(
        f"TreeCrown_{index}",
        1.35 * scale,
        (x, 2.75 * scale, z),
        foliage_material,
        scale=(1.0, 1.05, 1.0),
    )
    add_icosphere(
        f"TreeCrownTop_{index}",
        0.95 * scale,
        (x + 0.35 * scale, 3.65 * scale, z - 0.15 * scale),
        foliage_material,
        scale=(1.0, 0.9, 1.0),
    )


def add_street_light(
    index: int,
    x: float,
    z: float,
    pole_material: bpy.types.Material,
    lamp_material: bpy.types.Material,
) -> None:
    add_cylinder(f"LampPost_{index}", 0.08, 3.4, (x, 1.7, z), pole_material, vertices=10)
    add_icosphere(f"Lamp_{index}", 0.18, (x, 3.45, z), lamp_material, scale=(1.3, 0.65, 1.3))


def add_flag_pole(
    index: int,
    x: float,
    z: float,
    pole_material: bpy.types.Material,
    flag_material: bpy.types.Material,
    white_material: bpy.types.Material,
) -> None:
    add_box(
        f"FlagPole_{index}",
        (0.08, 5.0, 0.08),
        (x, 2.5, z),
        pole_material,
        bevel=0.02,
    )
    add_box(
        f"Flag_{index}_Red",
        (1.45, 0.42, 0.05),
        (x + 0.72, 4.45, z),
        flag_material,
        bevel=0.01,
    )
    add_box(
        f"Flag_{index}_White",
        (1.45, 0.42, 0.05),
        (x + 0.72, 4.03, z),
        white_material,
        bevel=0.01,
    )


def add_motorcycle(
    index: int,
    x: float,
    z: float,
    body_material: bpy.types.Material,
    dark_material: bpy.types.Material,
    accent_material: bpy.types.Material,
) -> None:
    """Small parking props make the front lot read like a lived-in campus."""
    for wheel_index, wheel_x in enumerate((x - 0.68, x + 0.68)):
        add_cylinder(
            f"Motorcycle_{index}_Wheel{wheel_index}",
            0.28,
            0.13,
            (wheel_x, 0.36, z),
            dark_material,
            vertices=12,
            rotation=(0.0, 0.0, 0.0),
        )
    add_box(
        f"Motorcycle_{index}_Body",
        (1.12, 0.32, 0.34),
        (x, 0.72, z),
        body_material,
        bevel=0.08,
    )
    add_box(
        f"Motorcycle_{index}_Seat",
        (0.54, 0.14, 0.38),
        (x - 0.10, 1.01, z),
        dark_material,
        bevel=0.04,
    )
    add_box(
        f"Motorcycle_{index}_Front",
        (0.10, 0.78, 0.10),
        (x + 0.54, 1.08, z),
        accent_material,
        bevel=0.02,
    )
    add_box(
        f"Motorcycle_{index}_Handlebar",
        (0.62, 0.08, 0.08),
        (x + 0.54, 1.48, z),
        dark_material,
        bevel=0.02,
    )


def orient_for_gltf_export() -> None:
    """Convert the Blender-authored X/Y ground plane to glTF/Three.js axes.

    The construction helpers use the intuitive game coordinates (X, height,
    Z) because that keeps the denah positions easy to read. Blender's up axis
    is Z, while glTF and Three.js use Y. A +90 degree X rotation maps the
    complete campus into the expected orientation on export.
    """
    root = bpy.data.objects.new("CampusRoot", None)
    bpy.context.scene.collection.objects.link(root)

    for obj in list(bpy.context.scene.objects):
        if obj == root:
            continue
        obj.parent = root

    root.rotation_euler.x = math.pi / 2


def build_model() -> None:
    clear_scene()

    terrain = make_material("Terrain", "#6FA56A", roughness=1.0)
    grass = make_material("Grass", "#86B978", roughness=1.0)
    road = make_material("Asphalt", "#3F4B52", roughness=0.92)
    road_line = make_material("Road Marking", "#E8C45A", roughness=0.8)
    paving = make_material("Paving", "#CDD5D7", roughness=0.95)
    concrete = make_material("Concrete", "#E7E9E5", roughness=0.9)
    cream = make_material("Trim Cream", "#F6E0A4", roughness=0.72)
    wall_yellow = make_material("Walls UBBG Yellow", "#E5B63F", roughness=0.82)
    wall_orange = make_material("Walls UBBG Orange", "#D97A32", roughness=0.82)
    roof_orange = make_material("Roof UBBG Terracotta", "#A94D2D", roughness=0.72)
    roof_dark = make_material("Roof Dark Trim", "#7E3828", roughness=0.72)
    glass = make_material("Window Glass Blue", "#2F607A", roughness=0.22, metallic=0.05)
    sign_red = make_material("UBBG Sign Red", "#A91E2B", roughness=0.55)
    parking_line = make_material("Parking Lines", "#F3E7C5", roughness=0.82)
    flag_white = make_material("Flag White", "#F7F2E4", roughness=0.65)
    motorcycle_red = make_material("Motorcycle Red", "#C74432", roughness=0.60)
    motorcycle_blue = make_material("Motorcycle Blue", "#2D6F91", roughness=0.60)
    motorcycle_gold = make_material("Motorcycle Gold", "#D5A536", roughness=0.60)
    trunk = make_material("Tree Trunk", "#78523B", roughness=1.0)
    foliage = make_material("Tree Foliage", "#2F7658", roughness=1.0)
    pole = make_material("Lamp Pole", "#34424A", roughness=0.75, metallic=0.35)
    lamp = make_material("Lamp Glow", "#FBE5A6", roughness=0.35, metallic=0.05)
    label_material = make_material("Building Labels", "#FFFFFF", roughness=0.55)

    add_box("Terrain_Base", (120.0, 0.8, 100.0), (-2.0, -0.4, 4.0), terrain, bevel=3.0)
    add_box("Terrain_GrassTop", (117.0, 0.16, 97.0), (-2.0, 0.06, 4.0), grass, bevel=2.6)
    add_box("Courtyard", (19.0, 0.12, 17.0), (5.0, 0.16, -1.0), paving, bevel=0.35)
    add_box("CourtyardInset", (13.0, 0.05, 11.0), (5.0, 0.25, -1.0), make_material("Courtyard Grass", "#A3C487", roughness=1.0), bevel=0.28)

    add_road_segment("MainDrive", -2.0, 39.0, 96.0, 5.0, road, road_line, horizontal=True)
    add_road_segment("WestConnector", -52.0, 8.0, 50.0, 4.0, road, road_line, horizontal=False)
    add_road_segment("EastConnector", 50.0, 5.0, 58.0, 4.0, road, road_line, horizontal=False)
    add_road_segment("CampusWalk", 5.0, 20.5, 42.0, 3.0, paving, road_line, horizontal=True)
    add_road_segment("CampusCrossWalk", 5.0, -1.0, 42.0, 3.0, paving, road_line, horizontal=False)

    # The public photos show a busy parking apron in front of the academic
    # buildings, so give the north approach a clear arrival/parking zone.
    add_box("FrontParking", (84.0, 0.10, 12.0), (-2.0, 0.12, 27.0), road, bevel=0.18)
    add_box("FrontParkingWalk", (84.0, 0.08, 1.6), (-2.0, 0.22, 20.55), concrete, bevel=0.08)
    for index, x in enumerate(range(-40, 37, 6)):
        add_box(
            f"ParkingBayLine_{index}",
            (0.10, 0.035, 10.5),
            (float(x), 0.205, 27.0),
            parking_line,
            bevel=0.01,
        )

    # Four simplified building masses read from the plan. The attached wings
    # preserve the stepped and L-shaped character visible in the official plan,
    # while using the yellow/orange palette and roof language of UBBG itself.
    add_building_block("A", -29.0, 12.0, 32.0, 15.0, 4, wall_yellow, cream, glass, roof_orange, label_material, "GEDUNG A", sign_red)
    add_building_block("A_Wing", -40.5, 0.3, 11.0, 9.0, 2, wall_yellow, cream, glass, roof_orange, label_material, "A")

    add_building_block("B", -8.0, -17.0, 16.0, 25.0, 4, wall_yellow, cream, glass, roof_orange, label_material, "GEDUNG B", sign_red)
    add_building_block("B_Wing", 5.0, -17.0, 10.0, 9.0, 2, wall_yellow, cream, glass, roof_orange, label_material, "B")

    add_building_block("C", 6.0, 8.0, 21.0, 14.0, 4, wall_orange, cream, glass, roof_orange, label_material, "GEDUNG C", sign_red)
    add_building_block("C_Wing", 21.5, 13.0, 10.0, 8.0, 2, wall_orange, cream, glass, roof_orange, label_material, "C")

    add_building_block("D", 31.0, 1.0, 24.0, 20.0, 4, wall_yellow, cream, glass, roof_orange, label_material, "GEDUNG D", sign_red)
    add_building_block("D_Wing", 22.5, 14.0, 9.0, 7.0, 2, wall_yellow, cream, glass, roof_orange, label_material, "D")

    add_connector("Link_AB", -14.5, 0.0, 6.0, 9.0, wall_orange, cream, roof_dark, glass)
    add_connector("Link_AC", -8.5, 11.0, 8.0, 5.0, wall_yellow, cream, roof_dark, glass)
    add_connector("Link_CD", 18.0, 7.5, 4.0, 6.0, wall_orange, cream, roof_dark, glass)

    # The plan also shows a small detached Panggang block on the lower-left.
    add_building_block("Panggang", -49.0, -27.0, 7.0, 12.0, 1, wall_yellow, cream, glass, roof_orange, label_material, "PANGGANG")

    # A small entrance marker makes the main approach legible in the game.
    add_box("EntrancePillarLeft", (1.2, 5.0, 1.2), (-11.0, 2.5, 44.0), cream, bevel=0.12)
    add_box("EntrancePillarRight", (1.2, 5.0, 1.2), (7.0, 2.5, 44.0), cream, bevel=0.12)
    add_box("EntranceBeam", (19.0, 0.9, 1.2), (-2.0, 5.0, 44.0), roof_orange, bevel=0.12)
    add_box("EntranceSignPanel", (15.8, 2.0, 0.18), (-2.0, 4.55, 43.25), cream, bevel=0.08)
    add_text_label("EntranceLabel", "UBBG", (-2.0, 4.88, 43.10), 1.25, sign_red, rotation=(math.pi / 2.0, 0.0, 0.0))
    add_text_label(
        "EntranceSubLabel",
        "UNIVERSITAS BINA BANGSA GETSEMPENA",
        (-2.0, 4.28, 43.10),
        0.28,
        sign_red,
        rotation=(math.pi / 2.0, 0.0, 0.0),
    )

    for index, x in enumerate((-7.0, -3.5, 0.0, 3.5)):
        add_flag_pole(index, x, 21.6, pole, sign_red, flag_white)

    motorcycle_bodies = (motorcycle_red, motorcycle_blue, motorcycle_gold)
    motorcycle_positions = [
        (-34.0, 24.2), (-28.0, 24.2), (-22.0, 24.2), (-16.0, 24.2),
        (-10.0, 24.2), (-4.0, 24.2), (2.0, 24.2), (8.0, 24.2),
        (14.0, 24.2), (20.0, 24.2), (26.0, 29.8), (32.0, 29.8),
    ]
    for index, (x, z) in enumerate(motorcycle_positions):
        add_motorcycle(index, x, z, motorcycle_bodies[index % len(motorcycle_bodies)], pole, cream)

    tree_positions = [
        (-53.0, 30.0, 1.0),
        (-47.0, 24.0, 0.8),
        (-21.0, 34.0, 1.1),
        (8.0, 34.0, 0.95),
        (33.0, 34.0, 0.8),
        (53.0, 28.0, 1.1),
        (-56.0, -28.0, 1.0),
        (-28.0, -35.0, 0.85),
        (14.0, -37.0, 1.05),
        (51.0, -23.0, 0.95),
        (54.0, 16.0, 0.85),
        (-51.0, 3.0, 0.85),
    ]
    for index, (x, z, scale) in enumerate(tree_positions):
        add_tree(index, x, z, scale, trunk, foliage)

    lamp_positions = [
        (-42.0, 36.0),
        (-22.0, 36.0),
        (-2.0, 36.0),
        (18.0, 36.0),
        (38.0, 36.0),
        (46.0, 21.0),
        (46.0, -15.0),
        (-49.0, -12.0),
    ]
    for index, (x, z) in enumerate(lamp_positions):
        add_street_light(index, x, z, pole, lamp)

    # Metadata is preserved in the glTF scene for future editing tools.
    scene = bpy.context.scene
    scene["source_plan"] = "Denah Kampus UBBG.pdf"
    scene["model_note"] = "Low-poly visual reconstruction with four-floor UBBG building masses, yellow-orange facade, signs, roofs, parking, and connected wings"
    scene["visual_reference"] = "Public UBBG campus facade and aerial photos"
    scene["buildings"] = "A, B, C, D"
    scene["main_building_floors"] = 4
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.length_unit = "METERS"
    scene.world.color = (0.06, 0.12, 0.16)

    orient_for_gltf_export()

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT),
        export_format="GLB",
        export_apply=True,
        use_selection=False,
    )
    print(f"Exported campus model to {OUTPUT}")


if __name__ == "__main__":
    build_model()
