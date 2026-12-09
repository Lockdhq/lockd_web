/**
 * A 3D iPhone 17 Pro that shows the app where the app needs showing: it leans
 * into the opener, leaves for the manifesto, holds the middle of the features
 * panel (tilting as each feature changes its screen), then leaves again. The
 * page is about the product, not the device. Its screen plays the real app
 * recordings.
 *
 * The page lays out normally underneath; sections mark themselves with
 * data-stage-section="opener|manifesto|features|finale", and the features
 * section exposes data-feature-count. Scroll position through those sections
 * becomes one number (the "stage"), and the phone eases towards the pose for
 * that stage every frame.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

type Pose = { x: number; y: number; rx: number; ry: number; rz: number; s: number };

const SECTIONS = ['opener', 'manifesto', 'features', 'finale'] as const;

// iPhone 17 Pro proportions (150 x 71.9 x 8.75 mm), width normalised to 1.
const W = 1;
const H = 2.086;
const D = 0.122;
const CORNER = 0.165;
// The screen keeps the captures' aspect (1206 x 2622) inside even bezels.
const SCREEN_W = 0.904;
const SCREEN_H = SCREEN_W * (2622 / 1206);
/** Half the width of a feature transition, as a fraction of one feature's scroll. */
const FLIP_HALF = 0.12;

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  rx: mix(a.rx, b.rx, t),
  ry: mix(a.ry, b.ry, t),
  rz: mix(a.rz, b.rz, t),
  s: mix(a.s, b.s, t),
});

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** ShapeGeometry with UVs stretched to 0..1 over the shape's bounds. */
function screenGeometry(w: number, h: number, r: number): THREE.ShapeGeometry {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 24);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/**
 * An iPhone 17 Pro in silver: flat aluminium sides with large corner radii
 * (an extruded rounded rectangle with a small edge bevel), thin even bezels,
 * the Dynamic Island, the full-width camera plateau on the back with three
 * lenses, flash and LiDAR, and the button layout including Camera Control.
 */
function buildPhone(): { group: THREE.Group; screen: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const bevel = 0.014;

  const aluminium = new THREE.MeshPhysicalMaterial({
    color: 0xd4d5d9,
    metalness: 1,
    roughness: 0.38,
    clearcoat: 0.3,
    clearcoatRoughness: 0.4,
  });
  const bodyGeo = new THREE.ExtrudeGeometry(roundedRectShape(W - bevel * 2, H - bevel * 2, CORNER - bevel), {
    depth: D - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 6,
    curveSegments: 32,
  });
  bodyGeo.translate(0, 0, -(D - bevel * 2) / 2);
  group.add(new THREE.Mesh(bodyGeo, aluminium));

  // Front glass, edge to edge, with the display inset by an even bezel.
  const glass = new THREE.Mesh(
    screenGeometry(W - 0.022, H - 0.022, CORNER - 0.011),
    new THREE.MeshPhysicalMaterial({ color: 0x020202, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 }),
  );
  glass.position.z = D / 2 + 0.0012;
  group.add(glass);

  const screen = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const display = new THREE.Mesh(screenGeometry(SCREEN_W, SCREEN_H, CORNER - 0.04), screen);
  display.position.z = D / 2 + 0.0024;
  group.add(display);

  const island = new THREE.Mesh(
    screenGeometry(0.3, 0.088, 0.044),
    new THREE.MeshBasicMaterial({ color: 0x000000 }),
  );
  island.position.set(0, SCREEN_H / 2 - 0.075, D / 2 + 0.0034);
  group.add(island);

  // Back: aluminium with a glass panel, and the camera plateau across the top.
  const backGlass = new THREE.Mesh(
    screenGeometry(W * 0.56, H * 0.36, 0.08),
    new THREE.MeshPhysicalMaterial({ color: 0xc9cacf, roughness: 0.22, metalness: 0.1, clearcoat: 1 }),
  );
  backGlass.rotation.y = Math.PI;
  backGlass.position.set(0, -H * 0.12, -D / 2 - 0.0012);
  group.add(backGlass);

  const plateauH = H * 0.27;
  const plateauGeo = new THREE.ExtrudeGeometry(roundedRectShape(W - 0.05, plateauH, CORNER - 0.03), {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 24,
  });
  const plateau = new THREE.Mesh(plateauGeo, aluminium);
  plateau.position.set(0, H / 2 - plateauH / 2 - 0.025, -D / 2 - 0.028);
  group.add(plateau);

  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x07070a, roughness: 0.04, metalness: 0.6, clearcoat: 1 });
  const lensRing = new THREE.MeshStandardMaterial({ color: 0x9a9ba0, metalness: 1, roughness: 0.2 });
  const back = -D / 2 - 0.036;
  const top = H / 2 - 0.025 - plateauH / 2;
  const lenses: [number, number][] = [
    [-0.31, top + 0.14],
    [-0.31, top - 0.14],
    [-0.08, top],
  ];
  for (const [x, y] of lenses) {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.05, 48), lensRing);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(x, y, back - 0.012);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.052, 48), lensGlass);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, y, back - 0.016);
    group.add(housing, lens);
  }
  const flash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.01, 32),
    new THREE.MeshStandardMaterial({ color: 0xf3efe2, roughness: 0.5 }),
  );
  flash.rotation.x = Math.PI / 2;
  flash.position.set(0.3, top + 0.12, back + 0.004);
  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 32), lensGlass);
  lidar.rotation.x = Math.PI / 2;
  lidar.position.set(0.3, top - 0.1, back + 0.004);
  group.add(flash, lidar);

  // Buttons: Action and volume on the left; side button and Camera Control on the right.
  const button = (x: number, y: number, h: number) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.018, h, 0.05, 3, 0.008), aluminium);
    b.position.set(x, y, 0);
    group.add(b);
  };
  button(-W / 2 - 0.004, 0.62, 0.1);
  button(-W / 2 - 0.004, 0.38, 0.17);
  button(-W / 2 - 0.004, 0.16, 0.17);
  button(W / 2 + 0.004, 0.4, 0.26);
  const control = new THREE.Mesh(
    new RoundedBoxGeometry(0.012, 0.19, 0.045, 3, 0.006),
    new THREE.MeshPhysicalMaterial({ color: 0x2a2a2e, roughness: 0.15, clearcoat: 1 }),
  );
  control.position.set(W / 2 + 0.002, -0.32, 0);
  group.add(control);

  return { group, screen };
}

function buildDust(count: number): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 12;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const m = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.018,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  return new THREE.Points(g, m);
}

/** One screen per name, video or still, created only when first needed. */
class Screens {
  private textures = new Map<string, THREE.Texture>();
  private videos = new Map<string, HTMLVideoElement>();
  private playing: HTMLVideoElement | null = null;

  constructor(private stills: Record<string, string>) {}

  get(name: string): THREE.Texture {
    let tex = this.textures.get(name);
    if (tex) return tex;
    if (this.stills[name]) {
      tex = new THREE.TextureLoader().load(this.stills[name]);
    } else {
      const v = document.createElement('video');
      v.src = `/media/${name}.mp4`;
      v.poster = `/media/${name}.jpg`;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = 'auto';
      this.videos.set(name, v);
      tex = new THREE.VideoTexture(v);
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.textures.set(name, tex);
    return tex;
  }

  /** Plays the named clip (from the start when it changes) and pauses the rest. */
  play(name: string | null): void {
    const next = name ? (this.videos.get(name) ?? null) : null;
    if (next === this.playing) return;
    this.playing?.pause();
    this.playing = next;
    if (next) {
      next.currentTime = 0;
      next.play().catch(() => {});
    }
  }

  pauseAll(): void {
    this.playing?.pause();
    this.playing = null;
  }
}

export function startStage(canvas: HTMLCanvasElement, config: { features: string[]; stills: Record<string, string> }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 7);

  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 4, 6);
  const rim = new THREE.PointLight(0xdbfd00, 0, 12, 1.5);
  rim.position.set(-1.5, 1, -2.5);
  scene.add(key, rim);

  const { group: phone, screen } = buildPhone();
  const pivot = new THREE.Group();
  pivot.add(phone);
  scene.add(pivot);

  const dust = buildDust(700);
  scene.add(dust);

  // A soft contact shadow, shown while the phone floats over the light page.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.34),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, opacity: 0, depthWrite: false }),
  );
  scene.add(shadow);

  const screens = new Screens(config.stills);
  const featureCount = config.features.length;

  const sections = SECTIONS.map((name) => document.querySelector<HTMLElement>(`[data-stage-section="${name}"]`));

  let viewW = 1;
  let visibleW = 1;
  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewW = w;
    const visibleH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    visibleW = visibleH * camera.aspect;
  };
  resize();
  window.addEventListener('resize', resize);

  /**
   * Scroll position through the four sections as one number: 0..4, then
   * beyond. Pinned sections (manifesto, features) use the same progress their
   * own scripts use, so the phone and the copy change at the same moment.
   */
  const PINNED = new Set([1, 2]);
  const stage = (): number => {
    const vh = window.innerHeight;
    for (let i = SECTIONS.length - 1; i >= 0; i--) {
      const el = sections[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const started = PINNED.has(i) ? r.top <= 0 : r.top <= vh * 0.5;
      if (!started) continue;
      const progress = PINNED.has(i)
        ? -r.top / Math.max(1, r.height - vh)
        : (vh * 0.5 - r.top) / Math.max(1, r.height);
      return i + Math.min(1.25, Math.max(0, progress));
    }
    return 0;
  };

  // Poses, in world units relative to the visible width so the layout holds at any size.
  const pose = (s: number): { p: Pose; screenName: string; light: number } => {
    const right = visibleW * 0.22;
    const opener: Pose = { x: right, y: -0.06, rx: 0.1, ry: -0.42, rz: 0.04, s: 1.0 };
    const away: Pose = { x: right * 1.2, y: 3.6, rx: 0.3, ry: -0.9, rz: 0.1, s: 0.9 };
    const below: Pose = { x: 0, y: -3.8, rx: -0.2, ry: 0.4, rz: 0, s: 0.95 };
    const feat: Pose = { x: 0, y: -0.04, rx: 0.02, ry: -0.08, rz: 0, s: 1.0 };
    const gone: Pose = { x: 0, y: 3.8, rx: 0.3, ry: -0.5, rz: 0, s: 0.9 };

    // Opener: the phone leaves upward as the manifesto arrives.
    if (s < 1) return { p: mixPose(opener, away, smooth(clamp01((s - 0.55) / 0.45))), screenName: 'app-onboarding', light: 1 - clamp01(s * 1.6) };
    // Manifesto: no phone; it waits below for the features panel.
    if (s < 2) {
      const t = s - 1;
      return { p: mixPose(below, feat, smooth(clamp01((t - 0.9) / 0.1))), screenName: config.features[0], light: 0 };
    }
    if (s < 3) {
      // At each feature boundary the phone tilts away and back, and the screen
      // changes as it does, together with the copy either side.
      const f = Math.min(featureCount - 0.0001, (s - 2) * featureCount);
      const boundary = Math.round(f);
      const d = f - boundary;
      const turning = boundary > 0 && boundary < featureCount && Math.abs(d) < FLIP_HALF;
      const k = turning ? Math.sin(((d + FLIP_HALF) / (FLIP_HALF * 2)) * Math.PI) : 0;
      return {
        p: { ...feat, ry: feat.ry + k * 0.55, rx: feat.rx + k * 0.08, s: feat.s - k * 0.06 },
        screenName: config.features[Math.min(featureCount - 1, Math.floor(f))],
        light: 0,
      };
    }
    // After the features the phone leaves upward; the finale is type only.
    return { p: mixPose(feat, gone, smooth(clamp01((s - 3) / 0.25))), screenName: config.features[featureCount - 1], light: 0 };
  };

  const current: Pose = { ...pose(0).p };
  let pointerX = 0;
  let pointerY = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      pointerX = e.clientX / viewW - 0.5;
      pointerY = e.clientY / window.innerHeight - 0.5;
    },
    { passive: true },
  );

  let shownScreen = '';
  let running = true;
  const timer = new THREE.Timer();

  const tick = () => {
    if (!running) return;
    requestAnimationFrame(tick);
    timer.update();
    const t = timer.getElapsed();
    const s = stage();
    const target = pose(s);

    // Ease towards the target pose; the flip itself is scroll-driven, so it follows closely.
    const k = 0.12;
    (Object.keys(current) as (keyof Pose)[]).forEach((key) => {
      current[key] += (target.p[key] - current[key]) * k;
    });

    const float = Math.sin(t * 0.9) * 0.03;
    pivot.position.set(current.x, current.y + float, 0);
    pivot.rotation.set(current.rx + pointerY * 0.08, current.ry + pointerX * 0.14, current.rz);
    pivot.scale.setScalar(current.s);

    if (target.screenName !== shownScreen) {
      shownScreen = target.screenName;
      screen.map = screens.get(shownScreen);
      screen.needsUpdate = true;
      screens.play(shownScreen);
    }

    rim.intensity += (target.light * 18 - rim.intensity) * 0.08;

    const onLight = 0; // the phone is never over the light manifesto now
    const shadowMat = shadow.material as THREE.MeshBasicMaterial;
    shadowMat.opacity += (onLight * 0.6 - shadowMat.opacity) * 0.1;
    shadow.position.set(current.x, current.y - (H / 2) * current.s - 0.32, -0.5);
    shadow.scale.setScalar(current.s * (1 - float * 2));
    const dustMat = dust.material as THREE.PointsMaterial;
    dustMat.opacity += ((s < 1.1 ? 0.45 * (1 - clamp01((s - 0.4) / 0.6)) : 0) - dustMat.opacity) * 0.1;
    dust.rotation.y = t * 0.015;
    dust.position.y = Math.sin(t * 0.2) * 0.1;

    canvas.style.opacity = s > 3.35 ? '0' : '1';
    if (s > 3.6) {
      screens.pauseAll();
      shownScreen = '';
      return; // nothing to draw below the story
    }
    renderer.render(scene, camera);
  };
  tick();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      screens.pauseAll();
    } else if (!running) {
      running = true;
      shownScreen = '';
      tick();
    }
  });
}
