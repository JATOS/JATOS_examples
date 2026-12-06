// SPDX-License-Identifier: GPL-3.0-or-later
// Reaching interaction adapted from Ouvrai's vr-gen template.
// Copyright 2023 Columbia University (upstream). See README.md for attribution.
import * as THREE from './vendor/three.module.min.js';

const enter = document.querySelector('#enter');
const preview = document.querySelector('#preview');
const retry = document.querySelector('#retry');
const status = document.querySelector('#status');
const viewport = document.querySelector('#scene');

const targets = [
  { x: -0.18, y: -0.18, color: 0x60e1c4 },
  { x: 0.18, y: -0.12, color: 0xffca78 },
  { x: 0, y: -0.23, color: 0x91adff },
];
const targetRadius = 0.065;
const tipRadius = 0.018;
const targetDistance = 0.48;
const hits = [];
let renderer, scene, camera, board, target, message, session;
let mode, shownAt, vrAvailable, positioned, finishing, jatosApi;

if (window.jatos) {
  jatosApi = window.jatos;
  jatosApi.onLoad(initialize);
} else {
  status.textContent = 'Open this component through a JATOS study link.';
}

async function initialize() {
  try {
    vrAvailable = await navigator.xr?.isSessionSupported('immersive-vr');
  } catch {
    vrAvailable = false;
  }
  enter.disabled = !vrAvailable;
  preview.disabled = false;
  status.textContent = vrAvailable
    ? 'Choose VR or try the mouse preview.'
    : 'Immersive VR is unavailable in this browser. You can try the mouse preview.';
}

function buildScene() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(800, 440, false);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  viewport.append(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x152439);
  camera = new THREE.PerspectiveCamera(63, 800 / 440, 0.02, 20);
  board = new THREE.Group();
  scene.add(board);

  target = new THREE.Mesh(
    new THREE.SphereGeometry(targetRadius, 32, 20),
    new THREE.MeshStandardMaterial({ roughness: 0.36 }),
  );
  board.add(target, new THREE.HemisphereLight(0xffffff, 0x526d98, 2.1));
  const light = new THREE.DirectionalLight(0xffffff, 2.4);
  light.position.set(-1, 2, 1);
  board.add(light);

  const label = document.createElement('canvas');
  label.width = 768;
  label.height = 128;
  const texture = new THREE.CanvasTexture(label);
  texture.colorSpace = THREE.SRGBColorSpace;
  message = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
  message.scale.set(0.53, 0.088, 1);
  message.position.set(0, 0.025, -0.64);
  board.add(message);

  for (let i = 0; i < 2; i++) {
    const grip = renderer.xr.getControllerGrip(i);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(tipRadius, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    tip.position.z = -0.09;
    grip.add(tip);
    scene.add(grip);

    renderer.xr.getController(i).addEventListener('selectstart', ({ data }) => {
      if (mode !== 'vr' || !positioned || !target.visible || !grip.visible || !data.gripSpace) return;
      // Ouvrai vr-gen checks whether the two spheres overlap in world space.
      const tipPosition = tip.getWorldPosition(new THREE.Vector3());
      const targetPosition = target.getWorldPosition(new THREE.Vector3());
      if (targetPosition.distanceTo(tipPosition) < targetRadius + tipRadius) {
        recordHit(data.handedness);
      }
    });
  }

  renderer.domElement.addEventListener('click', event => {
    if (mode !== 'mouse' || !target.visible) return;
    const bounds = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, camera);
    if (ray.intersectObject(target).length) recordHit();
  });
}

function showTarget() {
  const next = targets[hits.length];
  target.position.set(next.x, next.y, -targetDistance);
  target.material.color.setHex(next.color);
  target.visible = true;
  shownAt = performance.now();
  status.textContent = `Target ${hits.length + 1} of ${targets.length}`;
  const texture = message.material.map;
  const context = texture.image.getContext('2d');
  context.clearRect(0, 0, 768, 128);
  context.fillStyle = '#ffffff';
  context.textAlign = 'center';
  context.font = '600 52px system-ui';
  context.fillText(status.textContent, 384, 79);
  texture.needsUpdate = true;
}

function positionBoard(frame) {
  const referenceSpace = renderer.xr.getReferenceSpace();
  const pose = referenceSpace && frame?.getViewerPose(referenceSpace);
  if (!pose) return;
  const { position, orientation } = pose.transform;
  board.position.set(position.x, position.y, position.z);
  // Keep the targets level and place them in front of the starting viewpoint.
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(
    new THREE.Quaternion(orientation.x, orientation.y, orientation.z, orientation.w),
  );
  board.rotation.y = Math.atan2(-forward.x, -forward.z);
  positioned = true;
  showTarget();
}

function start(runMode) {
  mode = runMode;
  hits.length = 0;
  positioned = false;
  finishing = false;
  enter.disabled = preview.disabled = true;
  buildScene();
  target.visible = false;
  board.visible = runMode === 'mouse';
  board.position.set(0, 0, 0);
  board.rotation.set(0, 0, 0);
  viewport.hidden = false;
}

enter.addEventListener('click', async () => {
  try {
    start('vr');
    session = await navigator.xr.requestSession('immersive-vr');
    session.addEventListener('end', onSessionEnd, { once: true });
    await renderer.xr.setSession(session);
    renderer.setAnimationLoop((_time, frame) => {
      if (!positioned) {
        positionBoard(frame);
        board.visible = positioned;
      }
      renderer.render(scene, camera);
    });
  } catch (error) {
    if (session) {
      const failedSession = session;
      session = undefined;
      await failedSession.end().catch(() => {});
    }
    allowRestart(`Could not enter VR. ${error.message}`);
  }
});

preview.addEventListener('click', () => {
  try {
    start('mouse');
    showTarget();
    renderer.render(scene, camera);
  } catch (error) {
    allowRestart(`Could not open the 3D preview. ${error.message}`);
  }
});

function recordHit(handedness) {
  hits.push({
    target: hits.length + 1,
    elapsedMs: Math.round(performance.now() - shownAt),
    ...(handedness ? { handedness } : {}),
  });
  if (hits.length < targets.length) {
    showTarget();
    if (mode === 'mouse') renderer.render(scene, camera);
    return;
  }
  target.visible = false;
  finishing = true;
  if (session) {
    session.end().catch(() => {
      status.textContent = 'All targets hit. Exit VR to save the result.';
    });
  } else {
    saveResults();
  }
}

function onSessionEnd(event) {
  if (event.target !== session) return;
  session = undefined;
  renderer.setAnimationLoop(null);
  if (finishing) saveResults();
  else allowRestart('VR session ended. You can start a new round.');
}

function allowRestart(messageText) {
  viewport.hidden = true;
  mode = undefined;
  enter.disabled = !vrAvailable;
  preview.disabled = false;
  status.textContent = messageText;
}

async function saveResults() {
  viewport.hidden = true;
  retry.hidden = true;
  status.textContent = 'All three targets hit. Saving…';
  try {
    // Replacing the component result makes a retry safe after a lost response.
    await jatosApi.submitResultData({ mode, hits });
  } catch {
    status.textContent = 'JATOS could not confirm the save. Please try again.';
    retry.hidden = false;
    return;
  }
  status.textContent = 'All three targets hit. Your result was saved.';
  jatosApi.endStudy();
}

retry.addEventListener('click', saveResults);
