import * as THREE from 'three';

export class PhysicsCollision {
  constructor() {
    this.colliders = []; // Menyimpan BoundingBox tembok/gedung
  }

  addColliderFromMesh(mesh) {
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    this.colliders.push(box);
  }

  checkCollision(position, radius = 0.5) {
    const playerSphere = new THREE.Sphere(
      new THREE.Vector3(position.x, position.y + 1, position.z),
      radius
    );

    for (const box of this.colliders) {
      if (box.intersectsSphere(playerSphere)) {
        return true; // Terjadi tabrakan
      }
    }
    return false;
  }

  getCameraPosition(target, desiredPosition, radius = 0.6) {
    const direction = desiredPosition.clone().sub(target);
    const distance = direction.length();

    if (distance === 0) return desiredPosition.clone();

    direction.normalize();
    const ray = new THREE.Ray(target, direction);
    let safeDistance = distance;

    for (const collider of this.colliders) {
      const hitPoint = ray.intersectBox(collider, new THREE.Vector3());

      if (hitPoint) {
        safeDistance = Math.min(
          safeDistance,
          Math.max(0.05, target.distanceTo(hitPoint) - radius - 0.15)
        );
      }
    }

    return target.clone().addScaledVector(direction, safeDistance);
  }
}