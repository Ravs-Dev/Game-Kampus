import * as THREE from 'three';

export class CampusMap {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
  }

  async init(assetLoader) {
    const gltf = await assetLoader.loadGLTF('/models/kampus.glb');

    if (gltf) {
      const mapModel = gltf.scene;
      const hiddenLegacyRoot = this.hideDuplicateVerticalTerrain(mapModel);
      this.fixInfrastructureLayering(mapModel);

      mapModel.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;

          if (this.isGroundSurface(child.name)) {
            // Shadow map pada bidang datar besar menimbulkan pola moire/z-fighting.
            child.castShadow = false;
            child.receiveShadow = false;
          }

          const isLegacyMesh = this.isDescendantOf(child, hiddenLegacyRoot);
          // Pakai dinding model Rev_* sebagai collider, bukan mesh lama yang menumpuk di tengah.
          if (!isLegacyMesh && /(wall|building)/i.test(child.name)) {
            this.physics.addColliderFromMesh(child);
          }
        }
      });
      this.scene.add(mapModel);
    } else {
      this.buildPlaceholderCampus();
    }
  }

  hideDuplicateVerticalTerrain(mapModel) {
    const legacyCampusRoot = mapModel.getObjectByName('CampusRoot');
    if (legacyCampusRoot) {
      // Model lama berisi dinding/gedung placeholder yang seluruhnya menumpuk di tengah.
      legacyCampusRoot.visible = false;
    }

    const duplicateTerrainNames = new Set([
      'Terrain_Base',
      'Terrain_GrassTop',
      'CampusCrossWalk',
      'EastConnector'
    ]);

    mapModel.traverse((child) => {
      const isBrokenCrosswalkLine = child.name.startsWith('RoadLine_CampusCrossWalk_');
      if (duplicateTerrainNames.has(child.name) || isBrokenCrosswalkLine) {
        child.visible = false;
      }
    });

    return legacyCampusRoot;
  }

  isDescendantOf(node, ancestor) {
    if (!ancestor) return false;

    let current = node.parent;
    while (current) {
      if (current === ancestor) return true;
      current = current.parent;
    }

    return false;
  }

  isGroundSurface(name) {
    const groundNames = new Set([
      'FrontParking',
      'FrontParkingWalk',
      'MainDrive',
      'WestConnector',
      'EastConnector',
      'CampusWalk',
      'CampusCrossWalk',
      'Courtyard',
      'Rev_Infra_grass',
      'Rev_Infra_base',
      'Rev_Infra_concrete',
      'Rev_Infra_water',
      'Rev_Infra_asphalt'
    ]);

    return groundNames.has(name) || name.startsWith('PathPad_');
  }

  fixInfrastructureLayering(mapModel) {
    const layerOffsets = new Map([
      ['Rev_Infra_base', -0.03],
      ['Rev_Infra_concrete', -0.04],
      ['Rev_Infra_asphalt', 0.04],
      ['Rev_Infra_fence', 0.03]
    ]);

    mapModel.traverse((child) => {
      const offset = layerOffsets.get(child.name);
      if (offset === undefined) return;

      // Beri jarak kecil antar permukaan agar GPU tidak menggambar dua
      // lapisan pada kedalaman yang hampir sama.
      child.position.y += offset;
    });
  }

  buildPlaceholderCampus() {
    // Lantai / Halaman Kampus
    const groundGeo = new THREE.PlaneGeometry(120, 120);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Contoh Gedung 1 (Rektorat)
    const gedung1 = new THREE.Mesh(
      new THREE.BoxGeometry(14, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
    );
    gedung1.position.set(0, 4, -25);
    gedung1.castShadow = true;
    gedung1.receiveShadow = true;
    this.scene.add(gedung1);
    this.physics.addColliderFromMesh(gedung1);

    // Contoh Gedung 2 (Fakultas)
    const gedung2 = new THREE.Mesh(
      new THREE.BoxGeometry(8, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1 })
    );
    gedung2.position.set(28, 3, 0);
    gedung2.castShadow = true;
    gedung2.receiveShadow = true;
    this.scene.add(gedung2);
    this.physics.addColliderFromMesh(gedung2);
  }
}
