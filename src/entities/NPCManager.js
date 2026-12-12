import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CAMPUS_WAYPOINTS } from '../world/Waypoints.js';
import { createStudentCharacter, poseStudentCharacter } from './CharacterFactory.js';

const NPC_RADIUS = 0.46;
const NPC_SEPARATION = 0.92;
const CAMPUS_LIMITS = Object.freeze({
  minX: -55,
  maxX: 52,
  minZ: -37,
  maxZ: 37
});

const STEERING_ANGLES = [
  0,
  -0.32,
  0.32,
  -0.68,
  0.68,
  -1.08,
  1.08,
  Math.PI
];

const NPC_PROFILES = [
  {
    name: 'Alya',
    role: 'Mahasiswa FKIP',
    study: 'Pendidikan Bahasa Indonesia',
    greeting: 'Halo! Aku Alya dari FKIP. Mau tanya sesuatu tentang kampus?'
  },
  {
    name: 'Budi',
    role: 'Mahasiswa FSTIK',
    study: 'Teknik Informatika',
    greeting: 'Hai, aku Budi. Kalau soal teknologi dan fasilitas kampus, boleh tanya aku.'
  },
  {
    name: 'Citra',
    role: 'Mahasiswa FKIP',
    study: 'Pendidikan Guru Sekolah Dasar',
    greeting: 'Halo, aku Citra. Senang bertemu denganmu di kampus UBBG.'
  },
  {
    name: 'Dimas',
    role: 'Mahasiswa FSTIK',
    study: 'Sistem Informasi',
    greeting: 'Hai! Aku Dimas. Silakan tanya arah gedung atau kehidupan mahasiswa.'
  },
  {
    name: 'Fira',
    role: 'Mahasiswa FKIP',
    study: 'Pendidikan Matematika',
    greeting: 'Halo! Aku Fira. Ada yang bisa kubantu cari di area kampus?'
  },
  {
    name: 'Gilang',
    role: 'Mahasiswa FSTIK',
    study: 'Manajemen Informatika',
    greeting: 'Halo, aku Gilang. Tanyakan saja, siapa tahu aku tahu jawabannya.'
  },
  {
    name: 'Hana',
    role: 'Mahasiswa FKIP',
    study: 'Pendidikan Bahasa Inggris',
    greeting: 'Hai! Aku Hana. Mari ngobrol tentang suasana belajar di kampus.'
  },
  {
    name: 'Ilham',
    role: 'Mahasiswa FSTIK',
    study: 'Teknologi Informasi',
    greeting: 'Halo! Aku Ilham. Kamu bisa bertanya tentang denah atau gedung kampus.'
  }
];

function randomDirection() {
  const angle = Math.random() * Math.PI * 2;
  return new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
}

export class NPCManager {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.npcs = [];
  }

  async init(assetLoader, count = 6) {
    const gltf = await assetLoader.loadGLTF('/models/npc.glb');

    for (let i = 0; i < count; i++) {
      let npcMesh;
      let mixer = null;
      const procedural = !gltf;

      if (gltf) {
        npcMesh = SkeletonUtils.clone(gltf.scene);
        npcMesh.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        if (gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(npcMesh);
          mixer.clipAction(gltf.animations[0]).play();
        }
      } else {
        // Karakter mahasiswa procedural supaya NPC tetap terlihat jelas tanpa npc.glb.
        npcMesh = createStudentCharacter(i);
      }

      const startWaypointIndex = i % CAMPUS_WAYPOINTS.length;
      const preferredSpawn = CAMPUS_WAYPOINTS[startWaypointIndex].clone();
      const startPos = this.findSafeSpawn(preferredSpawn);

      if (gltf) {
        npcMesh.position.y = 0;
        npcMesh.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(npcMesh);
        startPos.y -= bounds.min.y;
        npcMesh.userData.speechHeight = Math.max(2.35, bounds.max.y - bounds.min.y + 0.35);
      } else {
        npcMesh.userData.speechHeight = 2.35;
      }

      npcMesh.position.copy(startPos);
      const profile = { ...NPC_PROFILES[i % NPC_PROFILES.length] };
      npcMesh.userData.npcProfile = profile;
      this.scene.add(npcMesh);

      this.npcs.push({
        mesh: npcMesh,
        profile,
        mixer,
        procedural,
        elapsed: i * 0.83,
        direction: randomDirection(),
        wanderTimer: 0.6 + Math.random() * 2.4,
        stuckTime: 0,
        speed: 1.7 + Math.random() * 0.9,
        conversationLocked: false,
        speechHeight: npcMesh.userData.speechHeight
      });
    }
  }

  getNearestNpc(position, maxDistance = 3.8) {
    let nearestNpc = null;
    let nearestDistance = maxDistance;

    for (const npc of this.npcs) {
      const dx = position.x - npc.mesh.position.x;
      const dz = position.z - npc.mesh.position.z;
      const distance = Math.sqrt(dx * dx + dz * dz);

      if (distance <= nearestDistance) {
        nearestNpc = npc;
        nearestDistance = distance;
      }
    }

    return nearestNpc ? { npc: nearestNpc, distance: nearestDistance } : null;
  }

  setConversationNpc(npc, playerMesh = null) {
    for (const candidate of this.npcs) {
      const isActive = candidate === npc;
      candidate.conversationLocked = isActive;

      if (candidate.mixer) {
        candidate.mixer.timeScale = isActive ? 0 : 1;
      }
    }

    if (npc && playerMesh) {
      const directionToPlayer = new THREE.Vector3(
        playerMesh.position.x - npc.mesh.position.x,
        0,
        playerMesh.position.z - npc.mesh.position.z
      );

      if (directionToPlayer.lengthSq() > 0.001) {
        npc.mesh.rotation.y = Math.atan2(directionToPlayer.x, directionToPlayer.z);
      }
    }
  }

  clearConversationNpc() {
    for (const npc of this.npcs) {
      npc.conversationLocked = false;
      if (npc.mixer) npc.mixer.timeScale = 1;
    }
  }

  findSafeSpawn(preferredSpawn) {
    const candidates = [preferredSpawn];
    for (const waypoint of CAMPUS_WAYPOINTS) {
      candidates.push(waypoint);
    }

    for (const candidate of candidates) {
      if (this.isWalkable(candidate, null)) {
        return candidate.clone();
      }
    }

    return new THREE.Vector3(0, 0, 30);
  }

  isInsideCampus(position, radius = NPC_RADIUS) {
    return (
      position.x >= CAMPUS_LIMITS.minX + radius &&
      position.x <= CAMPUS_LIMITS.maxX - radius &&
      position.z >= CAMPUS_LIMITS.minZ + radius &&
      position.z <= CAMPUS_LIMITS.maxZ - radius
    );
  }

  isNearAnotherNpc(position, currentNpc) {
    const minDistanceSquared = NPC_SEPARATION * NPC_SEPARATION;

    return this.npcs.some((otherNpc) => {
      if (otherNpc === currentNpc) return false;

      const dx = position.x - otherNpc.mesh.position.x;
      const dz = position.z - otherNpc.mesh.position.z;
      return dx * dx + dz * dz < minDistanceSquared;
    });
  }

  isWalkable(position, currentNpc) {
    if (!this.isInsideCampus(position)) return false;
    if (this.physics.checkCollision(position, NPC_RADIUS)) return false;
    if (this.isNearAnotherNpc(position, currentNpc)) return false;
    return true;
  }

  getCandidateDirections(direction) {
    const upAxis = new THREE.Vector3(0, 1, 0);
    const candidates = STEERING_ANGLES.map((angle) =>
      direction.clone().applyAxisAngle(upAxis, angle).normalize()
    );

    // Tambahkan sedikit variasi supaya NPC tidak selalu memilih sisi yang sama
    // ketika dua orang bertemu atau ketika menyusuri tepi tembok.
    if (Math.random() > 0.5) {
      candidates.splice(1, 0, candidates.splice(2, 1)[0]);
    }
    return candidates;
  }

  findEscapeDirection(npc) {
    const randomStart = Math.floor(Math.random() * 16);
    const upAxis = new THREE.Vector3(0, 1, 0);

    for (let index = 0; index < 16; index++) {
      const angle = ((randomStart + index) / 16) * Math.PI * 2;
      const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const probe = npc.mesh.position
        .clone()
        .addScaledVector(direction, NPC_RADIUS + 0.28);

      if (this.isWalkable(probe, npc)) {
        return direction.applyAxisAngle(upAxis, 0).normalize();
      }
    }

    return null;
  }

  update(delta) {
    for (const npc of this.npcs) {
      if (npc.mixer) npc.mixer.update(delta);
      npc.elapsed += delta;

      if (npc.conversationLocked) {
        if (npc.procedural) {
          poseStudentCharacter(npc.mesh, npc.elapsed, false);
        }
        continue;
      }

      npc.wanderTimer -= delta;

      if (npc.wanderTimer <= 0) {
        const drift = (Math.random() - 0.5) * 1.35;
        npc.direction
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), drift)
          .normalize();
        npc.wanderTimer = 1.5 + Math.random() * 3.5;
      }

      const stepDistance = npc.speed * delta;
      let moved = false;
      const candidateDirections = this.getCandidateDirections(npc.direction);

      for (const candidateDirection of candidateDirections) {
        const nextPosition = npc.mesh.position
          .clone()
          .addScaledVector(candidateDirection, stepDistance);

        if (!this.isWalkable(nextPosition, npc)) continue;

        npc.mesh.position.copy(nextPosition);
        npc.direction.lerp(candidateDirection, 0.42).normalize();
        npc.mesh.rotation.y = Math.atan2(candidateDirection.x, candidateDirection.z);
        npc.stuckTime = 0;
        moved = true;
        break;
      }

      if (!moved) {
        npc.stuckTime += delta;
        // Tidak menembus tembok: hentikan gerak dan cari arah keluar pada frame
        // berikutnya. Ini juga mencegah NPC bergetar menabrak satu titik.
        npc.wanderTimer = 0;
        if (npc.stuckTime > 0.35) {
          const escapeDirection = this.findEscapeDirection(npc);
          if (escapeDirection) npc.direction.copy(escapeDirection);
        }
      }

      if (npc.procedural) {
        poseStudentCharacter(npc.mesh, npc.elapsed, moved);
      }
    }
  }
}
