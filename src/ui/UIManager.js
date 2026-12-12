import * as THREE from 'three';
import { BUILDING_ZONES } from '../world/Waypoints.js';

export class UIManager {
  constructor() {
    this.loadingScreen = document.getElementById('loading-screen');
    this.progressFill = document.getElementById('progress-fill');
    this.loadingText = document.getElementById('loading-text');

    this.popup = document.getElementById('building-popup');
    this.popupTitle = document.getElementById('building-title');
    this.popupDesc = document.getElementById('building-desc');

    this.npcPrompt = document.getElementById('npc-prompt');
    this.npcPromptText = document.getElementById('npc-prompt-text');
    this.npcSpeechBubble = document.getElementById('npc-speech-bubble');
    this.npcSpeechText = document.getElementById('npc-speech-text');
    this.conversationPanel = document.getElementById('conversation-panel');
    this.conversationName = document.getElementById('conversation-name');
    this.conversationRole = document.getElementById('conversation-role');
    this.conversationMessages = document.getElementById('conversation-messages');
    this.conversationForm = document.getElementById('conversation-form');
    this.conversationInput = document.getElementById('conversation-input');
    this.conversationClose = document.getElementById('conversation-close');

    this.mobileControls = document.getElementById('mobile-controls');
    this.mobileJoystick = document.getElementById('mobile-joystick');
    this.mobileJoystickKnob = document.getElementById('mobile-joystick-knob');
    this.mobileRunButton = document.getElementById('mobile-run-button');
    this.mobileJumpButton = document.getElementById('mobile-jump-button');
    this.mobileTalkButton = document.getElementById('mobile-talk-button');
    this.mobileFullscreenButton = document.getElementById('mobile-fullscreen-button');

    this.conversationOpen = false;
    this.conversationNpc = null;
    this.speechNpc = null;
    this.speechTimeout = null;
    this.speechWorldPosition = new THREE.Vector3();
    this.joystickPointerId = null;
    this.mobileHandlers = {
      onMove: null,
      onRun: null,
      onJump: null
    };
    this.interactionHandlers = {
      onInteract: null,
      onClose: null,
      onQuestion: null
    };

    this.setupMobileControls();

    this.conversationForm?.addEventListener('submit', (event) => {
      event.preventDefault();

      const question = this.conversationInput.value.trim();
      if (!question || !this.conversationOpen) return;

      this.addConversationMessage('user', question);
      this.conversationInput.value = '';
      this.interactionHandlers.onQuestion?.(question, this.conversationNpc);
    });

    this.conversationClose?.addEventListener('click', () => this.closeConversation());

    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyE' && !event.repeat && !this.conversationOpen) {
        event.preventDefault();
        this.interactionHandlers.onInteract?.();
      }

      if (event.code === 'Escape' && !event.repeat && this.conversationOpen) {
        event.preventDefault();
        this.closeConversation();
      }
    });
  }

  setConversationHandlers(handlers = {}) {
    this.interactionHandlers = {
      ...this.interactionHandlers,
      ...handlers
    };
  }

  setMobileControlHandlers(handlers = {}) {
    this.mobileHandlers = {
      ...this.mobileHandlers,
      ...handlers
    };
  }

  isTouchDevice() {
    const userAgent = navigator.userAgent.toLowerCase();
    return /android|iphone|ipad|ipod/.test(userAgent);
  }

  updateFullscreenButton() {
    if (!this.mobileFullscreenButton) return;

    const supported = typeof document.documentElement.requestFullscreen === 'function';
    const isFullscreen = Boolean(document.fullscreenElement);

    this.mobileFullscreenButton.disabled = !supported;
    this.mobileFullscreenButton.textContent = isFullscreen ? 'Keluar layar' : 'Layar penuh';
    this.mobileFullscreenButton.setAttribute('aria-pressed', String(isFullscreen));
    this.mobileFullscreenButton.title = supported
      ? (isFullscreen ? 'Keluar dari layar penuh' : 'Sembunyikan address bar dengan layar penuh')
      : 'Browser ini belum mendukung layar penuh';
  }

  async toggleMobileFullscreen() {
    if (!this.isTouchDevice()) return;

    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen?.();
        screen.orientation?.unlock?.();
      } catch {
        // Browser dapat menolak keluar fullscreen pada kondisi tertentu.
      }
      return;
    }

    const root = document.documentElement;
    if (typeof root.requestFullscreen !== 'function') return;

    try {
      await root.requestFullscreen();
      await screen.orientation?.lock?.('landscape');
    } catch {
      // Fullscreen hanya boleh dimulai dari tindakan pengguna dan bisa ditolak browser.
    }
  }

  setupMobileControls() {
    if (!this.mobileControls) return;

    const touchDevice = this.isTouchDevice();
    document.body.classList.toggle('touch-device', touchDevice);
    this.setMobileControlsEnabled(true);
    this.updateFullscreenButton();
    document.addEventListener('fullscreenchange', () => this.updateFullscreenButton());
    document.addEventListener('fullscreenerror', () => this.updateFullscreenButton());

    if (touchDevice) {
      const requestLandscape = () => {
        try {
          const orientationLock = screen.orientation?.lock?.('landscape');
          orientationLock?.catch?.(() => {});
        } catch {
          // Sebagian browser mobile tidak mengizinkan orientation lock.
        }
      };
      window.addEventListener('pointerdown', requestLandscape, { once: true });
    }

    const resetJoystick = () => {
      this.joystickPointerId = null;
      this.mobileJoystickKnob?.style.setProperty('transform', 'translate(-50%, -50%)');
      this.mobileHandlers.onMove?.(0, 0);
    };

    const updateJoystick = (event) => {
      if (this.conversationOpen || this.joystickPointerId !== event.pointerId) return;

      const rect = this.mobileJoystick.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const maxDistance = rect.width * 0.34;
      let deltaX = event.clientX - centerX;
      let deltaY = event.clientY - centerY;
      const distance = Math.hypot(deltaX, deltaY);

      if (distance > maxDistance) {
        const scale = maxDistance / distance;
        deltaX *= scale;
        deltaY *= scale;
      }

      this.mobileJoystickKnob.style.transform =
        `translate(calc(-50% + ${deltaX}px), calc(-50% + ${deltaY}px))`;
      this.mobileHandlers.onMove?.(deltaX / maxDistance, deltaY / maxDistance);
    };

    this.mobileJoystick?.addEventListener('pointerdown', (event) => {
      if (this.conversationOpen) return;
      event.preventDefault();
      this.joystickPointerId = event.pointerId;
      this.mobileJoystick.setPointerCapture?.(event.pointerId);
      updateJoystick(event);
    });
    this.mobileJoystick?.addEventListener('pointermove', updateJoystick);
    this.mobileJoystick?.addEventListener('pointerup', resetJoystick);
    this.mobileJoystick?.addEventListener('pointercancel', resetJoystick);
    this.mobileJoystick?.addEventListener('lostpointercapture', resetJoystick);

    const setRunning = (active) => {
      if (this.conversationOpen) return;
      this.mobileRunButton?.classList.toggle('active', active);
      this.mobileHandlers.onRun?.(active);
    };

    this.mobileRunButton?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.mobileRunButton.setPointerCapture?.(event.pointerId);
      setRunning(true);
    });
    this.mobileRunButton?.addEventListener('pointerup', () => setRunning(false));
    this.mobileRunButton?.addEventListener('pointercancel', () => setRunning(false));
    this.mobileRunButton?.addEventListener('lostpointercapture', () => setRunning(false));

    this.mobileJumpButton?.addEventListener('pointerdown', (event) => {
      if (this.conversationOpen) return;
      event.preventDefault();
      this.mobileHandlers.onJump?.();
    });

    this.mobileTalkButton?.addEventListener('click', () => {
      if (!this.mobileTalkButton.disabled && !this.conversationOpen) {
        this.interactionHandlers.onInteract?.();
      }
    });

    this.mobileFullscreenButton?.addEventListener('click', () => {
      void this.toggleMobileFullscreen();
    });
  }

  setMobileControlsEnabled(enabled) {
    this.mobileControls?.classList.toggle('disabled', !enabled);
    if (this.mobileTalkButton) this.mobileTalkButton.disabled = !enabled;

    if (!enabled) {
      this.mobileRunButton?.classList.remove('active');
      this.mobileJoystickKnob?.style.setProperty('transform', 'translate(-50%, -50%)');
      this.joystickPointerId = null;
      this.mobileHandlers.onMove?.(0, 0);
      this.mobileHandlers.onRun?.(false);
    }
  }

  updateLoading(percent) {
    this.progressFill.style.width = `${percent}%`;
    this.loadingText.textContent = `${percent}%`;
  }

  hideLoading() {
    this.updateLoading(100);
    setTimeout(() => {
      this.loadingScreen.style.opacity = '0';
      setTimeout(() => {
        this.loadingScreen.style.display = 'none';
      }, 500);
    }, 300);
  }

  checkBuildingProximity(playerPosition) {
    if (this.conversationOpen) {
      this.popup.classList.add('hidden');
      return;
    }

    let activeZone = null;

    for (const zone of BUILDING_ZONES) {
      if (playerPosition.distanceTo(zone.position) <= zone.radius) {
        activeZone = zone;
        break;
      }
    }

    if (activeZone) {
      this.popupTitle.textContent = activeZone.name;
      this.popupDesc.textContent = activeZone.description;
      this.popup.classList.remove('hidden');
    } else {
      this.popup.classList.add('hidden');
    }
  }

  updateNpcPrompt(npc) {
    if (this.conversationOpen || !npc) {
      this.npcPrompt.classList.add('hidden');
      if (this.mobileTalkButton) this.mobileTalkButton.disabled = true;
      return;
    }

    const profile = npc.profile ?? npc;
    this.npcPromptText.textContent = `E - Sapa ${profile.name}`;
    this.npcPrompt.classList.remove('hidden');
    if (this.mobileTalkButton) this.mobileTalkButton.disabled = false;
  }

  openConversation(npc) {
    const profile = npc?.profile ?? npc;
    if (!profile) return;

    this.conversationNpc = npc;
    this.conversationOpen = true;
    this.setMobileControlsEnabled(false);
    this.npcPrompt.classList.add('hidden');
    this.popup.classList.add('hidden');
    this.conversationName.textContent = profile.name;
    this.conversationRole.textContent = `${profile.role} · ${profile.study}`;
    this.conversationMessages.replaceChildren();
    this.conversationPanel.classList.remove('hidden');

    const greeting =
      profile.greeting ?? `Halo, aku ${profile.name}. Ada yang ingin kamu tanyakan tentang kampus?`;
    this.addConversationMessage('npc', greeting);
    this.showNpcSpeech(npc, greeting, 4500);

    requestAnimationFrame(() => this.conversationInput?.focus());
  }

  closeConversation() {
    if (!this.conversationOpen) return;

    this.conversationOpen = false;
    this.setMobileControlsEnabled(true);
    this.conversationNpc = null;
    this.conversationPanel.classList.add('hidden');
    this.hideNpcSpeech();
    this.interactionHandlers.onClose?.();
  }

  showNpcSpeech(npc, text, duration = 5000) {
    if (!npc || !text || !this.npcSpeechBubble) return;

    this.speechNpc = npc;
    this.npcSpeechText.textContent = text;
    this.npcSpeechBubble.classList.remove('hidden');

    if (this.speechTimeout) clearTimeout(this.speechTimeout);
    this.speechTimeout = setTimeout(() => this.hideNpcSpeech(), duration);
  }

  hideNpcSpeech() {
    if (this.speechTimeout) {
      clearTimeout(this.speechTimeout);
      this.speechTimeout = null;
    }

    this.speechNpc = null;
    this.npcSpeechBubble?.classList.add('hidden');
  }

  updateNpcSpeech(camera) {
    if (!this.speechNpc || !this.npcSpeechBubble || !camera) return;

    const npcMesh = this.speechNpc.mesh ?? this.speechNpc;
    if (!npcMesh) return;

    npcMesh.getWorldPosition(this.speechWorldPosition);
    this.speechWorldPosition.y += this.speechNpc.speechHeight ?? 2.35;
    camera.updateMatrixWorld(true);
    this.speechWorldPosition.project(camera);

    const isVisible =
      this.speechWorldPosition.z >= -1 &&
      this.speechWorldPosition.z <= 1 &&
      Math.abs(this.speechWorldPosition.x) <= 1.1 &&
      Math.abs(this.speechWorldPosition.y) <= 1.1;

    if (!isVisible) {
      this.npcSpeechBubble.classList.add('hidden');
      return;
    }

    const screenX = (this.speechWorldPosition.x * 0.5 + 0.5) * window.innerWidth;
    const screenY = (-this.speechWorldPosition.y * 0.5 + 0.5) * window.innerHeight;
    this.npcSpeechBubble.style.left = `${screenX}px`;
    this.npcSpeechBubble.style.top = `${screenY}px`;
    this.npcSpeechBubble.classList.remove('hidden');
  }

  addConversationMessage(sender, text) {
    if (!this.conversationMessages) return;

    const message = document.createElement('div');
    message.className = `conversation-message ${sender === 'user' ? 'user' : 'npc'}`;
    message.textContent = text;
    this.conversationMessages.appendChild(message);
    this.conversationMessages.scrollTop = this.conversationMessages.scrollHeight;
  }

  isConversationOpen() {
    return this.conversationOpen;
  }
}
