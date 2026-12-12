import * as THREE from 'three';

const SHIRT_COLORS = [0x1f6f8b, 0x9b2c2c, 0x2f855a, 0x6b46c1, 0xc05621, 0x285e61];
const PANTS_COLORS = [0x253449, 0x374151, 0x1f2937, 0x334155];
const HAIR_COLORS = [0x251b16, 0x3b2419, 0x1f2937, 0x4a2c20];
const SKIN_COLORS = [0xf1c7a5, 0xd99a72, 0xb97852, 0xf4d0b0];

function makeMaterial(color, roughness = 0.78) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02
  });
}

function addPart(group, geometry, material, position, name) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function createStudentCharacter(variant = 0, { player = false } = {}) {
  const index = Math.abs(variant);
  const shirt = makeMaterial(player ? 0x1664a0 : SHIRT_COLORS[index % SHIRT_COLORS.length]);
  const pants = makeMaterial(PANTS_COLORS[index % PANTS_COLORS.length]);
  const hair = makeMaterial(HAIR_COLORS[index % HAIR_COLORS.length]);
  const skin = makeMaterial(SKIN_COLORS[index % SKIN_COLORS.length]);
  const shoe = makeMaterial(0x171b24, 0.62);
  const backpack = makeMaterial(player ? 0x0d426f : 0x6b3f2a);
  const badge = makeMaterial(0xf5d76e, 0.58);

  const character = new THREE.Group();
  character.name = player ? 'PlayerStudent' : `StudentNPC_${index}`;

  const torso = addPart(
    character,
    new THREE.CapsuleGeometry(0.28, 0.55, 4, 8),
    shirt,
    new THREE.Vector3(0, 1.05, 0),
    'Torso'
  );
  torso.scale.set(0.92, 1.0, 0.62);

  const neck = addPart(
    character,
    new THREE.CylinderGeometry(0.09, 0.10, 0.12, 8),
    skin,
    new THREE.Vector3(0, 1.48, 0),
    'Neck'
  );

  const head = addPart(
    character,
    new THREE.SphereGeometry(0.235, 12, 8),
    skin,
    new THREE.Vector3(0, 1.72, 0),
    'Head'
  );
  head.scale.set(0.94, 1.05, 0.90);

  const hairCap = addPart(
    character,
    new THREE.SphereGeometry(0.245, 12, 8),
    hair,
    new THREE.Vector3(0, 1.82, -0.015),
    'Hair'
  );
  hairCap.scale.set(0.98, 0.48, 0.94);

  const leftLeg = addPart(
    character,
    new THREE.CapsuleGeometry(0.105, 0.48, 4, 6),
    pants,
    new THREE.Vector3(-0.13, 0.43, 0),
    'LeftLeg'
  );
  const rightLeg = addPart(
    character,
    new THREE.CapsuleGeometry(0.105, 0.48, 4, 6),
    pants,
    new THREE.Vector3(0.13, 0.43, 0),
    'RightLeg'
  );

  addPart(
    character,
    new THREE.BoxGeometry(0.23, 0.11, 0.45),
    shoe,
    new THREE.Vector3(-0.13, 0.09, 0.08),
    'LeftShoe'
  );
  addPart(
    character,
    new THREE.BoxGeometry(0.23, 0.11, 0.45),
    shoe,
    new THREE.Vector3(0.13, 0.09, 0.08),
    'RightShoe'
  );

  const leftArm = addPart(
    character,
    new THREE.CapsuleGeometry(0.085, 0.50, 4, 6),
    shirt,
    new THREE.Vector3(-0.34, 1.08, 0),
    'LeftArm'
  );
  const rightArm = addPart(
    character,
    new THREE.CapsuleGeometry(0.085, 0.50, 4, 6),
    shirt,
    new THREE.Vector3(0.34, 1.08, 0),
    'RightArm'
  );

  addPart(
    character,
    new THREE.SphereGeometry(0.095, 8, 6),
    skin,
    new THREE.Vector3(-0.34, 0.77, 0),
    'LeftHand'
  );
  addPart(
    character,
    new THREE.SphereGeometry(0.095, 8, 6),
    skin,
    new THREE.Vector3(0.34, 0.77, 0),
    'RightHand'
  );

  addPart(
    character,
    new THREE.BoxGeometry(0.42, 0.58, 0.18),
    backpack,
    new THREE.Vector3(0, 1.10, -0.25),
    'Backpack'
  );
  addPart(
    character,
    new THREE.BoxGeometry(0.10, 0.16, 0.025),
    badge,
    new THREE.Vector3(0.13, 1.20, 0.285),
    'CampusBadge'
  );

  character.userData.characterParts = { leftArm, rightArm, leftLeg, rightLeg, torso };
  character.userData.animationPhase = index * 0.83;
  character.userData.isProceduralCharacter = true;
  return character;
}

export function poseStudentCharacter(character, elapsed, moving) {
  const parts = character?.userData?.characterParts;
  if (!parts) return;

  const phase = character.userData.animationPhase || 0;
  const swing = moving ? Math.sin(elapsed * 8.5 + phase) * 0.48 : 0;
  parts.leftArm.rotation.z = -0.10 - swing * 0.34;
  parts.rightArm.rotation.z = 0.10 + swing * 0.34;
  parts.leftLeg.rotation.x = swing;
  parts.rightLeg.rotation.x = -swing;
  parts.torso.rotation.z = moving ? Math.sin(elapsed * 8.5 + phase) * 0.025 : 0;
}
