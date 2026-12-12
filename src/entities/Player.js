import * as THREE from 'three';
import { createStudentCharacter, poseStudentCharacter } from './CharacterFactory.js';

function isTextEntryTarget(target) {
  const tagName = target?.tagName?.toLowerCase();
  return tagName === 'input' || tagName === 'textarea' || target?.isContentEditable;
}

function isMobileUiTarget(target) {
  return Boolean(target?.closest?.('#mobile-controls, #conversation-panel, #mobile-landscape-overlay'));
}

export class Player {
  constructor(scene, camera, physics) {
    this.scene = scene;
    this.camera = camera;
    this.physics = physics;

    this.mesh = null;
    this.mixer = null;
    this.actions = {};
    this.activeAction = null;

    this.keys = {};
    this.jumpQueued = false;
    this.verticalVelocity = 0;
    this.isGrounded = true;
    this.groundLevel = 0;
    this.cameraAngleX = 0;
    this.cameraAngleY = 0.62;
    this.isDragging = false;
    this.elapsed = 0;
    this.procedural = false;
    this.controlsLocked = false;
    this.conversationFocus = null;
    this.mobileMove = new THREE.Vector2();
    this.mobileRun = false;
    this.touchLookPointerId = null;
    this.lastTouchLookX = 0;
    this.lastTouchLookY = 0;

    this.setupControls();
  }

  async init(assetLoader) {
    const gltf = await assetLoader.loadGLTF('/models/player.glb');
    const isPlaceholder = !gltf;

    if (gltf) {
      this.mesh = gltf.scene;
      this.mesh.traverse((c) => {
        if (c.isMesh) c.castShadow = true;
      });

      if (gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(this.mesh);
        gltf.animations.forEach((clip) => {
          this.actions[clip.name.toLowerCase()] = this.mixer.clipAction(clip);
        });
      }
    } else {
      // Karakter mahasiswa low-poly sebagai fallback yang tetap sesuai skala NPC.
      this.mesh = createStudentCharacter(0, { player: true });
      this.procedural = true;
    }

    // Mulai di jalan sisi utara agar karakter tidak muncul di dalam Gedung C.
    this.mesh.position.x = 8;
    this.mesh.position.z = 31;
    if (!isPlaceholder) {
      this.mesh.position.y = 0;
      this.mesh.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(this.mesh);
      this.mesh.position.y -= bounds.min.y;
    }
    this.groundLevel = this.mesh.position.y;
    this.scene.add(this.mesh);
  }

  setupControls() {
    window.addEventListener('keydown', (e) => {
      if (this.controlsLocked || isTextEntryTarget(e.target)) return;
      this.keys[e.code] = true;
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.repeat && !isTextEntryTarget(e.target)) {
        e.preventDefault();
        this.jumpQueued = true;
      }
    });
    window.addEventListener('keyup', (e) => {
      if (isTextEntryTarget(e.target)) return;
      this.keys[e.code] = false;
    });

    window.addEventListener('mousedown', () => {
      if (!this.controlsLocked) this.isDragging = true;
    });
    window.addEventListener('mouseup', () => (this.isDragging = false));
    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging || this.controlsLocked) return;
      this.cameraAngleX -= e.movementX * 0.005;
      this.cameraAngleY = Math.max(
        0.1,
        Math.min(1.2, this.cameraAngleY + e.movementY * 0.005)
      );
    });

    // Pada Android, swipe di area game digunakan untuk memutar kamera.
    // Joystick, tombol aksi, dan panel chat tidak ikut mengubah kamera.
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || this.controlsLocked || isMobileUiTarget(e.target)) return;

      this.touchLookPointerId = e.pointerId;
      this.lastTouchLookX = e.clientX;
      this.lastTouchLookY = e.clientY;
      e.target.setPointerCapture?.(e.pointerId);
    });

    window.addEventListener('pointermove', (e) => {
      if (
        e.pointerType !== 'touch' ||
        this.controlsLocked ||
        this.touchLookPointerId !== e.pointerId
      ) {
        return;
      }

      const deltaX = e.clientX - this.lastTouchLookX;
      const deltaY = e.clientY - this.lastTouchLookY;
      this.lastTouchLookX = e.clientX;
      this.lastTouchLookY = e.clientY;
      this.cameraAngleX -= deltaX * 0.006;
      this.cameraAngleY = Math.max(
        0.1,
        Math.min(1.2, this.cameraAngleY + deltaY * 0.006)
      );
    });

    const stopTouchLook = (e) => {
      if (e.pointerType === 'touch' && this.touchLookPointerId === e.pointerId) {
        this.touchLookPointerId = null;
      }
    };
    window.addEventListener('pointerup', stopTouchLook);
    window.addEventListener('pointercancel', stopTouchLook);
  }

  setControlsLocked(locked) {
    this.controlsLocked = locked;

    if (locked) {
      this.keys = {};
      this.jumpQueued = false;
      this.verticalVelocity = 0;
      this.isGrounded = true;
      this.isDragging = false;
      this.touchLookPointerId = null;
      this.clearMobileInput();
    }
  }

  queueJump() {
    if (!this.controlsLocked) this.jumpQueued = true;
  }

  setMobileMove(x, y) {
    if (this.controlsLocked) {
      this.mobileMove.set(0, 0);
      return;
    }

    this.mobileMove.set(
      THREE.MathUtils.clamp(x, -1, 1),
      THREE.MathUtils.clamp(y, -1, 1)
    );
  }

  setMobileRun(active) {
    this.mobileRun = Boolean(active) && !this.controlsLocked;
  }

  clearMobileInput() {
    this.mobileMove.set(0, 0);
    this.mobileRun = false;
  }

  setConversationFocus(mesh) {
    this.conversationFocus = mesh;
  }

  clearConversationFocus() {
    this.conversationFocus = null;
  }

  update(delta) {
    if (!this.mesh) return;

    this.elapsed += delta;

    if (this.controlsLocked) {
      this.keys = {};
      this.jumpQueued = false;
      this.verticalVelocity = 0;
      this.mesh.position.y = this.groundLevel;

      if (this.procedural) {
        poseStudentCharacter(this.mesh, this.elapsed, false);
      }

      if (this.mixer) this.mixer.update(delta);
      this.updateCamera(delta);
      return;
    }

    if (this.jumpQueued && this.isGrounded) {
      this.verticalVelocity = 8;
      this.isGrounded = false;
    }
    this.jumpQueued = false;
    this.verticalVelocity -= 20 * delta;
    this.mesh.position.y += this.verticalVelocity * delta;

    if (this.mesh.position.y <= this.groundLevel) {
      this.mesh.position.y = this.groundLevel;
      this.verticalVelocity = 0;
      this.isGrounded = true;
    }

    const speed =
      this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.mobileRun ? 9 : 4.5;
    const moveDir = new THREE.Vector3();

    moveDir.x += this.mobileMove.x;
    moveDir.z += this.mobileMove.y;
    if (this.keys['KeyW']) moveDir.z -= 1;
    if (this.keys['KeyS']) moveDir.z += 1;
    if (this.keys['KeyA']) moveDir.x -= 1;
    if (this.keys['KeyD']) moveDir.x += 1;

    if (moveDir.length() > 0) {
      moveDir.normalize();
      moveDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.cameraAngleX);

      const nextPos = this.mesh.position.clone().addScaledVector(moveDir, speed * delta);

      // Cek tabrakan sebelum memindahkan karakter
      if (!this.physics.checkCollision(nextPos)) {
        this.mesh.position.copy(nextPos);
      }

      // Putar badan karakter menghadap arah jalan
      const targetRotation = Math.atan2(moveDir.x, moveDir.z);
      this.mesh.rotation.y = targetRotation;
    }

    if (this.procedural) {
      poseStudentCharacter(this.mesh, this.elapsed, moveDir.length() > 0);
    }

    if (this.mixer) this.mixer.update(delta);

    this.updateCamera(delta);
  }

  updateCamera(delta) {
    if (this.conversationFocus) {
      const focusPosition = new THREE.Vector3();
      this.conversationFocus.getWorldPosition(focusPosition);

      const cameraTarget = focusPosition.clone();
      cameraTarget.y += 1.25;

      const focusDistance = 4.2;
      const desiredCameraPosition = focusPosition.clone().add(
        new THREE.Vector3(
          Math.sin(this.cameraAngleX) * focusDistance,
          1.65,
          Math.cos(this.cameraAngleX) * focusDistance
        )
      );
      const safeCameraPosition = this.physics.getCameraPosition(
        cameraTarget,
        desiredCameraPosition,
        0.35
      );

      this.camera.position.lerp(safeCameraPosition, Math.min(1, delta * 7));
      this.camera.lookAt(cameraTarget);
      return;
    }

    // Update posisi Third-Person Camera
    const camDist = 14;
    const camX = this.mesh.position.x + Math.sin(this.cameraAngleX) * camDist * Math.cos(this.cameraAngleY);
    const camY = this.mesh.position.y + 1.5 + Math.sin(this.cameraAngleY) * camDist;
    const camZ = this.mesh.position.z + Math.cos(this.cameraAngleX) * camDist * Math.cos(this.cameraAngleY);

    const cameraTarget = new THREE.Vector3(
      this.mesh.position.x,
      this.mesh.position.y + 1.2,
      this.mesh.position.z
    );
    const desiredCameraPosition = new THREE.Vector3(camX, camY, camZ);
    const safeCameraPosition = this.physics.getCameraPosition(
      cameraTarget,
      desiredCameraPosition
    );

    this.camera.position.copy(safeCameraPosition);
    this.camera.lookAt(cameraTarget);
  }
}
