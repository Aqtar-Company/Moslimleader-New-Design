// AR engine for /hajj and /salat (see docs/ar-apps.md).
// Plain ES module loaded at runtime (outside webpack) so three.js + MindAR stay off every other page.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
export function preload(url) {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).catch((e) => { cache.delete(url); throw e; }));
  return cache.get(url);
}

// Models are exported from Unity scenes whose image target lies on X/Z with Y up (glTF space: Unity x negated).
// MindAR anchors put the image on X/Y (top = +Y) with +Z towards the viewer, 1 unit = image width.
const UNITY_TO_ANCHOR = new THREE.Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1);

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f72, 2.2));
  const d = new THREE.DirectionalLight(0xffffff, 1.6);
  d.position.set(0.6, 0.8, 1.5);
  scene.add(d);
}

class Stage {
  constructor() {
    this.holder = new THREE.Group();          // attached to the active anchor (AR) or the floor (viewer)
    this.frame = new THREE.Group();           // Unity -> anchor axes
    this.frame.matrixAutoUpdate = false;
    this.frame.matrix.copy(UNITY_TO_ANCHOR);
    this.holder.add(this.frame);
    this.pivot = new THREE.Group();
    this.frame.add(this.pivot);
    this.clock = new THREE.Clock();
    this.mixer = null;
    this.actions = {};
    this.current = null;
    this.token = 0;
    this.layout = {};
    this.playToken = 0;
  }

  /** Show a model. opts: { fit: 'board' | 'figure', height, seeThrough: [meshNames], loop: true } */
  async show(url, opts = {}) {
    const my = ++this.token;
    const gltf = await preload(url);
    if (my !== this.token) return false;
    if (this.current) this.pivot.remove(this.current);
    if (this.mixer) this.mixer.stopAllAction();
    const root = gltf.scene;
    this.opts = opts;
    if (opts.fit === 'figure') {
      // a single character: scale to a height (in image widths), stand on the image centre
      root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1);
      const top = root.children[0];
      if (top) { top.position.set(0, 0, 0); top.quaternion.identity(); top.scale.setScalar(1); }
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const h = box.max.y - box.min.y || 1;
      const k = (opts.height || 0.6) / h;
      root.scale.setScalar(k);
      root.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    } else {
      // whole Unity scene: scale its footprint to `size` image widths, centred on the image, resting on it
      root.position.set(0, 0, 0); root.scale.setScalar(1);
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) || 1;
      const k = (opts.size || 0.75) / w;
      root.scale.setScalar(k);
      root.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    }
    if (opts.seeThrough) {
      root.traverse((o) => {
        if (o.isMesh && opts.seeThrough.includes(o.name)) {
          o.material = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
            const c = m.clone(); c.transparent = true; c.opacity = 0.35; c.depthWrite = false; return c;
          });
          if (o.material.length === 1) o.material = o.material[0];
        }
      });
    }
    this.current = root;
    this.pivot.add(root);
    this.applyLayout();
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {};
    for (const clip of gltf.animations) this.actions[clip.name] = this.mixer.clipAction(clip);
    if (opts.loop !== false) for (const a of Object.values(this.actions)) a.play();
    return true;
  }

  /** Per-target placement (salat): { faceViewer, yaw, shiftY, scale } — shiftY in image widths. */
  setLayout(l) { this.layout = l || {}; this.applyLayout(); }
  applyLayout() {
    const l = this.layout;
    this.pivot.rotation.set(0, (l.faceViewer ? Math.PI : 0) + (l.yaw || 0), 0);
    // pivot is in Unity-like space: +Z = image top
    this.pivot.position.set(0, 0, l.shiftY || 0);
    if (l.scale) this.pivot.scale.setScalar(l.scale); else this.pivot.scale.setScalar(1);
  }

  /** Play one clip to its end and hold the last pose. Resolves when done (or when superseded). */
  play(name, { reverse = false, fade = 0.25, speed = 1 } = {}) {
    const a = this.actions[name];
    if (!a) return Promise.resolve();
    const my = ++this.playToken;
    return new Promise((resolve) => {
      // finished clips stay clamped (paused, weight 1): fade every other enabled clip out, not only running ones
      for (const other of Object.values(this.actions)) if (other !== a && other.enabled && other.getEffectiveWeight() > 0) other.fadeOut(fade);
      a.reset();
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      a.timeScale = reverse ? -speed : speed;
      if (reverse) a.time = a.getClip().duration;
      a.setEffectiveWeight(1);
      a.fadeIn(fade).play();
      const done = (e) => {
        if (e.action !== a) return;
        this.mixer.removeEventListener('finished', done);
        resolve(my === this.playToken);
      };
      this.mixer.addEventListener('finished', done);
    });
  }
  /** Jump to the final (or first) pose of a clip, without motion. */
  pose(name, atStart = false) {
    const a = this.actions[name];
    if (!a) return;
    this.playToken++;
    for (const other of Object.values(this.actions)) other.stop();
    a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = 1;
    a.play(); a.time = atStart ? 0 : a.getClip().duration; a.paused = true;
    this.mixer.update(0);
  }
  tick() { if (this.mixer) this.mixer.update(Math.min(this.clock.getDelta(), 0.1)); }
}

/** Camera AR. targets: [{layout}] in the order they were compiled into the .mind file. */
export async function startAR({ container, mind, targets = [{}], onFound, onLost, onStatus }) {
  const { MindARThree } = await import('./vendor/mindar-image-three.prod.js');
  onStatus?.('loading');
  const ar = new MindARThree({
    container, imageTargetSrc: mind, maxTrack: 1,
    uiLoading: 'no', uiScanning: 'no', uiError: 'no',
    filterMinCF: 0.0001, filterBeta: 0.01,
  });
  const { renderer, scene, camera } = ar;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  addLights(scene);
  const stage = new Stage();
  targets.forEach((t, i) => {
    const a = ar.addAnchor(i);
    a.onTargetFound = () => { a.group.add(stage.holder); stage.setLayout(t.layout); onFound?.(i); };
    a.onTargetLost = () => onLost?.(i);
  });
  await ar.start();
  onStatus?.('running');
  renderer.setAnimationLoop(() => { stage.tick(); renderer.render(scene, camera); });
  // MindAR only re-fits video + camera on window resize; the page layout can change the container size
  const ro = new ResizeObserver(() => window.dispatchEvent(new Event('resize')));
  ro.observe(container);
  return {
    stage,
    stop() {
      ro.disconnect();
      renderer.setAnimationLoop(null);
      try { ar.stop(); } catch (e) { /* already stopped */ }
      renderer.dispose();
      container.querySelectorAll('video,canvas').forEach((el) => el.remove());
    },
  };
}

/** 3D viewer without a camera: the image target becomes a floor you can orbit around. */
export function startViewer({ container, floor = 0xf3ead7, layout }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  addLights(scene);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 50);
  camera.position.set(0, 0.95, 1.35);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.18, 0);
  controls.enableDamping = true;
  controls.minDistance = 0.35; controls.maxDistance = 2.5;
  controls.maxPolarAngle = Math.PI * 0.49;
  // anchor-space group: image plane X/Y, +Z up -> world: rotate so +Z(anchor) = +Y(world), image top = far side
  const anchor = new THREE.Group();
  anchor.rotation.x = -Math.PI / 2;
  scene.add(anchor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 64), new THREE.MeshStandardMaterial({ color: floor, roughness: 1 }));
  disc.position.z = -0.002;
  anchor.add(disc);
  const stage = new Stage();
  anchor.add(stage.holder);
  stage.setLayout(layout);
  const resize = () => {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  renderer.setAnimationLoop(() => { controls.update(); stage.tick(); renderer.render(scene, camera); });
  return {
    stage,
    stop() { renderer.setAnimationLoop(null); ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
}
