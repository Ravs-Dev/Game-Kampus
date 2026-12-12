import * as THREE from 'three';
import { SceneManager } from './core/SceneManager.js';
import { AssetLoader } from './core/AssetLoader.js';
import { PhysicsCollision } from './core/PhysicsCollision.js';
import { CampusMap } from './world/CampusMap.js';
import { Player } from './entities/Player.js';
import { NPCManager } from './entities/NPCManager.js';
import { answerNpcQuestion } from './entities/NPCConversation.js';
import { UIManager } from './ui/UIManager.js';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');

  const uiManager = new UIManager();
  const sceneManager = new SceneManager(canvas);
  const assetLoader = new AssetLoader(uiManager);
  const physics = new PhysicsCollision();

  // Inisialisasi Map, Player, dan NPC
  const campusMap = new CampusMap(sceneManager.scene, physics);
  const player = new Player(sceneManager.scene, sceneManager.camera, physics);
  const npcManager = new NPCManager(sceneManager.scene, physics);

  await campusMap.init(assetLoader);
  await player.init(assetLoader);
  await npcManager.init(assetLoader, 8); // Memunculkan 8 NPC

  uiManager.setConversationHandlers({
    onInteract: () => {
      if (!player.mesh) return;

      const nearbyNpc = npcManager.getNearestNpc(player.mesh.position, 3.8);
      if (!nearbyNpc) return;

      npcManager.setConversationNpc(nearbyNpc.npc, player.mesh);
      player.setControlsLocked(true);
      player.setConversationFocus(nearbyNpc.npc.mesh);
      uiManager.openConversation(nearbyNpc.npc);
    },
    onClose: () => {
      npcManager.clearConversationNpc();
      player.setControlsLocked(false);
      player.clearConversationFocus();
    },
    onQuestion: (question, npc) => {
      const profile = npc?.profile ?? npc?.mesh?.userData?.npcProfile;
      const answer = answerNpcQuestion(profile, question);
      uiManager.addConversationMessage('npc', answer);
      uiManager.showNpcSpeech(npc, answer);
    }
  });

  uiManager.setMobileControlHandlers({
    onMove: (x, y) => player.setMobileMove(x, y),
    onRun: (active) => player.setMobileRun(active),
    onJump: () => player.queueJump()
  });

  uiManager.hideLoading();

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.1);

    player.update(delta);
    npcManager.update(delta);

    if (player.mesh) {
      uiManager.checkBuildingProximity(player.mesh.position);

      const nearbyNpc = uiManager.isConversationOpen()
        ? null
        : npcManager.getNearestNpc(player.mesh.position, 3.8);
      uiManager.updateNpcPrompt(nearbyNpc?.npc ?? null);
    }

    uiManager.updateNpcSpeech(sceneManager.camera);

    sceneManager.render();
  }

  animate();
}

bootstrap();
