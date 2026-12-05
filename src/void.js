// Six spells of pull, push and broken space, written for this sandbox on top of the meadow's own systems.
//   blue      held. A dark-blue point hung in the air that draws everything to it: blocks, trees, grass, sparks.
//   blueMax   held. The same point, larger, led about by where the staff points; it tears up what it passes.
//   red       gathered and thrown. A red point that flies straight and throws everything from where it lands.
//   redMax    thrown. It goes out through whatever is in its way, turns, and comes back to the hand.
//   purple    gathered: blue and red brought together. Let go early it is a small fast shot; held, a ball that
//             bores through all it meets; held to the end, twice that, and it goes off where it stops.
//             A press while one is in flight sets it off there.
//   skybreak  held. A sheet of air is taken hold of where they stand, and opens as they walk away from there; let go,
//             it breaks, and bursts all along where it hung. What is thrown into it while it is held makes it stronger.
//   ray       gathered and loosed. Circles of light open about the staff, one after another while it is held; let
//             go, each sends a straight beam through whatever is aimed at.
// Each is seen by what it does to the picture (page.js: warp, crack) as much as by its own light.
import * as THREE from 'three';
import { SPEAR_POS, SPEAR_NOR } from './spear-mesh.js';
import { AIR } from './air.js';
import { createBeam } from './beam.js';

export const VOID_SPELLS = [
  { key: 'blue', name: 'Azul', colour: '#3aa0ff', pour: false, sides: 6, own: true },
  { key: 'blueMax', name: 'Azul Amplificado', colour: '#2a6bff', pour: false, sides: 6, own: true },
  { key: 'red', name: 'Vermelho', colour: '#ff2a3c', pour: false, sides: 3, own: true },
  { key: 'redMax', name: 'Vermelho Amplificado', colour: '#ff5a2a', pour: false, sides: 3, own: true },
  { key: 'purple', name: 'Roxo', colour: '#b05cff', pour: false, sides: 9, own: true },
  { key: 'skybreak', name: 'Quebra-Céu', colour: '#cfe8ff', pour: false, sides: 4, own: true },
  { key: 'ray', name: 'Feixe', colour: '#e9e2ff', pour: false, sides: 5, own: true },
  { key: 'rayCloud', name: 'Salva de Feixes', colour: '#d9ccff', pour: false, sides: 6, own: true },
  { key: 'cannon', name: 'Canhão', colour: '#bfe6ff', pour: false, sides: 6, own: true },
  { key: 'gun', name: 'Tiro Espiritual', colour: '#9fd8ff', pour: false, sides: 3, own: true },
  { key: 'shotgun', name: 'Rajada Espiritual', colour: '#9fd8ff', pour: false, sides: 4, own: true },
  { key: 'demon', name: 'Forma Demoníaca', colour: '#ff5a4a', pour: false, sides: 5, own: true },
  { key: 'zeus', name: 'Lança de Zeus', colour: '#6fb4ff', pour: false, sides: 3, own: true },
  { key: 'shrine', name: 'Santuário', colour: '#ff2a1a', pour: false, sides: 8, own: true },
  { key: 'infinite', name: 'Vazio Infinito', colour: '#9fd0ff', pour: false, sides: 8, own: true },
  { key: 'gamble', name: 'Aposta Ociosa', colour: '#3dffa0', pour: false, sides: 8, own: true },
];

/** The purple, by how long it was gathered: its radius (m), how fast it flies (m/s), how far, and how big it goes off. */
const TIERS = [
  { name: 'Roxo: massa imaginária', r: 0.4, speed: 115, range: 95, boom: 0.35 },
  { name: 'Roxo', r: 1.6, speed: 62, range: 150, boom: 0.7 },
  { name: 'Roxo 200%', r: 3.3, speed: 44, range: 210, boom: 1 },
];
/** Seconds held: the two points have met; it is a full one; it is twice that. */
const MET = 0.6, FULL = 2.2, TWICE = 3.4;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const UP = V(0, 1, 0);

export function createVoid({ air, world, fx, ruin, scene, hole }) {
  const U = air.uniforms, rnd = fx.rnd, shared = () => Object.fromEntries(Object.keys(U).map((k) => [k, U[k]]));
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const BLUES = [[0.25, 0.55, 1], [0.6, 0.85, 1], [0.1, 0.25, 1]], REDS = [[1, 0.2, 0.15], [1, 0.55, 0.3], [1, 0.08, 0.2]], VIOLETS = [[0.7, 0.4, 1], [1, 0.9, 1], [0.45, 0.2, 1], [1, 0.5, 0.9]], PALE = [[0.8, 0.92, 1], [1, 1, 1], [0.6, 0.8, 1]];

  // A ball of it: dark or bright at its heart, a hard bright rim, and streaks that wind round it.
  const ballGeo = new THREE.IcosahedronGeometry(1, 5);
  const ball = (core, rim, dark) => {
    const m = new THREE.Mesh(ballGeo, new THREE.ShaderMaterial({
      uniforms: { ...shared(), uCore: { value: V(...core) }, uRim: { value: V(...rim) }, uDark: { value: dark }, uSpin: { value: 0 }, uOn: { value: 1 } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec3 vL; void main() { vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: AIR + /* glsl */ `
        uniform vec3 uCore; uniform vec3 uRim; uniform float uDark; uniform float uSpin; uniform float uOn; varying vec3 vN; varying vec3 vW; varying vec3 vL;
        void main() {
          float f = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
          float a = atan(vL.z, vL.x) + uSpin * 2.4 + vL.y * 2.2;
          float n = aNoise3(vec3(cos(a) * 1.6, vL.y * 2.4 - uSpin * 0.7, sin(a) * 1.6)) * 0.6 + aNoise3(vec3(cos(a) * 4.0 + 3.0, vL.y * 6.0 + uSpin, sin(a) * 4.0)) * 0.4;
          float rim = pow(f, 2.2), t = rim * 1.25 + (n - 0.5) * 0.55;
          vec3 c = mix(uCore * (1.0 - uDark), uRim, smoothstep(0.18, 0.42, t));
          c = mix(c, uRim * 1.9 + vec3(0.9), smoothstep(0.72, 0.9, t));
          c += uRim * 0.5 * smoothstep(0.62, 0.7, n) * (1.0 - rim) * (1.0 - uDark * 0.6);
          gl_FragColor = vec4(c * uOn, 1.0);
        }`,
    }));
    m.visible = false; m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const put = (m, p, r, spin) => { m.visible = r > 0.004; if (!m.visible) return; m.position.copy(p); m.scale.setScalar(r); m.material.uniforms.uSpin.value = spin; };
  const blueCore = [0.02, 0.05, 0.3], blueRim = [0.35, 1.0, 3.2], redCore = [3.4, 0.5, 0.2], redRim = [3.2, 0.25, 0.2], purCore = [3.6, 3.0, 4.2], purRim = [1.5, 0.35, 3.4];
  const blueBall = ball(blueCore, blueRim, 0.9), redBall = ball(redCore, redRim, 0), backBall = ball(redCore, [3.4, 0.7, 0.15], 0);
  const purBall = ball(purCore, purRim, 0), boomBall = ball([4.2, 3.6, 4.6], [2.0, 0.5, 3.8], 0), seedBlue = ball(blueCore, blueRim, 0.9), seedRed = ball(redCore, redRim, 0);
  // What is seen about a point of pull or push: streaks of light wound in toward the one, and thrown out of the other.
  const haloGeo = new THREE.PlaneGeometry(2, 2);
  const halo = (a, b, mode) => {
    const m = new THREE.Mesh(haloGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...shared(), uA: { value: V(...a) }, uB: { value: V(...b) }, uMode: { value: mode }, uSpin: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: AIR + /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform float uMode; uniform float uSpin; varying vec2 vC;
        void main() {
          float r = length(vC);
          if (r > 1.0) discard;
          float a = atan(vC.y, vC.x), body, fall = (1.0 - smoothstep(0.3, 1.0, r)) * smoothstep(0.17, 0.27, r);
          if (uMode < 0.5) {
            // drawn in: arms that wind inward, tighter the nearer in, with a thin bright thread in each
            float w = a + log(r + 0.03) * 3.4 + uSpin * 2.4; vec2 q = vec2(cos(w), sin(w));
            float n = aNoise3(vec3(q * 2.1, r * 3.0 + uSpin * 1.5)) * 0.7 + aNoise3(vec3(q * 6.0 + 4.0, r * 9.0 + uSpin * 2.2)) * 0.3;
            body = smoothstep(0.46, 0.74, n) * 0.7 + (1.0 - smoothstep(0.0, 0.035, abs(n - 0.6))) * 0.9;
          } else {
            // thrown out: rays that crackle and run outward, and a hot ring close in
            vec2 q = vec2(cos(a), sin(a));
            float n = aNoise3(vec3(q * 5.0, r * 3.5 - uSpin * 4.0)) * 0.6 + aNoise3(vec3(q * 13.0 + 7.0, r * 7.0 - uSpin * 7.0)) * 0.4;
            body = pow(max(n, 0.0), 3.2) * 4.0 + exp(-pow((r - 0.3) / 0.035, 2.0)) * 1.3;
          }
          gl_FragColor = vec4(mix(uA, uB, clamp(body * 0.6, 0.0, 1.0)) * body * fall, 1.0);
        }`,
    }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 9;
    scene.add(m);
    return m;
  };
  const blueHalo = halo([0.1, 0.35, 1.6], [0.7, 1.5, 3.0], 0), redHalo = halo([1.8, 0.12, 0.1], [3.2, 1.3, 0.5], 1), backHalo = halo([1.8, 0.25, 0.05], [3.2, 1.5, 0.4], 1);
  const follow = (h, ballOf, wide) => { h.visible = ballOf.visible; if (!h.visible) return; h.position.copy(ballOf.position); h.scale.setScalar(ballOf.scale.x * wide); h.material.uniforms.uSpin.value = spin; };
  const wake = createBeam(air), tail = createBeam(air), rays = Array.from({ length: 7 }, () => createBeam(air));
  for (const r of rays) scene.add(r.mesh);
  scene.add(wake.mesh, tail.mesh);

  // --- what the page, the eye and the staff are told ---
  const light = { x: 0, y: -999, z: 0, r: 1, c: [1, 1, 1], power: 0 };
  const warps = [{ p: V(), r: 0, k: 0 }, { p: V(), r: 0, k: 0 }, { p: V(), r: 0, k: 0 }];
  const crack = { p: V(), r: 0, k: 0, seed: 1 }, ring = { p: V(), r: 0, k: 0, speed: 0, on: false };
  const tint = [0.1, 0.2, 0.5, 0.2];
  let pace = 1, shake = 0, fov = 0, dark = 0, white = 0, ink = 0, charge = 0, cool = 0, spin = 0, label = null;
  let wantDark = 0, wantFov = 0, stop = 0, stopInk = 0;

  // --- where the staff points, as the spells are told it each frame ---
  const eye = V(), dir = V(0, 0, -1), tip = V(), aimAt = { dist: 30, none: true };
  let was = false;
  const floorAt = (x, z) => Math.max(world.ground(x, z), world.water);
  const near = (p) => Math.max(0, 1 - eye.distanceTo(p) / 90);
  /** A place along the way the staff points: not nearer than `min`, not further than `max`, not lower than `lift` over the ground. */
  const ahead = (out, min, max, lift) => { out.copy(eye).addScaledVector(dir, clamp(aimAt.none ? (min + max) / 2 : aimAt.dist, min, max)); out.y = Math.max(out.y, floorAt(out.x, out.z) + lift); return out; };
  const lit = (p, r, c, power) => { if (power > light.power) Object.assign(light, { x: p.x, y: p.y, z: p.z, r, c, power }); };
  const shakeTrees = (p, far, by) => { for (let t = 1; t < world.trees.length; t++) { const tree = world.trees[t], d = Math.hypot(tree.x - p.x, tree.z - p.z); if (d < far && tree.clumps.length) { tree.shake = Math.max(tree.shake ?? 0, by * (1 - d / far)); world.treeChanged(tree); } } };
  const inTree = (p) => world.trees.some((t, k) => k && t.clumps.some(([x, y, z, r]) => Math.hypot(x - p.x, y - p.y, z - p.z) < r * 0.75));
  const sparks = (p, n, speed, cols, life = 1, flatten = 1) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), sp = speed * (0.25 + 0.75 * Math.random());
      fx.spawn({ kind: i % 5 === 0 ? 3 : 1, x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s * sp, vy: u * sp * flatten, vz: Math.sin(a) * s * sp, life: life * (0.4 + 0.9 * Math.random()), size: [0.13, 0.03], colour: pick(cols), drag: 0.9, grav: -2 });
    }
  };
  const ringOut = (p, speed, k) => { ring.p.copy(p); ring.r = 1; ring.k = k; ring.speed = speed; ring.on = true; };
  /** The world held still for an instant (seconds on the wall), and whether the picture goes to ink for it. */
  // (the ink of an impact frame bursts from a place: the one given, or else the middle of the view)
  const inkAt = V();
  const freeze = (seconds, inked, at) => { stop = Math.max(stop, seconds); stopInk = inked ? seconds : 0; if (inked) { if (at) inkAt.copy(at); else inkAt.copy(eye).addScaledVector(dir, 30); } };

  // --- blue ---
  const blue = { on: false, p: V(), to: V(), age: 0, held: 0, end: 0, follow: false, dug: 0, digs: 0 }, pull = { x: 0, y: 0, z: 0, pull: 0, swirl: 0.9, kill: 1, range: 26 };
  function blueGo(follow) {
    Object.assign(blue, { on: true, age: 0, held: 0, end: 0, follow, dug: 0, digs: 0 });
    ahead(blue.p, follow ? 7 : 9, follow ? 48 : 40, follow ? 1.3 : 3); blue.to.copy(blue.p);
  }
  function blueEnd() {
    blue.on = false; cool = 1.1;
    if (fx.attract === pull) fx.attract = null;
    U.uHole.value.w = 0; U.uPush.value[3].w = 0;
    ruin?.fling(blue.p, blue.follow ? 15 : 11);
    sparks(blue.p, 220, 26, BLUES, 1.2, 0.5);
    fx.spawn({ kind: 6, x: blue.p.x, y: blue.p.y, z: blue.p.z, life: 0.3, size: [1.5, 11], colour: [0.5, 0.75, 1], alpha: 0.8 });
    ringOut(blue.p, 46, 0.5); white = Math.max(white, 0.18);
    shakeTrees(blue.p, 30, 1);
  }
  function blueStep(dt) {
    if (!blue.on) { put(blueBall, blue.p, 0, 0); return; }
    blue.age += dt;
    const ending = blue.end > 0; if (ending) blue.end += dt;
    const k = ending ? Math.min(1, blue.end / 0.35) : 0, opened = 1 - (1 - Math.min(1, blue.age / 0.5)) ** 3;
    const size = (blue.follow ? 1.3 : 1) * (0.45 + 0.55 * (1 - Math.exp(-blue.held * 0.6))), R = 0.95 * size * opened * (1 - 0.85 * k), p = blue.p;
    if (blue.follow && !ending) { const far = p.distanceTo(blue.to); if (far > 0.01) p.lerp(blue.to, Math.min(1, (17 * dt) / far)); }
    put(blueBall, p, R, spin * (1 + 3 * k));
    Object.assign(pull, { x: p.x, y: p.y, z: p.z, pull: (55 + 35 * size) * opened, kill: Math.max(R * 1.1, 0.4) });
    fx.attract = pull;
    ruin?.orbit(p, UP, ending ? 26 : (7 + 11 * size) * opened, Math.max(R, 0.3) * 1.15, k, dt);
    U.uPush.value[3].set(p.x, p.z, 22, -1.1 * opened);
    U.uHole.value.set(p.x, p.y, p.z, Math.min(1.2, opened));
    // what it draws in
    const n = (40 + 90 * size) * dt * opened;
    for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
      const a = Math.random() * 6.283, d = 4 + 12 * Math.random(), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, gy = floorAt(x, z), tv = 3 + 4 * Math.random(), leaf = Math.random() < 0.25 && world.grassAt(x, z) > 0.4;
      fx.spawn({ kind: leaf ? 4 : Math.random() < 0.6 ? 1 : 3, x, y: leaf ? gy + 0.3 : gy + 0.3 + Math.random() * Math.max(1, p.y - gy + 3), z, vx: -Math.sin(a) * tv, vy: 1 + 2 * Math.random(), vz: Math.cos(a) * tv, life: 1.8 + Math.random(), size: leaf ? [0.09, 0.09] : [0.1, 0.03], colour: leaf ? [0.3, 0.62, 0.12] : pick(BLUES), rot: Math.random() * 6.283, spin: leaf ? rnd(9) : 0 });
    }
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.09, size: [R * 5, R * 5], colour: [0.2, 0.5, 1], alpha: 0.22 });
    shakeTrees(p, 20, 0.7 * opened);
    // (near the ground it takes the turf up under it; led about, it leaves a track)
    blue.dug -= dt;
    const gy = floorAt(p.x, p.z);
    if (world.digs && blue.dug <= 0 && p.y - gy < 2.8 && gy > world.water && blue.digs < (blue.follow ? 30 : 3)) {
      world.dig(p.x, p.z, 1.4 + 0.8 * size, 0.45); ruin?.heave?.(p.x, p.z, 1.6, { sods: 2, clods: 4, power: 0.5 });
      blue.dug = blue.follow ? 0.35 : 1.4; blue.digs++;
    }
    Object.assign(warps[0], { r: R * 2.8, k: 0.9 * opened }); warps[0].p.copy(p);
    lit(p, 30, [0.5, 1.1, 3.0], 0.8 * opened);
    wantDark = Math.max(wantDark, 0.38 * opened); tint[0] = 0.04; tint[1] = 0.1; tint[2] = 0.42; tint[3] = 0.25;
    shake = Math.max(shake, (0.05 * size + 0.22 * k) * near(p));
    wantFov = Math.max(wantFov, 3 * opened * size + 5 * k);
    if (ending && k >= 1) blueEnd();
  }

  // --- red ---
  const red = { on: false, hold: 0, p: V(), d: V(), c: 0, far: 0 };
  function redBurst(p, c) {
    red.on = false; cool = 0.5;
    ruin?.blast(p, 9 + 11 * c, 2.6 + 2.6 * c);
    ruin?.flatten?.(p, 8 + 8 * c);
    const gy = world.ground(p.x, p.z);
    if (world.digs && gy > world.water && p.y - gy < 2.2) { world.dig(p.x, p.z, 2.4 + 2.6 * c, 0.9 + 1.1 * c); ruin?.heave?.(p.x, p.z, 2.4 + 2.6 * c, { sods: 8, clods: 18 }); }
    sparks(p, 200 + 200 * c, 34 + 20 * c, REDS, 1.1);
    for (let i = 0; i < 10 + 12 * c; i++) fx.spawn({ kind: 2, x: p.x + rnd(2), y: p.y + 0.4 + Math.random(), z: p.z + rnd(2), vx: rnd(5), vy: 2 + 3 * Math.random(), vz: rnd(5), life: 1.8 + Math.random(), size: [1, 4 + 3 * c], colour: [0.3, 0.12, 0.1], alpha: 0.35, drag: 1.2 });
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.26, size: [2, 12 + 12 * c], colour: [1, 0.4, 0.3], alpha: 0.9 });
    ringOut(p, 60 + 30 * c, 0.7 + 0.3 * c); white = Math.max(white, 0.22 + 0.2 * c); freeze(0.07, false);
    burstT = 0; burstAt.copy(p); burstC = c;
    shakeTrees(p, 36, 1);
  }
  let burstT = 9, burstC = 0; const burstAt = V();
  function redStep(dt) {
    const c = clamp((red.hold - 0.15) / 1.0);
    if (red.on) {
      const step = 72 * dt; red.p.addScaledVector(red.d, step); red.far += step;
      const r = 0.35 + 0.55 * red.c, p = red.p;
      put(redBall, p, r, spin * 2);
      const n = 160 * dt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: 1, x: p.x + rnd(r), y: p.y + rnd(r), z: p.z + rnd(r), vx: -red.d.x * 9 + rnd(3), vy: -red.d.y * 9 + rnd(3), vz: -red.d.z * 9 + rnd(3), life: 0.3 + 0.3 * Math.random(), size: [0.12, 0.02], colour: pick(REDS), drag: 1.5 });
      fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.08, size: [r * 5, r * 5], colour: [1, 0.25, 0.15], alpha: 0.3 });
      Object.assign(warps[1], { r: r * 3, k: -0.7 }); warps[1].p.copy(p);
      lit(p, 22, [3.0, 0.5, 0.3], 1);
      if (blue.on && blue.end <= 0 && p.distanceTo(blue.p) < 3.4) meet(tmp3.copy(blue.p).lerp(p, 0.3).clone());
      else if (p.y <= floorAt(p.x, p.z) + r * 0.5 || red.far > 115 || ruin?.touches(p, r) || inTree(p)) redBurst(p, red.c);
    } else if (red.hold > 0) {
      // (gathered at the staff's head)
      const at = tmp.copy(tip).addScaledVector(dir, 0.35 + 0.25 * c);
      put(redBall, at, 0.05 + 0.15 * c, spin * 3);
      lit(at, 8, [3.0, 0.5, 0.3], 0.4 + 0.5 * c);
      if (Math.random() < 30 * dt) fx.spawn({ kind: 1, x: at.x + rnd(0.3), y: at.y + rnd(0.3), z: at.z + rnd(0.3), vx: rnd(0.4), vy: rnd(0.4), vz: rnd(0.4), life: 0.25, size: [0.03, 0.01], colour: pick(REDS) });
    } else put(redBall, red.p, 0, 0);
    // (where one landed: the air thrown out from the place bends what is seen through it)
    if (burstT < 0.5) { burstT += dt; const u = burstT / 0.5; Object.assign(warps[1], { r: (4 + 14 * burstC) * (0.3 + u), k: -1.1 * (1 - u) ** 2 }); warps[1].p.copy(burstAt); lit(burstAt, 60, [3.4, 1.0, 0.6], (1 - u) ** 2); shake = Math.max(shake, (0.9 + 0.6 * burstC) * (1 - u) * near(burstAt)); }
  }

  // --- red, sent out and brought back ---
  const back = { on: false, hold: 0, a: V(), apex: V(), p: V(), t: 0, T: 1, c: 0, hit: 0, turned: false, cut: [0, 0], cutting: false };
  function backStep(dt) {
    const c = clamp((back.hold - 0.15) / 1.0);
    if (!back.on) {
      if (back.hold > 0) { const at = tmp.copy(tip).addScaledVector(dir, 0.35 + 0.25 * c); put(backBall, at, 0.05 + 0.15 * c, spin * 3); lit(at, 8, [3.2, 0.7, 0.2], 0.4 + 0.5 * c); }
      else put(backBall, back.p, 0, 0);
      tail.set(back.p, back.p, 0, 0.1, 0.1, [1, 0, 0], [1, 1, 1], 0);
      return;
    }
    back.t += dt;
    const u = Math.min(1, back.t / back.T), s = Math.sin(u * Math.PI), from = u < 0.5 ? back.a : tip, p = back.p, r = 0.4 + 0.5 * back.c;
    tmp2.copy(p); p.copy(from).lerp(back.apex, s);
    put(backBall, p, r, spin * 2.5);
    tail.set(tmp2.copy(p).lerp(from, 0.22), p, 0, 0.05, r * 1.2, [1, 0.12, 0.08], [1, 0.75, 0.4], 0.9);
    const n = 140 * dt;
    for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: 1, x: p.x + rnd(r), y: p.y + rnd(r), z: p.z + rnd(r), vx: rnd(4), vy: rnd(4), vz: rnd(4), life: 0.3 + 0.3 * Math.random(), size: [0.12, 0.02], colour: pick(REDS), drag: 1.5 });
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.08, size: [r * 5, r * 5], colour: [1, 0.3, 0.12], alpha: 0.3 });
    Object.assign(warps[1], { r: r * 3.2, k: -0.7 }); warps[1].p.copy(p);
    lit(p, 24, [3.2, 0.7, 0.2], 1);
    // (it goes through what it meets, and throws it aside as it does)
    back.hit -= dt;
    if (back.hit <= 0) {
      back.hit = 0.06;
      ruin?.blast(p, 4.5 + 2 * back.c, 1.5 + back.c); ruin?.flatten?.(p, 4);
      const gy = world.ground(p.x, p.z), low = p.y - gy < 1.2 && gy > world.water;
      if (world.digs && low) { if (back.cutting && Math.hypot(p.x - back.cut[0], p.z - back.cut[1]) > 3.5) { world.gash([[back.cut[0], back.cut[1]], [p.x, p.z]], 0.8, 0.5); back.cut = [p.x, p.z]; } else if (!back.cutting) { back.cutting = true; back.cut = [p.x, p.z]; } } else back.cutting = false;
    }
    if (!back.turned && u >= 0.5) { back.turned = true; ruin?.blast(p, 10 + 4 * back.c, 3); sparks(p, 160, 30, REDS); ringOut(p, 50, 0.6); burstT = 0.15; burstAt.copy(p); burstC = 0.4; shakeTrees(p, 26, 1); }
    shake = Math.max(shake, 0.12 * near(p));
    if (u >= 1) { back.on = false; cool = 0.7; sparks(p, 60, 9, REDS, 0.6); fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.2, size: [0.5, 3], colour: [1, 0.4, 0.2], alpha: 0.7 }); }
  }

  // --- purple ---
  const pur = { hold: 0, on: false, p: V(), d: V(), from: V(), tier: 0, far: 0, step: 0, cut: [0, 0], cutting: false, age: 0 };
  const boom = { t: 9, p: V(), s: 1 };
  const tierOf = (held) => (held >= TWICE ? 2 : held >= MET + 0.35 ? 1 : 0);
  function purpleBoom(p, s) {
    pur.on = false; cool = 1.4;
    boom.t = 0; boom.p.copy(p); boom.s = s;
    freeze(0.14, true, p); white = Math.max(white, 0.9);
    const gy = world.ground(p.x, p.z);
    if (world.digs && gy > world.water && p.y - gy < 9 * s) { world.dig(p.x, p.z, 9.5 * s, 3.4 * s); ruin?.heave?.(p.x, p.z, 8 * s, { sods: 26, clods: 56 }); }
    ruin?.blast(p, 24 * s, 4.2); ruin?.flatten?.(p, 26 * s);
    sparks(p, 420, 60 * s + 12, VIOLETS, 1.8);
    for (let i = 0; i < 26; i++) fx.spawn({ kind: 2, x: p.x + rnd(6 * s), y: Math.max(p.y, gy) + 0.5 + 2 * Math.random(), z: p.z + rnd(6 * s), vx: rnd(8), vy: 3 + 4 * Math.random(), vz: rnd(8), life: 3 + 2 * Math.random(), size: [2, 8 + 6 * s], colour: [0.2, 0.12, 0.28], alpha: 0.4, drag: 0.9 });
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.5, size: [6, 60 * s + 10], colour: [0.85, 0.6, 1], alpha: 0.9 });
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 1.6, size: [10, 34 * s + 8], colour: [0.6, 0.25, 1], alpha: 0.25 });
    ringOut(p, 70 * s + 25, 1);
    shakeTrees(p, 60 * s + 10, 1);
  }
  function purpleStep(dt, realDt) {
    const h = pur.hold;
    if (pur.on) {
      const T = TIERS[pur.tier], p = pur.p, step = T.speed * dt, R = T.r * Math.min(1, 0.4 + pur.age * 4);
      pur.age += dt; p.addScaledVector(pur.d, step); pur.far += step; pur.step += step;
      put(purBall, p, R, spin * 2);
      // (what it passes through is not there afterwards: blocks thrown clear of its way, trees down, a channel in the ground)
      while (pur.step > T.r * 0.7) {
        pur.step -= T.r * 0.7;
        // (taken out of the world, not thrown: what is left standing beside its way is only shaken loose)
        if (ruin?.erase) { ruin.erase(p, T.r + 0.45); ruin.blast(p, T.r * 1.5 + 0.8, 0.35); } else ruin?.blast(p, T.r * 2.1 + 0.6, 2.5 + 1.2 * pur.tier);
        ruin?.flatten?.(p, T.r * 1.6 + 1);
      }
      const gy = world.ground(p.x, p.z), under = gy - (p.y - T.r * 0.9);
      if (world.digs && under > 0.15 && gy > world.water) {
        if (!pur.cutting) { pur.cutting = true; pur.cut = [p.x, p.z]; }
        else if (Math.hypot(p.x - pur.cut[0], p.z - pur.cut[1]) > Math.max(2.5, T.r * 1.5)) { world.gash([[pur.cut[0], pur.cut[1]], [p.x, p.z]], Math.max(0.5, T.r * 0.85), clamp(under, 0.3, 3)); ruin?.heave?.(p.x, p.z, T.r, { sods: 2 + 2 * pur.tier, clods: 4 + 4 * pur.tier, power: 0.6 }); pur.cut = [p.x, p.z]; }
      } else pur.cutting = false;
      tmp.copy(p).addScaledVector(pur.d, -Math.min(pur.far, 26 + 16 * pur.tier));
      wake.set(tmp, p, 0, T.r * 0.12, T.r * 1.15, [0.55, 0.15, 1], [1, 0.85, 1], 1.2);
      const n = (120 + 160 * pur.tier) * dt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, o = tmp2.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(quat).multiplyScalar(T.r * (0.9 + 0.5 * Math.random())); fx.spawn({ kind: Math.random() < 0.7 ? 1 : 3, x: p.x + o.x, y: p.y + o.y, z: p.z + o.z, vx: o.x * 3 - pur.d.x * 6, vy: o.y * 3 - pur.d.y * 6, vz: o.z * 3 - pur.d.z * 6, life: 0.4 + 0.5 * Math.random(), size: [0.14, 0.03], colour: pick(VIOLETS), drag: 1.2 }); }
      fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.09, size: [T.r * 5, T.r * 5], colour: [0.7, 0.35, 1], alpha: 0.3 });
      Object.assign(warps[2], { r: T.r * 2.6, k: 0.8 }); warps[2].p.copy(p);
      lit(p, 40 + 20 * pur.tier, [2.2, 0.9, 3.6], 1);
      shake = Math.max(shake, (0.15 + 0.25 * pur.tier) * near(p));
      wantDark = Math.max(wantDark, 0.2 * pur.tier * near(p)); tint[0] = 0.2; tint[1] = 0.05; tint[2] = 0.36; tint[3] = 0.25;
      const out = Math.hypot(p.x - world.home[0], p.z - world.home[1]) > world.edge + 70, deep = gy - p.y > T.r * 3 + 4;
      if (pur.far > T.range || out || deep) { if (pur.tier === 2 && !out) purpleBoom(p, T.boom); else { pur.on = false; cool = 0.6; sparks(p, 120 + 120 * pur.tier, 16, VIOLETS, 0.9); fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.3, size: [T.r * 2, T.r * 9], colour: [0.8, 0.55, 1], alpha: 0.7 }); } }
    } else { put(purBall, pur.p, 0, 0); wake.set(pur.p, pur.p, 0, 0.1, 0.1, [1, 0, 1], [1, 1, 1], 0); }

    // (gathered: the blue and the red brought together before the staff, and what they make when they meet)
    if (h > 0 && !pur.on) {
      const met = clamp(h / MET), full = clamp((h - MET) / (FULL - MET)), twice = clamp((h - FULL) / (TWICE - FULL));
      const c0 = tmp.copy(tip).addScaledVector(dir, 0.75 + 0.5 * twice), side = tmp2.crossVectors(dir, UP).normalize(), sep = 0.3 * (1 - met) ** 1.5;
      put(seedBlue, tmp3.copy(c0).addScaledVector(side, -sep), met < 1 ? 0.04 : 0, spin * 3);
      put(seedRed, tmp3.copy(c0).addScaledVector(side, sep), met < 1 ? 0.04 : 0, spin * 3);
      put(purBall, c0, met < 1 ? 0 : 0.035 + 0.04 * full + 0.07 * twice, spin * (2 + 4 * twice));
      const n = (20 + 60 * full + 120 * twice) * realDt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, d = 0.3 + 0.8 * Math.random(); fx.spawn({ kind: 1, x: c0.x + Math.cos(a) * d * side.x + rnd(0.1), y: c0.y + Math.sin(a) * d, z: c0.z + Math.cos(a) * d * side.z + rnd(0.1), vx: rnd(0.3), vy: rnd(0.3), vz: rnd(0.3), life: 0.3, size: [0.04, 0.01], colour: pick(met < 1 ? (Math.random() < 0.5 ? BLUES : REDS) : VIOLETS) }); }
      lit(c0, 10 + 14 * twice, [2.2, 0.9, 3.6], 0.4 + 0.5 * full + 0.6 * twice);
      Object.assign(warps[2], { r: 0.12 + 0.2 * twice, k: 0.4 * full + 0.5 * twice }); warps[2].p.copy(c0);
      wantDark = Math.max(wantDark, 0.25 * full + 0.4 * twice); tint[0] = 0.2; tint[1] = 0.05; tint[2] = 0.36; tint[3] = 0.25;
      shake = Math.max(shake, 0.03 * full + 0.14 * twice); wantFov = Math.max(wantFov, 2 * full + 5 * twice);
    } else { put(seedBlue, pur.p, 0, 0); put(seedRed, pur.p, 0, 0); }

    // (one that has gone off: a ball of light that grows and thins, over the hole it made)
    if (boom.t < 1.3) {
      boom.t += dt;
      const u = boom.t / 1.3, R = (3 + 17 * (1 - Math.exp(-boom.t * 5))) * boom.s;
      put(boomBall, boom.p, boom.t < 0.6 ? R : 0, spin); boomBall.material.uniforms.uOn.value = Math.max(0, 1 - boom.t / 0.6) ** 0.6;
      Object.assign(warps[2], { r: R * 1.6, k: -1.2 * (1 - u) ** 2 }); warps[2].p.copy(boom.p);
      lit(boom.p, 110, [3.2, 1.6, 4.6], (1 - u) ** 2 * 1.4);
      shake = Math.max(shake, 1.6 * boom.s * Math.exp(-boom.t * 2.2) * near(boom.p));
      wantDark = Math.max(wantDark, 0.6 * (1 - u)); tint[0] = 0.2; tint[1] = 0.05; tint[2] = 0.36; tint[3] = 0.25;
      wantFov = Math.max(wantFov, 0); if (boom.t < 0.25) fov = Math.min(fov, -4 * near(boom.p));
    } else put(boomBall, boom.p, 0, 0);
  }
  function purpleThrow() {
    const tier = tierOf(pur.hold), twice = clamp((pur.hold - FULL) / (TWICE - FULL));
    Object.assign(pur, { on: true, tier, far: 0, step: 0, cutting: false, age: 0, hold: 0 });
    pur.p.copy(tip).addScaledVector(dir, 0.75 + 0.5 * twice); pur.d.copy(dir); pur.from.copy(pur.p);
    quat.setFromUnitVectors(FWD, pur.d);
    sparks(pur.p, 60 + 80 * tier, 10 + 8 * tier, VIOLETS, 0.6);
    white = Math.max(white, 0.12 + 0.2 * tier); if (tier === 2) freeze(0.09, false);
    return 0.9 + 0.5 * tier;
  }

  // --- the air taken hold of and broken ---
  // The sheet hangs between the place where it was taken hold of and the hand that holds it: so it opens as they
  // walk away. It is a thing in the world: a cloth of glass, standing in folds, that shows the sky and the grass in
  // itself. Let go, it breaks: the air where it hung is left cracked, and bursts.
  const sky = { hold: 0, k: 0, age: 0, stored: 0, far: 3, anchor: V(), bang: 9, bangS: 1, mid: V(), wave: null, strike: -1, lines: 0 }, sheet = { a: V(), b: V(), k: 0, t: 0 };
  const LONGEST = 42;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 56, 18), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: V() }, uB: { value: V() }, uT: { value: 0 }, uK: { value: 0 }, uHot: { value: 0 }, tBack: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } },
    vertexShader: /* glsl */ `
      uniform vec3 uA; uniform vec3 uB; uniform float uT; varying vec3 vW; varying vec2 vUv; varying vec3 vN;
      // (it hangs in folds, as cloth does, and they move slowly through it; its upper edge is ragged)
      vec3 at(vec2 q) {
        float u = q.x, v = q.y - 0.5; vec3 along = uB - uA; float L = max(length(along), 0.01);
        vec3 side = normalize(cross(along / L, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
        float open = smoothstep(0.0, 0.3, u), tall = mix(0.35, min(7.0, 3.2 + 0.16 * L), open);
        float fold = sin(u * L * 0.85 + v * 2.6 + uT * 1.1) * 0.55 + sin(v * 6.5 - uT * 1.7 + u * L * 0.4) * 0.28 + sin(u * L * 2.3 - uT * 2.3) * 0.12;
        float rag = 1.0 + 0.16 * sin(u * L * 1.7 + uT) * step(0.0, v);
        return uA + along * u + vec3(0.0, 1.0, 0.0) * (v * tall * 2.0 * rag + tall * 0.55 * open) + side * fold * open * min(1.0, 0.25 + L * 0.08);
      }
      void main() {
        vUv = uv;
        vec3 p = at(uv);
        vN = normalize(cross(at(uv + vec2(0.004, 0.0)) - p, at(uv + vec2(0.0, 0.004)) - p));
        vW = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uT; uniform float uK; uniform float uHot; uniform sampler2D tBack; uniform vec2 uRes; varying vec3 vW; varying vec2 vUv; varying vec3 vN;
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vW);
        if (dot(n, view) < 0.0) n = -n;
        vec3 r = reflect(-view, n);
        // (what it shows in itself: grass below and sky above, run together in bands as liquid glass does)
        float h = r.y + 0.3 * sin(n.x * 7.0 + n.z * 5.0 + uT * 0.6) + 0.18 * sin(r.x * 11.0 - uT);
        vec3 env = mix(vec3(0.08, 0.62, 0.25), vec3(0.4, 0.72, 1.0), smoothstep(-0.25, 0.3, h));
        env = mix(env, vec3(0.95, 0.98, 1.0), smoothstep(0.55, 0.9, h));
        env = mix(env, vec3(1.0, 0.62, 0.8), 0.45 * smoothstep(0.5, 1.0, sin(dot(n, vec3(5.0, 3.0, 7.0)) + uT * 0.7)));
        env = mix(env, vec3(0.02, 0.1, 0.12), 0.55 * smoothstep(0.6, 1.0, sin(h * 9.0 + n.z * 4.0)));
        float fres = pow(1.0 - abs(dot(n, view)), 2.0), streak = smoothstep(0.9, 1.0, sin(r.y * 15.0 + r.x * 9.0 + uT * 0.5));
        // (and what is behind it is seen through it, bent by its folds, its colours parted a little)
        vec2 suv = gl_FragCoord.xy / uRes, bend = (viewMatrix * vec4(n, 0.0)).xy * vec2(-0.09, -0.09 * uRes.x / uRes.y);
        vec3 thru = vec3(texture2D(tBack, clamp(suv + bend * 1.12, 0.002, 0.998)).r, texture2D(tBack, clamp(suv + bend, 0.002, 0.998)).g, texture2D(tBack, clamp(suv + bend * 0.88, 0.002, 0.998)).b);
        vec3 col = thru * vec3(0.82, 1.0, 0.97) * (1.0 - 0.45 * fres) + env * (0.16 + 0.6 * fres) + vec3(1.0) * streak * 0.55 + vec3(0.6, 1.0, 0.9) * uHot * 0.3;
        float edge = smoothstep(0.0, 0.04, vUv.x) * (1.0 - smoothstep(0.93, 1.0, vUv.x)) * smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        gl_FragColor = vec4(col, uK * edge);
      }`,
  }));
  cloth.frustumCulled = false; cloth.visible = false;
  const glassScene = new THREE.Scene(); glassScene.add(cloth);
  const glass = { scene: glassScene, uniforms: cloth.material.uniforms, get on() { return cloth.visible; } };
  // The cracks it leaves in the air: straight white lines out from where it hung, joined across like a web. They stay
  // where they are in the world, and fade.
  const CRACKS = 1800, stripGeo = new THREE.BufferGeometry(), cm = new THREE.Matrix4(), cx = V(), cy = V(), cz = V();
  stripGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1, 0, -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1], 3));
  stripGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  stripGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const cracks = new THREE.InstancedMesh(stripGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } },
    vertexShader: 'varying float vX; void main() { vX = uv.x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uK; varying float vX; void main() { float f = clamp(1.0 - abs(vX * 2.0 - 1.0), 0.0, 1.0); gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * (pow(f, 3.0) * 1.6 + f * 0.3) * uK, 1.0); }',
  }), CRACKS);
  cracks.frustumCulled = false; cracks.visible = false; cracks.count = 0; cracks.renderOrder = 10; scene.add(cracks);
  /**
   * The cracks of a pane struck at one point: they lie in the pane (a, b its ends along the ground, `tall` its height),
   * run out from where it was struck to its edges, and are joined across. Laid down from the middle outward, so that
   * showing more of them, in order, is the cracks spreading.
   */
  function crackPane(a, b, tall, lift) {
    const along = V().copy(b).sub(a), L = along.length() || 1, o = { u: 0.12 + 0.2 * Math.random(), v: 0.35 + 0.3 * Math.random() }, SP = 15, ST = 6, grid = [];
    const at = (u, v) => V().copy(a).addScaledVector(along, u).add(V(0, lift + (v - 0.5) * tall * 2, 0));
    for (let i = 0; i < SP; i++) {
      const g = ((i + Math.random() * 0.6) / SP) * 6.283, cu = Math.cos(g) / L, cv = Math.sin(g) / (tall * 2);
      // (how far this one runs before it meets an edge of the pane)
      let far = 1e9; if (cu > 0) far = Math.min(far, (1 - o.u) / cu); else if (cu < 0) far = Math.min(far, -o.u / cu); if (cv > 0) far = Math.min(far, (1 - o.v) / cv); else if (cv < 0) far = Math.min(far, -o.v / cv);
      const pts = [];
      for (let j = 0; j <= ST; j++) { const f = far * (j / ST) ** 1.25, k = j && j < ST ? 0.06 * far : 0; pts.push(at(o.u + cu * f + (rnd(k) * 0.4) / L, o.v + cv * f + (rnd(k) * 0.4) / (tall * 2))); }
      grid.push(pts);
    }
    let n = 0;
    const seg = (p, q, w) => { if (n >= CRACKS) return; cz.copy(q).sub(p); cx.crossVectors(cz, UP); if (cx.lengthSq() < 1e-6) cx.set(1, 0, 0); cx.normalize().multiplyScalar(w); cy.crossVectors(cx, cz).normalize().multiplyScalar(w); cracks.setMatrixAt(n++, cm.makeBasis(cx, cy, cz).setPosition(p)); };
    for (let j = 0; j < ST; j++) for (let i = 0; i < SP; i++) { seg(grid[i][j], grid[i][j + 1], 0.05 - 0.005 * j); if (j && Math.random() < 0.75) seg(grid[i][j], grid[(i + 1) % SP][j + (Math.random() < 0.25 && j < ST - 1 ? 1 : 0)], 0.03); }
    cracks.instanceMatrix.needsUpdate = true; cracks.count = 0;
    return n;
  }
  function crackAt(centres, R, more = false) {
    let n = more ? cracks.count : 0;
    const seg = (a, b, w = 0.02) => {
      if (n >= CRACKS) return;
      cz.copy(b).sub(a); cx.crossVectors(cz, UP); if (cx.lengthSq() < 1e-6) cx.set(1, 0, 0);
      cx.normalize().multiplyScalar(w); cy.crossVectors(cx, cz).normalize().multiplyScalar(w);
      cracks.setMatrixAt(n++, cm.makeBasis(cx, cy, cz).setPosition(a));
    };
    for (const c of centres) {
      const spokes = [];
      for (let i = 0; i < 9; i++) {
        const g = (i + Math.random() * 0.7) / 9 * 6.283, tilt = rnd(1.2), d = V(Math.cos(g) * Math.cos(tilt), Math.sin(tilt) * 0.8 + 0.15, Math.sin(g) * Math.cos(tilt)).normalize();
        const pts = [c.clone()], far = R * (1.1 + 1.6 * Math.random());
        for (let j = 1; j <= 4; j++) pts.push(c.clone().addScaledVector(d, far * (j / 4) ** 1.3).add(V(rnd(far * 0.07), rnd(far * 0.07), rnd(far * 0.07))));
        for (let j = 0; j < 4; j++) seg(pts[j], pts[j + 1], 0.036 - 0.006 * j);
        spokes.push(pts);
      }
      for (let i = 0; i < 9; i++) for (let j = 1; j <= 3; j++) if (Math.random() < 0.8) seg(spokes[i][j], spokes[(i + 1) % 9][j + (Math.random() < 0.3 && j < 3 ? 1 : 0)]);
    }
    cracks.count = n; cracks.instanceMatrix.needsUpdate = true;
  }
  function skyTake() {
    const fl = Math.hypot(dir.x, dir.z) || 1, left = tmp2.crossVectors(UP, dir).normalize();
    sky.anchor.copy(tip).addScaledVector(tmp.set(dir.x / fl, 0, dir.z / fl), 2.2).addScaledVector(left, 1.2);
    sky.anchor.y = Math.max(sky.anchor.y, floorAt(sky.anchor.x, sky.anchor.z) + 1.3);
    sky.stored = 0; sky.age = 0;
  }
  /** Let go: the staff strikes the sheet. It cracks across its face from where it was struck; and a moment after, it breaks. */
  function skyStrike() {
    const L = sheet.a.distanceTo(sheet.b), tall = L < 0.5 ? 0.6 : Math.min(7, 3.2 + 0.16 * L);
    sky.lines = crackPane(sheet.a, sheet.b, tall * 0.9, tall * 0.55); cracks.visible = true; cracks.material.uniforms.uK.value = 1.5;
    sky.strike = 0; sky.bang = 9;
    fx.spawn({ kind: 6, x: sheet.a.x, y: sheet.a.y, z: sheet.a.z, life: 0.2, size: [0.6, 3], colour: [0.85, 1, 1], alpha: 0.9 });
    freeze(0.05, true);
    return 1.6;
  }
  function skyBreak() {
    const a = sheet.a, b = sheet.b, L = a.distanceTo(b), boost = 1 + 0.35 * sky.stored, n = Math.max(2, Math.ceil(L / 2.4));
    const R = clamp(2.4 + 0.3 * L, 2.4, 9) * Math.sqrt(boost), power = (2.1 + 0.07 * L) * boost, centres = [];
    const face = V(-(b.z - a.z), 0, b.x - a.x); if (face.lengthSq() < 1e-4) face.set(dir.x, 0, dir.z); face.normalize(); if (face.dot(dir) < 0) face.negate();
    for (let i = 0; i <= n; i++) {
      const p = tmp.copy(a).lerp(b, i / n); p.y = Math.max(p.y, floorAt(p.x, p.z) + 0.8) + 1.2;
      if (i % 2 === 0 || n < 4) centres.push(p.clone());
      ruin?.blast(p, R, power); ruin?.flatten?.(p, R * 1.2);
      // (the pieces of it: thrown out from where it hung, the way it was faced, and falling)
      for (let q = 0; q < 46; q++) { const g = Math.random() * 6.283, u = Math.random() * 2 - 1, w = Math.sqrt(1 - u * u), sp = (6 + 22 * Math.random()) * Math.sqrt(boost); fx.spawn({ kind: q % 3 ? 3 : 1, x: p.x + rnd(R * 0.4), y: p.y + rnd(R * 0.5), z: p.z + rnd(R * 0.4), vx: Math.cos(g) * w * sp * 0.6 + face.x * sp, vy: u * sp * 0.6 + 3, vz: Math.sin(g) * w * sp * 0.6 + face.z * sp, life: 0.6 + 1.1 * Math.random(), size: [0.26, 0.05], colour: pick(PALE), drag: 0.9, grav: -7 }); }
      fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.24, size: [R * 0.4, R * 1.2], colour: [0.75, 0.95, 1], alpha: 0.16 });
    }
    // (and the ground under it is scored where it stood)
    const ga = world.ground(a.x, a.z), gb = world.ground(b.x, b.z);
    if (world.digs && L > 2 && ga > world.water && gb > world.water) { world.gash([[a.x, a.z], [b.x, b.z]], 0.6 + 0.04 * L, 0.5 + 0.25 * boost); for (let i = 1; i < n; i += 2) { const p = tmp.copy(a).lerp(b, i / n); ruin?.heave?.(p.x, p.z, 1.3, { sods: 2, clods: 5, power: 0.7 }); } }
    sky.mid.copy(a).lerp(b, 0.5); sky.bang = 0; sky.bangS = clamp(0.5 + L / 30, 0.5, 1.4) * Math.sqrt(boost);
    ringOut(sky.mid, 40 + 2 * L, 0.5 + 0.3 * Math.min(1, L / 20)); white = Math.max(white, 0.08); freeze(0.09, false);
    shakeTrees(sky.mid, 20 + L, 1);
    // (and the break does not stay where the sheet hung: it runs on through the air before it, the way it was faced,
    // as a front as long as the sheet was, and breaks what stands there)
    // (it is not a wave that rolls: it is one blow, there almost at once, and what it meets is thrown from the sheet)
    sky.wave = { a: a.clone(), b: b.clone(), n: face, far: 0, next: R * 0.8, range: Math.min(42, 14 + 0.9 * L) * Math.sqrt(boost), R, power: power * 1.25, L, rows: 0, last: [sky.mid.x, sky.mid.z] };
    sky.stored = 0;
    return 1.4;
  }
  function skyStep(dt, realDt) {
    crack.k = 0; sheet.k = 0;
    const w = sky.wave;
    if (w) {
      w.far += 150 * dt;
      while (w.far >= w.next && w.next <= w.range) {
        const fade = 1 - 0.55 * (w.next / w.range), m = Math.max(1, Math.ceil(w.L / (w.R * 1.3))), centres = [];
        for (let i = 0; i <= m; i++) {
          const p = tmp.copy(w.a).lerp(w.b, m ? i / m : 0.5).addScaledVector(w.n, w.next); p.y = Math.max(p.y, floorAt(p.x, p.z) + 1.4);
          // (struck from behind, so that it goes the way the blow goes)
          ruin?.blast(tmp2.copy(p).addScaledVector(w.n, -w.R * 0.6), w.R * 1.6, w.power * fade); ruin?.flatten?.(p, w.R * 1.2);
          if ((i + w.rows) % 2 === 0) centres.push(p.clone());
          for (let q = 0; q < 14; q++) fx.spawn({ kind: q % 3 ? 3 : 1, x: p.x + rnd(w.R * 0.5), y: p.y + rnd(w.R * 0.6), z: p.z + rnd(w.R * 0.5), vx: w.n.x * 14 + rnd(8), vy: 2 + rnd(8), vz: w.n.z * 14 + rnd(8), life: 0.5 + 0.8 * Math.random(), size: [0.22, 0.05], colour: pick(PALE), drag: 0.9, grav: -7 });
          fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.16, size: [w.R * 0.3, w.R * 1.1], colour: [0.75, 0.95, 1], alpha: 0.14 });
        }
        const mx = (w.a.x + w.b.x) / 2 + w.n.x * w.next, mz = (w.a.z + w.b.z) / 2 + w.n.z * w.next;
        if (world.digs && world.ground(mx, mz) > world.water && world.ground(w.last[0], w.last[1]) > world.water) world.gash([w.last, [mx, mz]], 0.5, 0.4 * fade);
        w.last = [mx, mz]; w.rows++; w.next += w.R * 1.25;
        shake = Math.max(shake, 0.5 * fade * near(tmp));
      }
      const u = clamp(w.far / w.range);
      U.uGust.value.set(w.n.x, w.n.z, 5 * (1 - u), 0);
      if (w.far > w.range + 2) { sky.wave = null; U.uGust.value.set(0, 0, 0, 0); }
    }
    const held = sky.hold > 0;
    // (struck and not yet broken: it hangs there a sixth of a second while the cracks run across it)
    if (sky.strike >= 0) {
      sky.strike += realDt; sky.k = 1; pace = Math.min(pace, 0.12);
      cracks.count = Math.ceil(sky.lines * clamp(sky.strike / 0.13)); cracks.visible = true; cracks.material.uniforms.uK.value = 1.5;
      shake = Math.max(shake, 0.25);
      if (sky.strike >= 0.17) { sky.strike = -1; cracks.count = sky.lines; skyBreak(); cool = 1.0; }
    }
    sky.k += ((held ? 1 : 0) - sky.k) * Math.min(1, realDt * (held ? 6 : 22)); sky.age += realDt;
    if (held) {
      // (it is not drawn out for ever: past its longest, the far end of it comes after them)
      const far = tip.distanceTo(sky.anchor);
      if (far > LONGEST) sky.anchor.lerp(tip, 1 - LONGEST / far);
      sheet.a.copy(tip); sheet.b.copy(sky.anchor); sky.far = Math.min(far, LONGEST);
      const n = (6 + 1.5 * sky.far + 30 * sky.stored) * realDt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const u = Math.random(), p = tmp.copy(sheet.a).lerp(sheet.b, u); fx.spawn({ kind: 3, x: p.x + rnd(0.6), y: p.y + rnd(1 + 2 * u), z: p.z + rnd(0.6), vx: rnd(0.3), vy: rnd(0.3), vz: rnd(0.3), life: 0.35 + 0.3 * Math.random(), size: [0.1, 0.02], colour: pick(PALE) }); }
      lit(tip, 9 + sky.far * 0.5, [1.2, 2.0, 1.9], 0.5 + 0.12 * sky.stored);
    }
    const cu = cloth.material.uniforms;
    cloth.visible = sky.k > 0.01;
    if (cloth.visible) { cu.uA.value.copy(sheet.a); cu.uB.value.copy(sheet.b); cu.uT.value = sky.age; cu.uK.value = sky.k; cu.uHot.value = Math.min(1, sky.stored / 3); }
    if (sky.bang < 2.4) {
      sky.bang += dt;
      cracks.material.uniforms.uK.value = sky.bang < 0.12 ? 1.4 : Math.max(0, 1 - (sky.bang - 0.12) / 2.2) ** 1.5;
      if (sky.bang >= 2.4) cracks.visible = false;
      if (sky.bang < 0.7) { const u = sky.bang / 0.7; lit(sky.mid, 70, [2.2, 2.8, 3.4], (1 - u) ** 2 * sky.bangS); shake = Math.max(shake, 1.1 * sky.bangS * (1 - u) * near(sky.mid)); Object.assign(warps[1], { r: (5 + 9 * sky.bangS) * (0.3 + u), k: -1.0 * (1 - u) ** 2 }); warps[1].p.copy(sky.mid); }
    }
  }

  // --- circles of light, and a beam from each ---
  // A touch of the button opens one circle at the staff and looses it. Held, the view stands still and the look
  // moves a brush over it instead: wherever the brush goes it leaves circles standing in the air. Let go, and every
  // one of them sends a beam to where the brush then is: each leaves its circle square to it, and bends to its mark.
  // (The other spell of the two has no brush: its circles open of themselves all about, and the view is free.)
  for (const r of rays) r.mesh.visible = false;
  const MOST = 48, LINKS = 8, STEP = 0.13, BEAT = 0.125, OUT = 8, RINGS = MOST + 2, ray = { hold: 0, open: 0, cloud: false, paint: false, phase: 'idle', fx: -1, tapped: false, bx: 0, by: 0, lx: 0, ly: 0, circles: [], shots: [], live: [], tick: 0, to: V(), t: 0 }, m4 = new THREE.Matrix4(), bx = V(), by = V(), bz = V(), brushDir = V();
  const ringK = new THREE.InstancedBufferAttribute(new Float32Array(RINGS), 1), ringG = new THREE.InstancedBufferAttribute(new Float32Array(RINGS), 1), ringGeo = new THREE.PlaneGeometry(1, 1);
  ringGeo.setAttribute('aK', ringK); ringGeo.setAttribute('aG', ringG);
  const rings = new THREE.InstancedMesh(ringGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: /* glsl */ `attribute float aK; attribute float aG; varying vec2 vP; varying float vK; varying float vG; void main() { vP = (uv - 0.5) * 2.0; vK = aK; vG = aG; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uT; varying vec2 vP; varying float vK; varying float vG;
      float star5(vec2 p, float r, float rf) { const vec2 k1 = vec2(0.809016994, -0.587785252); const vec2 k2 = vec2(-0.809016994, -0.587785252); p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= r; vec2 ba = rf * vec2(0.587785252, 0.809016994) - vec2(0.0, 1.0); float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r); return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y); }
      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        float ang = atan(vP.y, vP.x) / 6.2832 + 0.5;
        // (a thin ring drawn round from one point; within it a broad band of light; and at the heart a star, that swells into its place)
        float sweep = 1.0 - smoothstep(vG * 1.3 - 0.06, vG * 1.3, ang), head = exp(-pow((ang - vG * 1.3) * 22.0, 2.0)) * step(vG, 0.8);
        float thin = (1.0 - smoothstep(0.0, 0.028, abs(r - 0.95))) * sweep + (1.0 - smoothstep(0.0, 0.022, abs(r - 0.66))) * smoothstep(0.2, 0.7, vG);
        float band = (1.0 - smoothstep(0.012, 0.03, abs(fract(ang * 12.0) - 0.5) * r * 0.52)) * step(0.74, r) * step(r, 0.88) * smoothstep(0.4, 0.9, vG);
        float grow = smoothstep(0.35, 1.0, vG), star = 1.0 - smoothstep(-0.02, 0.02, r - mix(0.46, 0.2, abs(fract(ang * 6.0) - 0.5) * 2.0) * grow);
        float birth = (1.0 - vG) * (1.0 - vG) * exp(-r * r * 3.0) * 2.2 + head * (1.0 - smoothstep(0.0, 0.08, abs(r - 0.95))) * 2.0;
        float a = thin + band + star * grow * 1.2 + birth + 0.12 * (1.0 - smoothstep(0.0, 0.95, r)) * vG;
        gl_FragColor = vec4(mix(vec3(0.72, 0.6, 1.0), vec3(1.0), clamp(a, 0.0, 1.0)) * a * vK * 1.35, 1.0);
      }`,
  }), RINGS);
  rings.frustumCulled = false; rings.count = 0; rings.renderOrder = 11; scene.add(rings);
  const BOLTS = MOST * LINKS, boltGeo = new THREE.BufferGeometry(), boltFade = new THREE.InstancedBufferAttribute(new Float32Array(BOLTS), 1), boltHead = new THREE.InstancedBufferAttribute(new Float32Array(BOLTS), 1);
  boltGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1, 0, -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1], 3));
  boltGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  boltGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); boltGeo.setAttribute('aFade', boltFade); boltGeo.setAttribute('aHead', boltHead);
  const bolts = new THREE.InstancedMesh(boltGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: /* glsl */ `attribute float aFade; attribute float aHead; varying vec2 vU; varying float vF; varying float vH; void main() { vU = uv; vF = aFade; vH = aHead; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uT; varying vec2 vU; varying float vF; varying float vH;
      void main() {
        if (vU.y > vH) discard;
        // (a broad white core in a violet sheath, swollen at its running head)
        float swell = 1.0 + 2.0 * smoothstep(vH - 0.2, vH, vU.y) * step(vH, 0.999);
        float f = clamp(1.0 - abs(vU.x * 2.0 - 1.0) / min(1.0, 0.42 * swell), 0.0, 1.0), core = pow(f, 3.0);
        gl_FragColor = vec4(mix(vec3(0.5, 0.25, 1.0), vec3(1.0, 0.97, 1.0), core) * (pow(f, 1.6) * 1.0 + core * 3.2) * vF, 1.0);
      }`,
  }), BOLTS);
  bolts.frustumCulled = false; bolts.count = 0; bolts.renderOrder = 11; scene.add(bolts);
  const circle = (p, size) => {
    ray.circles.push({ p, age: 0, out: 0, size, turn: Math.random() < 0.5 ? 1 : -1 });
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.14, size: [size * 0.4, size * 2.2], colour: [0.8, 0.7, 1], alpha: 0.5 });
    for (let q = 0; q < 5; q++) fx.spawn({ kind: 3, x: p.x, y: p.y, z: p.z, vx: rnd(2.5), vy: rnd(2.5), vz: rnd(2.5), life: 0.3 + 0.25 * Math.random(), size: [0.08, 0.02], colour: [0.9, 0.85, 1], drag: 2 });
  };
  /** The way the brush points: the way that is looked, turned by how far the brush has been moved over the view. */
  const brushAt = () => { const right = tmp3.crossVectors(dir, UP).normalize(), up2 = tmp2.crossVectors(right, dir).normalize(); return brushDir.copy(dir).addScaledVector(right, Math.tan(ray.bx)).addScaledVector(up2, -Math.tan(ray.by)).normalize(); };
  const rayFirst = () => { circle(V().copy(tip).addScaledVector(dir, 0.45), 0.2); ray.circles[0].staff = true; };
  function rayGrow(realDt) {
    if (!ray.circles.length && !ray.shots.length) { circle(V().copy(tip).addScaledVector(dir, 0.45), 0.2); ray.circles[0].staff = true; ray.tick = 0; if (ray.cloud) ray.bx = ray.by = ray.lx = ray.ly = 0; }
    // (the other way of it: they are not painted, but open of themselves all about the air ahead, faster and faster)
    if (ray.cloud) {
      const want = Math.min(MOST, 1 + Math.floor(12 * ray.hold * ray.hold)), right = tmp3.crossVectors(dir, UP).normalize();
      while (ray.circles.length < want) { const p = V().copy(eye).addScaledVector(dir, 4.5 + 4 * Math.random()).addScaledVector(right, rnd(1) * 9).addScaledVector(UP, -1 + 6 * Math.random()); p.y = Math.max(p.y, floorAt(p.x, p.z) + 0.5); circle(p, 0.4 + 0.25 * Math.random()); }
      return;
    }
    // (painted: they come at their own pace, one every eighth of a second, wherever the brush then is; so a quick hand
    // sets them far apart and a slow one close. None where the brush has not left the last.)
    ray.tick += realDt;
    if (ray.tick >= BEAT && ray.circles.length < MOST && Math.hypot(ray.bx - ray.lx, ray.by - ray.ly) >= STEP * 0.45) {
      ray.tick = 0; ray.lx = ray.bx; ray.ly = ray.by;
      const d = brushAt();
      circle(V().copy(eye).addScaledVector(d, OUT), 0.56 + 0.16 * Math.random());
    }
  }
  const aimed = (out) => out.copy(eye).addScaledVector(ray.cloud || !ray.paint ? dir : brushAt(), aimAt.none ? 90 : Math.min(Math.max(aimAt.dist + 0.4, 3), 120));
  function rayLoose() {
    if (!ray.circles.length) rayGrow(0);
    // (painted, they go to what was looked at when the view was stopped; the others, to what is looked at now)
    const to = ray.cloud ? aimed(ray.to) : ray.to, n = ray.circles.length, spread = Math.min(1.6, 0.25 * Math.sqrt(n)), mid = tmp2.set(0, 0, 0);
    for (const c of ray.circles) mid.add(c.p); mid.divideScalar(n);
    const centre = mid.clone();
    ray.circles.forEach((c, i) => ray.shots.push({ c, wait: (n >= 10 ? 0.16 : 0) + i * Math.min(0.045, 1.5 / n), to: to.clone().add(tmp.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(i ? spread : 0)), centre }));
    // (many of them: the instant, three beats of it: page.js `zol`)
    if (n >= 10) { ray.fx = 0; inkAt.copy(to); }
    ray.paint = false;
    return 0.6 + 0.02 * n;
  }
  function rayStep(dt, realDt) {
    ray.t += realDt; rings.material.uniforms.uT.value = ray.t; bolts.material.uniforms.uT.value = ray.t;
    ray.paint = ray.phase !== 'idle';
    if (ray.fx >= 0) { ray.fx += realDt; if (ray.fx < 0.15) pace = 0; if (ray.fx > 0.24) ray.fx = -1; }
    // (the view stopped: the world all but stops with it, as it does for the Cleave)
    if (ray.paint) { pace = Math.min(pace, 0.03); wantFov = Math.max(wantFov, 4); if (wantDark < 0.22) { wantDark = 0.22; tint[0] = 0.16; tint[1] = 0.08; tint[2] = 0.4; tint[3] = 0.3; } lit(tip, 9, [1.8, 1.6, 2.6], 0.5); }
    if (ray.phase === 'draw' || (ray.cloud && ray.hold > 0)) {
      rayGrow(realDt); if (ray.cloud) aimed(ray.to); lit(tip, 8 + 0.2 * ray.circles.length, [1.8, 1.6, 2.6], 0.3 + 0.02 * ray.circles.length);
    }
    // (loosed: each in its turn)
    for (let k = ray.shots.length - 1; k >= 0; k--) {
      const sh = ray.shots[k]; sh.wait -= dt;
      if (sh.wait > 0) continue;
      const from = sh.c.p, far = from.distanceTo(sh.to), d = tmp.copy(sh.to).sub(from).normalize();
      ruin?.blast(sh.to, 2.4, 1.7); if (ruin?.touches(tmp2.copy(sh.to).addScaledVector(d, 1.8), 0.9)) ruin.blast(tmp2, 2.2, 1.3);
      const gy = world.ground(sh.to.x, sh.to.z);
      if (Math.abs(sh.to.y - gy) < 0.8 && gy > world.water && Math.random() < 0.3) world.mark(sh.to.x, sh.to.z, 1.1, 0, 0.8);
      sparks(sh.to, 18, 14, [[0.85, 0.8, 1], [1, 1, 1], [0.55, 0.45, 1]], 0.6);
      fx.spawn({ kind: 6, x: sh.to.x, y: sh.to.y, z: sh.to.z, life: 0.16, size: [0.8, 4], colour: [0.85, 0.8, 1], alpha: 0.6 });
      fx.spawn({ kind: 6, x: from.x, y: from.y, z: from.z, life: 0.12, size: [0.5, 1.8], colour: [0.9, 0.85, 1], alpha: 0.7 });
      // (its way: straight out of the circle a little, any way but at its mark; a sharp hook round; then straight to its mark)
      const toD = bz.copy(sh.to).sub(from).normalize(), side = bx.crossVectors(toD, UP).normalize(), up2 = by.crossVectors(side, toD).normalize();
      const g = Math.random() * 6.283, rise = Math.min(far * 0.4, 1.4 + 2.8 * Math.random()), h = 0.5 + 0.9 * Math.random();
      const launch = V().copy(side).multiplyScalar(Math.cos(g)).addScaledVector(up2, Math.abs(Math.sin(g)) * 0.9 + 0.3).addScaledVector(toD, 0.2).normalize();
      const hook = V().crossVectors(launch, toD).normalize().multiplyScalar(Math.random() < 0.5 ? 1 : -1).addScaledVector(toD, 0.5).normalize();
      const k1 = V().copy(from).addScaledVector(launch, rise), ctl = V().copy(k1).addScaledVector(launch, 0.9 * h).addScaledVector(hook, 0.4 * h), k2 = V().copy(k1).addScaledVector(hook, 1.2 * h).addScaledVector(launch, -0.2 * h);
      const bez = (u) => V().copy(k1).multiplyScalar((1 - u) * (1 - u)).addScaledVector(ctl, 2 * (1 - u) * u).addScaledVector(k2, u * u);
      const pts = [from.clone(), k1, bez(0.33), bez(0.66), k2];
      for (let i = 1; i <= LINKS - 4; i++) pts.push(V().copy(k2).lerp(sh.to, i / (LINKS - 4)));
      ray.live.push({ pts, t: 0 }); if (ray.live.length > MOST) ray.live.shift();
      sh.c.out = 1e-4;
      white = Math.max(white, 0.03); kickNow = Math.max(kickNow, 0.3);
      shake = Math.max(shake, 0.2 * near(sh.to) + 0.04);
      ray.shots.splice(k, 1);
    }
    // (the circles: each draws itself in, turning as it comes, faces the way that is looked, and is gone a little after it has loosed)
    const idle = ray.phase === 'idle' && ray.hold <= 0 && !ray.shots.length;
    let n = 0;
    for (let k = ray.circles.length - 1; k >= 0; k--) {
      const c = ray.circles[k]; c.age += realDt;
      // (the one at the staff's head goes with it until it has loosed)
      if (c.staff && c.out <= 0) c.p.copy(tip).addScaledVector(dir, 0.45);
      if (c.out > 0 || idle) c.out += dt;
      if (c.out > 0.3) { ray.circles.splice(k, 1); continue; }
      const g = Math.min(1, c.age / 0.3), ease = 1 - (1 - g) ** 3, sz = c.size * (0.25 + 0.75 * ease + 0.22 * Math.sin(g * Math.PI)) * (1 + 0.5 * (c.out / 0.3)) * 2;
      const spin = c.turn * ((1 - ease) * 2.6 + c.age * 0.35), cs = Math.cos(spin), sn = Math.sin(spin);
      bz.copy(ray.cloud ? tmp3.copy(ray.to).sub(c.p).normalize() : dir); bx.crossVectors(bz, UP).normalize(); by.crossVectors(bx, bz).normalize();
      tmp.copy(bx).multiplyScalar(cs).addScaledVector(by, sn).multiplyScalar(sz); tmp2.copy(by).multiplyScalar(cs).addScaledVector(bx, -sn).multiplyScalar(sz);
      m4.makeBasis(tmp, tmp2, bz).setPosition(c.p);
      rings.setMatrixAt(n, m4); ringK.array[n] = (0.4 + 0.6 * g) * (1 - c.out / 0.3); ringG.array[n] = g; n++;
    }
    // (while the view is stopped: the brush, a small bright ring; and the mark all of them will go to, a ring that breathes)
    if (ray.paint && n <= MOST) {
      bz.copy(dir); bx.crossVectors(bz, UP).normalize(); by.crossVectors(bx, bz).normalize();
      const far = eye.distanceTo(ray.to), ms = far * (0.035 + 0.008 * Math.sin(ray.t * 7));
      m4.makeBasis(tmp.copy(bx).multiplyScalar(ms), tmp2.copy(by).multiplyScalar(ms), bz).setPosition(ray.to); rings.setMatrixAt(n, m4); ringK.array[n] = 0.9; ringG.array[n] = 1; n++;
    }
    rings.count = n; rings.visible = n > 0;
    if (n) { rings.instanceMatrix.needsUpdate = true; ringK.needsUpdate = true; ringG.needsUpdate = true; }
    // (the beams: each runs its bent way in a twelfth of a second, and thins and is gone in a third)
    n = 0;
    for (let k = ray.live.length - 1; k >= 0; k--) {
      const bm = ray.live[k]; bm.t += dt;
      const u = bm.t / 0.34;
      if (u >= 1) { ray.live.splice(k, 1); continue; }
      const w = 0.36 * (1 - u) ** 1.3 + 0.04, head = Math.min(1, bm.t / 0.08) * LINKS, fade = (1 - u) ** 0.7;
      for (let i = 0; i < LINKS && n < BOLTS; i++) {
        if (head <= i) break;
        bz.copy(bm.pts[i + 1]).sub(bm.pts[i]);
        tmp.crossVectors(bz, UP).normalize().multiplyScalar(w); tmp2.crossVectors(tmp, bz).normalize().multiplyScalar(w);
        m4.makeBasis(tmp, tmp2, bz).setPosition(bm.pts[i]);
        bolts.setMatrixAt(n, m4); boltFade.array[n] = fade; boltHead.array[n] = Math.min(1, head - i); n++;
      }
      if (k % 6 === 0) lit(bm.pts[LINKS], 22, [2.0, 1.8, 3.0], 1 - u);
    }
    bolts.count = n; bolts.visible = n > 0;
    if (n) { bolts.instanceMatrix.needsUpdate = true; boltFade.needsUpdate = true; boltHead.needsUpdate = true; }
  }
  // --- shots of raw force ---
  // Nothing clever: force gathered and let go. A cannon of it, held open for a second, that bores through whatever
  // it crosses; a single shot from the staff's head, the greater the longer it is gathered, and past all sense if it
  // is gathered to the end; a scatter of small ones. And another state to be in, in which all of these are red, and
  // more than half as strong again.
  const AZURES = [[0.4, 0.8, 1], [1, 1, 1], [0.15, 0.45, 1]], CRIMS = [[1, 0.1, 0.08], [1, 0.5, 0.3], [0.5, 0, 0.02], [1, 0.9, 0.8]];
  const HUES = [
    { core: [0.92, 1, 1], rim: [0.25, 1.1, 3.2], cols: AZURES, glow: [0.35, 0.75, 1], lamp: [0.8, 1.8, 3.2], a: [0.1, 0.5, 1.9], b: [1.2, 2.4, 3.4], bore: [0.2, 0.75, 1.6], smoke: [0.16, 0.2, 0.3] },
    { core: [1, 0.92, 0.85], rim: [3.4, 0.12, 0.08], cols: CRIMS, glow: [1, 0.15, 0.1], lamp: [3.2, 0.4, 0.3], a: [1.9, 0.05, 0.05], b: [3.4, 1.0, 0.6], bore: [1.7, 0.1, 0.06], smoke: [0.3, 0.08, 0.08] },
  ];
  const ki = { demon: false, since: 9, hold: 0, shot: null, pellets: [], boreHold: 0, bore: null, burst: { t: 9, p: V(), R: 1 }, nuke: null };
  const hue = () => HUES[ki.demon ? 1 : 0], might = () => (ki.demon ? 1.6 : 1);
  const kiBall = ball(HUES[0].core, HUES[0].rim, 0), kiOrb = ball(HUES[0].core, HUES[0].rim, 0), kiHalo = halo(HUES[0].a, HUES[0].b, 1), kiOrbHalo = halo(HUES[0].a, HUES[0].b, 1), kiTail = createBeam(air);
  scene.add(kiTail.mesh);
  const paint = () => { const h = hue(); for (const m of [kiBall, kiOrb]) { m.material.uniforms.uCore.value.set(...h.core); m.material.uniforms.uRim.value.set(...h.rim); } for (const m of [kiHalo, kiOrbHalo]) { m.material.uniforms.uA.value.set(...h.a); m.material.uniforms.uB.value.set(...h.b); } };
  const boreGeo = new THREE.CylinderGeometry(1, 1, 1, 40, 30, true); boreGeo.rotateX(Math.PI / 2); boreGeo.translate(0, 0, 0.5);
  const boreOf = (outer) => {
    const m = new THREE.Mesh(boreGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { ...shared(), uCol: { value: V() }, uT: { value: 0 }, uK: { value: 0 }, uLen: { value: 1 }, uOuter: { value: outer } },
      vertexShader: /* glsl */ `
        uniform float uT; uniform float uLen; uniform float uOuter; varying vec3 vN; varying vec3 vW; varying float vZ; varying float vA;
        void main() {
          vec3 p = position; float z = p.z * uLen; vZ = z; vA = atan(p.y, p.x);
          // (it swells where it leaves the staff, and beats along its length; its sheath is wrung like a rope)
          // (narrow where it leaves the staff, and at its full width a few strides out)
          float sw = (1.0 + 0.06 * sin(z * 0.9 - uT * 26.0) + uOuter * 0.14 * sin(z * 0.3 - uT * 9.0 + vA * 3.0)) * mix(0.14, 1.0, smoothstep(0.0, 11.0, z));
          p.xy *= sw;
          vN = normalize(mat3(modelMatrix) * vec3(position.xy, 0.0)); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: AIR + /* glsl */ `
        uniform vec3 uCol; uniform float uT; uniform float uK; uniform float uOuter; varying vec3 vN; varying vec3 vW; varying float vZ; varying float vA;
        void main() {
          float face = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
          float tw = vA + vZ * 0.12 * uOuter;
          float n = aNoise3(vec3(cos(tw) * 2.0, sin(tw) * 2.0, vZ * 0.45 - uT * 14.0)) * 0.6 + aNoise3(vec3(cos(tw) * 5.0 + 3.0, sin(tw) * 5.0, vZ * 1.3 - uT * 30.0)) * 0.4;
          float core = pow(face, mix(2.6, 0.9, uOuter)), streak = smoothstep(0.5, 0.8, n), pulse = 0.5 + 0.5 * sin(vZ * 0.6 - uT * 40.0);
          vec3 c = mix(uCol, vec3(1.0), core * (1.0 - uOuter * 0.75)) * (core * (2.8 - 2.1 * uOuter) + streak * (0.45 + 0.9 * uOuter) + pulse * 0.25 * uOuter);
          // (seen along its length, as whoever casts it sees it, its skin is edge-on: so it has a body of its own light too; and a white heart)
          c += uCol * (0.45 + 0.8 * streak) * (1.0 - face);
          if (uOuter < -0.5) c = (vec3(1.0, 0.97, 0.95) * 1.6 + uCol * 0.8) * (0.8 + 0.4 * streak);
          gl_FragColor = vec4(c * uK * smoothstep(0.0, 0.6, vZ), 1.0);
        }`,
    }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 9; scene.add(m);
    return m;
  };
  const boreDir = V();
  const boreIn = boreOf(0), boreOut = boreOf(1), boreCore = boreOf(-1);
  const smoke = (p, n, wide) => { const h = hue(); for (let i = 0; i < n; i++) fx.spawn({ kind: 2, x: p.x + rnd(wide * 0.3), y: p.y + 0.4 + Math.random(), z: p.z + rnd(wide * 0.3), vx: rnd(4), vy: 2 + 3 * Math.random(), vz: rnd(4), life: 1.6 + Math.random(), size: [1, 2.5 + wide * 0.4], colour: h.smoke, alpha: 0.35, drag: 1.2 }); };
  function kiBurst(p, R, power, big) {
    const h = hue(), gy = world.ground(p.x, p.z);
    ruin?.blast(p, R, power); ruin?.flatten?.(p, R * 0.9);
    if (big) ruin?.erase?.(p, R * 0.42);
    if (world.digs && gy > world.water && p.y - gy < R * 0.35) { world.dig(p.x, p.z, R * 0.32, R * 0.13); ruin?.heave?.(p.x, p.z, R * 0.3, { sods: big ? 22 : 8, clods: big ? 48 : 16 }); }
    sparks(p, big ? 420 : 90 + R * 12, 22 + R * 1.6, h.cols, big ? 1.7 : 1.0);
    smoke(p, big ? 24 : 8, R);
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: big ? 0.45 : 0.24, size: [2, R * (big ? 2.6 : 1.5)], colour: h.glow, alpha: 0.85 });
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.12, size: [R * 0.4, R * 0.9], colour: [1, 1, 1], alpha: 0.8 });
    ringOut(p, 45 + R * 2.4, Math.min(1, 0.35 + R / 30)); white = Math.max(white, big ? 0.8 : 0.1 + R / 60); freeze(big ? 0.14 : 0.05, big, p);
    ki.burst.t = 0; ki.burst.p.copy(p); ki.burst.R = R;
    shakeTrees(p, R * 2.4, 1);
  }
  function kiStep(dt, realDt) {
    const h = hue(), m = might();
    // --- the other state ---
    ki.since += realDt;
    if (ki.demon) {
      const n = (ki.since < 1 ? 160 : 34) * realDt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const g = Math.random() * 6.283, o = 1.8 + 1.8 * Math.random(); fx.spawn({ kind: 1, x: eye.x + Math.cos(g) * o, y: eye.y - 1.6 + 0.6 * Math.random(), z: eye.z + Math.sin(g) * o, vx: rnd(0.5), vy: 2.5 + 3.5 * Math.random(), vz: rnd(0.5), life: 0.5 + 0.6 * Math.random(), size: [0.07, 0.02], colour: pick(CRIMS), drag: 0.6, grav: 1.5 }); }
      if (wantDark < 0.16) { wantDark = 0.16; tint[0] = 0.5; tint[1] = 0.02; tint[2] = 0.03; tint[3] = 0.3; }
      lit(eye, 9, [2.4, 0.3, 0.2], 0.35);
      if (ki.since < 0.6) shake = Math.max(shake, 0.5 * (1 - ki.since / 0.6));
    }
    // --- the cannon ---
    const bc = clamp(ki.boreHold / 1.4);
    if (ki.boreHold > 0 && !ki.bore) {
      const at = tmp.copy(tip).addScaledVector(dir, 0.4 + 0.3 * bc), r = 0.06 + 0.3 * bc;
      put(kiOrb, at, r, spin * 4); kiOrbHalo.visible = true; kiOrbHalo.position.copy(at); kiOrbHalo.scale.setScalar(r * 5); kiOrbHalo.material.uniforms.uSpin.value = -spin * 1.5;
      const n = (40 + 160 * bc) * realDt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const o = tmp2.set(rnd(1), rnd(1), rnd(1)).normalize().multiplyScalar(1.2 + 2.2 * Math.random()); fx.spawn({ kind: 1, x: at.x + o.x, y: at.y + o.y, z: at.z + o.z, vx: -o.x * 5, vy: -o.y * 5, vz: -o.z * 5, life: 0.2, size: [0.12, 0.02], colour: pick(h.cols) }); }
      lit(at, 10 + 14 * bc, h.lamp, 0.5 + bc); shake = Math.max(shake, 0.12 * bc); wantFov = Math.max(wantFov, -3 * bc);
    }
    const b = ki.bore;
    if (b) {
      b.t += dt;
      // (it goes from the staff's head to what is looked at, not beside it)
      const bd = boreDir.copy(eye).addScaledVector(dir, aimAt.none ? 150 : Math.max(aimAt.dist, 8)).sub(tip).normalize();
      const u = b.t / b.life, k = Math.min(1, b.t / 0.07) * (1 - clamp((u - 0.82) / 0.18)) ** 0.7, r = b.r * (0.25 + 0.75 * k);
      // (how far it goes: to the ground, if it is pointed at it, or out of sight)
      let len = 150; const end = tmp3;
      for (let s = 2; s <= 150; s += 2) { end.copy(tip).addScaledVector(bd, s); if (end.y <= floorAt(end.x, end.z)) { len = s; break; } }
      const grounded = len < 150;
      for (const [mesh, wide, kk] of [[boreIn, 1, 1], [boreOut, 1.75, 0.55], [boreCore, 0.36, 1]]) {
        mesh.visible = true; mesh.position.copy(tip); mesh.quaternion.setFromUnitVectors(FWD, bd); mesh.scale.set(r * wide, r * wide, len);
        const mu = mesh.material.uniforms; mu.uCol.value.set(...h.bore); mu.uT.value = spin; mu.uK.value = k * kk; mu.uLen.value = len;
      }
      // (whatever it crosses is gone; what stands beside it is shaken down)
      b.tick ^= 1;
      const gap = Math.max(2.4, r * 1.4);
      for (let s = 2.5 + (b.tick ? gap : 0); s < len; s += gap * 2) { const p = tmp.copy(tip).addScaledVector(bd, s); if (ruin?.erase?.(p, r + 0.4)) ruin.blast(p, r * 2.4, 0.9 * m); }
      if (grounded && (b.cut -= dt) <= 0) {
        b.cut = 0.07;
        ruin?.blast(end, r * 4, 2.2 * m); ruin?.flatten?.(end, r * 4);
        if (world.digs && world.ground(end.x, end.z) > world.water) { if (b.last && Math.hypot(end.x - b.last[0], end.z - b.last[1]) > 0.8) world.gash([b.last, [end.x, end.z]], r * 1.5, r * 0.9); else if (!b.last) world.dig(end.x, end.z, r * 2, r * 0.9); b.last = [end.x, end.z]; }
        sparks(end, 50, 26, h.cols, 0.8); smoke(end, 2, r * 3);
        fx.spawn({ kind: 6, x: end.x, y: end.y + 0.5, z: end.z, life: 0.14, size: [r * 2, r * 7], colour: h.glow, alpha: 0.7 });
      }
      // (rings of it run out along it, and the mouth of it glares)
      const n = 46 * realDt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const s = 2 + Math.random() * Math.min(len, 60), p = tmp.copy(tip).addScaledVector(bd, s), g = Math.random() * 6.283; tmp2.crossVectors(bd, UP).normalize(); const up2 = quat.setFromAxisAngle(bd, g) && tmp2.applyQuaternion(quat); fx.spawn({ kind: 1, x: p.x + up2.x * r * 1.5, y: p.y + up2.y * r * 1.5, z: p.z + up2.z * r * 1.5, vx: bd.x * 60, vy: bd.y * 60, vz: bd.z * 60, life: 0.16, size: [0.5, 0.05], colour: pick(h.cols) }); }
      fx.spawn({ kind: 6, x: tip.x + bd.x * 0.5, y: tip.y + bd.y * 0.5, z: tip.z + bd.z * 0.5, life: 0.06, size: [0.9, 0.9], colour: h.glow, alpha: 0.4 * k });
      lit(tip, 60, h.lamp, 1.6 * k); shake = Math.max(shake, 0.75 * k); wantFov = Math.max(wantFov, 7 * k);
      Object.assign(warps[0], { r: r * 4, k: -0.5 * k }); warps[0].p.copy(tip).addScaledVector(bd, 6);
      if (u >= 1) { ki.bore = null; boreIn.visible = boreOut.visible = boreCore.visible = false; }
    }
    // --- the shot ---
    const gc = clamp(ki.hold / 1.1), last = ki.hold >= 2.6;
    if (ki.hold > 0 && !ki.shot && !(ki.boreHold > 0)) {
      const beat = last ? 0.5 + 0.5 * Math.sin(spin * 34) : 0, r = (0.05 + 0.17 * gc + (last ? 0.12 + 0.04 * beat : 0)) * Math.sqrt(m), at = tmp.copy(tip).addScaledVector(dir, 0.35 + r);
      put(kiOrb, at, r, spin * (3 + 6 * gc)); kiOrbHalo.visible = true; kiOrbHalo.position.copy(at); kiOrbHalo.scale.setScalar(r * (4.2 + 1.5 * beat)); kiOrbHalo.material.uniforms.uSpin.value = spin * 2;
      const n = (30 + 90 * gc + (last ? 260 : 0)) * realDt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const o = tmp2.set(rnd(1), rnd(1), rnd(1)).normalize().multiplyScalar(0.8 + (last ? 3 : 1.2) * Math.random()); fx.spawn({ kind: last && Math.random() < 0.3 ? 3 : 1, x: at.x + o.x, y: at.y + o.y, z: at.z + o.z, vx: -o.x * 6, vy: -o.y * 6, vz: -o.z * 6, life: 0.16, size: [0.12, 0.02], colour: pick(h.cols) }); }
      lit(at, 8 + 12 * gc + (last ? 20 : 0), h.lamp, 0.4 + 0.8 * gc + (last ? 1 : 0));
      if (last) { shake = Math.max(shake, 0.22); wantFov = Math.max(wantFov, -5); if (wantDark < 0.3) { wantDark = 0.3; tint[0] = ki.demon ? 0.5 : 0.05; tint[1] = ki.demon ? 0.02 : 0.2; tint[2] = ki.demon ? 0.03 : 0.5; tint[3] = 0.3; } }
    } else if (!(ki.boreHold > 0 && !ki.bore)) { put(kiOrb, tip, 0, 0); kiOrbHalo.visible = false; }
    const sh = ki.shot;
    if (sh) {
      const step = sh.v * dt, p = sh.p; p.addScaledVector(sh.d, step); sh.far += step;
      put(kiBall, p, sh.r, spin * 5); kiHalo.visible = true; kiHalo.position.copy(p); kiHalo.scale.setScalar(sh.r * 4.6); kiHalo.material.uniforms.uSpin.value = spin * 2;
      kiTail.mesh.visible = true; kiTail.set(tmp.copy(p).addScaledVector(sh.d, -Math.min(sh.far, 7 + 9 * sh.r)), p, 0, sh.r * 0.2, sh.r * 1.7, h.glow, [1, 1, 1], 1.6);
      const n = (120 + 220 * sh.r) * dt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: Math.random() < 0.2 ? 3 : 1, x: p.x + rnd(sh.r), y: p.y + rnd(sh.r), z: p.z + rnd(sh.r), vx: -sh.d.x * 12 + rnd(4), vy: -sh.d.y * 12 + rnd(4), vz: -sh.d.z * 12 + rnd(4), life: 0.25 + 0.4 * Math.random(), size: [0.14, 0.02], colour: pick(h.cols) });
      // (rings of air shed behind it)
      if ((sh.ring -= step) <= 0) { sh.ring = 5 + sh.r * 3; fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.3, size: [sh.r * 2, sh.r * 7], colour: h.glow, alpha: 0.35 }); }
      Object.assign(warps[1], { r: sh.r * 3.2, k: -0.7 }); warps[1].p.copy(p);
      lit(p, 20 + 14 * sh.r, h.lamp, 1.2);
      const low = p.y <= floorAt(p.x, p.z) + sh.r * 0.45;
      if (sh.big) {
        // (the last of them goes through what it meets, and bursts only on the ground or when it has gone far enough)
        if (ruin?.erase?.(p, sh.r + 0.4)) { ruin.blast(p, sh.r * 2.6, 1.1 * m); sh.through += step; }
        shake = Math.max(shake, 0.35 * near(p));
        if (low || sh.far > 150 || sh.through > 26) { ki.shot = null; kiBurst(p, 27 * Math.sqrt(m), 5.2, true); }
      } else if (low || sh.far > 150 || ruin?.touches(p, sh.r) || inTree(p)) { ki.shot = null; kiBurst(p, (6.5 + 9 * sh.c) * Math.sqrt(m), (2.3 + 2.4 * sh.c) * Math.sqrt(m), false); }
      if (!ki.shot) { put(kiBall, p, 0, 0); kiHalo.visible = false; kiTail.mesh.visible = false; }
    }
    // --- the scatter ---
    for (let i = ki.pellets.length - 1; i >= 0; i--) {
      const s = ki.pellets[i], step = s.v * dt, p = s.p; p.addScaledVector(s.d, step); s.far += step;
      fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: s.d.x * 34, vy: s.d.y * 34, vz: s.d.z * 34, life: 0.07, size: [0.42, 0.14], colour: pick(h.cols), alpha: 1 });
      fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.06, size: [0.9, 0.9], colour: h.glow, alpha: 0.5 });
      if (p.y <= floorAt(p.x, p.z) + 0.15 || s.far > 75 || ruin?.touches(p, 0.35) || inTree(p)) {
        ruin?.blast(p, 3.3 * Math.sqrt(m), 1.9 * m);
        const gy = world.ground(p.x, p.z); if (Math.abs(p.y - gy) < 0.8 && gy > world.water) world.mark(p.x, p.z, 1.2, 0, 0.8);
        sparks(p, 22, 15, h.cols, 0.6); fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.16, size: [0.8, 4.5], colour: h.glow, alpha: 0.7 });
        lit(p, 16, h.lamp, 0.9); shake = Math.max(shake, 0.16 * near(p));
        ki.pellets.splice(i, 1);
      }
    }
    // --- what a burst of it leaves in the air for a moment ---
    const bu = ki.burst;
    if (bu.t < 0.8) { bu.t += dt; const u = bu.t / 0.8; lit(bu.p, 30 + bu.R * 3, h.lamp, (1 - u) ** 2 * (0.8 + bu.R / 20)); shake = Math.max(shake, (0.5 + bu.R / 22) * Math.exp(-bu.t * 3) * near(bu.p)); Object.assign(warps[2], { r: bu.R * (0.35 + u), k: -1.0 * (1 - u) ** 2 }); warps[2].p.copy(bu.p); }
    // --- blue and red met: all that is within it is gone, a little further each moment ---
    const nk = ki.nuke;
    if (nk) { nk.t += dt; const r = 5 + 34 * (1 - Math.exp(-nk.t * 3.2)); if (r - nk.r > 1.6) { nk.r = r; ruin?.erase?.(nk.p, r); } if (nk.t > 1.3) ki.nuke = null; }
  }
  /** The red thrown into the blue: the two are one, and it is not thrown anywhere: it goes off where they met. */
  function meet(p) {
    red.on = false; put(redBall, p, 0, 0); if (blue.end <= 0) blue.end = 1e-4;
    purpleBoom(p, 2.3);
    ki.nuke = { p: p.clone(), t: 0, r: 0 };
    label = 'Roxo: Fusão';
  }

  // --- streaks of light: what lightning is drawn with, and cuts ---
  const STREAKS = 2600, stGeo = new THREE.BufferGeometry(), stCol = new THREE.InstancedBufferAttribute(new Float32Array(STREAKS * 4), 4), streaks = [];
  stGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1, 0, -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1], 3));
  stGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  stGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); stGeo.setAttribute('aCol', stCol);
  const streakMesh = new THREE.InstancedMesh(stGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aCol; varying vec2 vU; varying vec4 vC; void main() { vU = uv; vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 vU; varying vec4 vC; void main() { float f = clamp(1.0 - abs(vU.x * 2.0 - 1.0), 0.0, 1.0), core = smoothstep(0.62, 0.9, f); gl_FragColor = vec4((vC.rgb * pow(f, 2.4) * 1.5 + vec3(1.0) * core * 2.4) * vC.a, 1.0); }`,
  }), STREAKS);
  streakMesh.frustumCulled = false; streakMesh.count = 0; streakMesh.renderOrder = 11; scene.add(streakMesh);
  const streak = (a, b, w, c, life) => { if (streaks.length < STREAKS) streaks.push({ a: a.clone(), b: b.clone(), w, c, t: 0, life }); };
  /** A stroke of lightning from a to b: broken at every few metres, forked here and there. */
  function forked(a, b, w, c, life, jag = 0.12, depth = 0) {
    const L = a.distanceTo(b), n = Math.max(3, Math.min(14, Math.round(L / 3)));
    let p = a.clone();
    for (let i = 1; i <= n; i++) {
      const q = V().copy(a).lerp(b, i / n); if (i < n) q.add(V(rnd(1), rnd(1), rnd(1)).multiplyScalar(L * jag));
      streak(p, q, w, c, life);
      if (depth < 2 && Math.random() < 0.28) forked(q, V().copy(q).sub(p).normalize().multiplyScalar(L * 0.28).add(V(rnd(1), rnd(1), rnd(1)).multiplyScalar(L * 0.22)).add(q), w * 0.5, c, life * 0.8, jag * 1.4, depth + 1);
      p = q;
    }
  }
  const sx = V(), sy = V(), sz = V(), sm = new THREE.Matrix4();
  function streakStep(dt) {
    let n = 0;
    for (let k = streaks.length - 1; k >= 0; k--) {
      const s = streaks[k]; s.t += dt;
      if (s.t >= s.life) { streaks.splice(k, 1); continue; }
      const u = s.t / s.life, w = s.w * (1 - 0.6 * u);
      sz.copy(s.b).sub(s.a); sx.crossVectors(sz, UP); if (sx.lengthSq() < 1e-6) sx.set(1, 0, 0); sx.normalize().multiplyScalar(w); sy.crossVectors(sx, sz).normalize().multiplyScalar(w);
      streakMesh.setMatrixAt(n, sm.makeBasis(sx, sy, sz).setPosition(s.a));
      stCol.array[n * 4] = s.c[0]; stCol.array[n * 4 + 1] = s.c[1]; stCol.array[n * 4 + 2] = s.c[2]; stCol.array[n * 4 + 3] = (1 - u) ** 0.6; n++;
    }
    streakMesh.count = n; streakMesh.visible = n > 0;
    if (n) { streakMesh.instanceMatrix.needsUpdate = true; stCol.needsUpdate = true; }
  }
  /** A great written circle: rings, a band of signs, spokes. Its own colour; drawn over what is there. */
  const disc = (col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(...col) }, uK: { value: 0 }, uT: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vP; void main() { vP = (uv - 0.5) * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uK; uniform float uT; varying vec2 vP;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          float r = length(vP); if (r > 1.0) discard;
          float ang = atan(vP.y, vP.x) / 6.2832 + 0.5;
          float ring = (1.0 - smoothstep(0.0, 0.012, abs(r - 0.97))) + (1.0 - smoothstep(0.0, 0.008, abs(r - 0.9))) + (1.0 - smoothstep(0.0, 0.008, abs(r - 0.66))) + (1.0 - smoothstep(0.0, 0.006, abs(r - 0.6))) + (1.0 - smoothstep(0.0, 0.008, abs(r - 0.3)));
          // (the signs: each cell of the band holds a few strokes of its own)
          float cell = floor(ang * 22.0), u = fract(ang * 22.0), v = (r - 0.69) / 0.18, inb = step(0.0, v) * step(v, 1.0) * step(0.14, u) * step(u, 0.86);
          float s1 = step(abs(u - 0.3 - 0.4 * h(vec2(cell, 1.0))), 0.07), s2 = step(abs(v - 0.2 - 0.6 * h(vec2(cell, 2.0))), 0.09) * step(h(vec2(cell, 3.0)), 0.7), s3 = step(abs((u - 0.5) + (v - 0.5) * (h(vec2(cell, 4.0)) - 0.5) * 2.0), 0.06) * step(0.45, h(vec2(cell, 5.0)));
          float sign = inb * clamp(s1 + s2 + s3, 0.0, 1.0);
          float spoke = (1.0 - smoothstep(0.0, 0.01, abs(fract(ang * 8.0) - 0.5) * r * 0.78)) * step(0.3, r) * step(r, 0.6);
          float dash = step(0.5, fract(ang * 48.0)) * (1.0 - smoothstep(0.0, 0.01, abs(r - 0.45)));
          float a = clamp(ring + sign + spoke * 0.7 + dash, 0.0, 1.0) + 0.05 * (1.0 - r);
          gl_FragColor = vec4(mix(uCol, vec3(1.0), 0.25 * a) * a * uK * 1.6, 1.0);
        }`,
    }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 10; scene.add(m); return m;
  };

  // --- the spear of lightning ---
  // Held, the sky darkens and a spear of lightning is gathered at the staff, a written circle growing round it.
  // Let go, it is thrown. Where it lands it bursts in a fan of fine threads of light; signs are written round the
  // place on the ground; and a breath after, the sky answers there: a stroke from above, and lightning out along
  // the ground like roots. Thrown from the air, it does not fly: the signs are written about the place that is
  // looked at, and the sky strikes each.
  const SPARK = [0.32, 0.6, 1.0], PALEB = [0.75, 0.88, 1.0], zeus = { hold: 0, spear: null, strikes: [], marks: [], storm: 0, o: V(), a: V(0, 0, -1), c: 0, fade: 0 }, zeusDisc = disc([0.35, 0.7, 1]);
  // (the rings it is gathered through: where along the spear's line each stands (m, before its middle or behind), how
  // big, and how far gathered it must be before it comes. The first is about the spear's middle; then they come by
  // turns before it, narrowing toward the mark, and behind it, widening.)
  const RUNGS = [[0, 0.26, 0], [0.55, 0.21, 0.14], [-0.35, 0.3, 0.26], [1.05, 0.16, 0.4], [-0.65, 0.34, 0.54], [1.55, 0.12, 0.68], [2.0, 0.08, 0.84]], zeusRings = RUNGS.map(() => disc([0.35, 0.7, 1]));
  const markDiscs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(() => disc([0.4, 0.72, 1]));
  // (the spear itself: modelled in Blender, src/spear-mesh.js; drawn as a thing of light, white where it faces the eye)
  const spearGeo = new THREE.BufferGeometry(); spearGeo.setAttribute('position', new THREE.Float32BufferAttribute(SPEAR_POS, 3)); spearGeo.setAttribute('normal', new THREE.Float32BufferAttribute(SPEAR_NOR, 3));
  const spearMesh = new THREE.Mesh(spearGeo, new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying float vZ; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vZ = position.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uT; varying vec3 vN; varying vec3 vV; varying float vZ; void main() { float f = abs(dot(normalize(vN), normalize(vV))), run = smoothstep(0.75, 1.0, fract(vZ * 2.2 - uT * 5.0)); gl_FragColor = vec4(mix(vec3(0.25, 0.55, 1.0) * 1.8, vec3(1.0, 1.0, 1.0) * 2.6, pow(f, 1.3)) + vec3(0.6, 0.8, 1.0) * run, 1.0); }`,
  }));
  spearMesh.frustumCulled = false; spearMesh.visible = false; scene.add(spearMesh);
  /** A fan of fine threads of light out of a place: each a smooth arc, up and out and over. */
  function threads(p, n, R) {
    for (let i = 0; i < n; i++) {
      const g = Math.random() * 6.283, up = 0.15 + 0.85 * Math.random(), out = Math.sqrt(1 - up * up * 0.8), far = R * (0.45 + 0.75 * Math.random()), arch = far * (0.15 + 0.3 * Math.random());
      const d = V(Math.cos(g) * out, up, Math.sin(g) * out).normalize(), w = 0.035 + 0.05 * Math.random(), life = 0.16 + 0.3 * Math.random(), col = Math.random() < 0.35 ? PALEB : SPARK;
      let a = p.clone();
      for (let k = 1; k <= 6; k++) { const t = k / 6, b = V().copy(p).addScaledVector(d, far * t); b.y += arch * Math.sin(Math.PI * t) - far * 0.25 * t * t; streak(a, b, w * (1 - 0.6 * t), col, life); a = b; }
    }
  }
  /** Lightning along the ground from a place: it wanders, thins, and forks, as roots do. */
  function crawl(x, z, ang, len, w, depth = 0) {
    const n = Math.max(2, Math.round(len / 1.5));
    let a = V(x, floorAt(x, z) + 0.25, z);
    for (let i = 1; i <= n; i++) {
      ang += rnd(0.45);
      const b = V(a.x + Math.cos(ang) * 1.5, 0, a.z + Math.sin(ang) * 1.5); b.y = floorAt(b.x, b.z) + 0.25;
      streak(a, b, w * (1 - 0.75 * (i / n)), depth ? SPARK : PALEB, 0.22 + 0.2 * Math.random());
      if (depth < 3 && Math.random() < 0.3) crawl(b.x, b.z, ang + (Math.random() < 0.5 ? 1 : -1) * (0.5 + 0.6 * Math.random()), len * (1 - i / n) * 0.7 + 2, w * (1 - 0.75 * (i / n)) * 0.7, depth + 1);
      a = b;
    }
  }
  /** The stroke from the sky: a thick wandering column, two thinner beside it, and tendrils off it. */
  function column(p, s) {
    const high = 85;
    for (let strand = 0; strand < 3; strand++) {
      let a = p.clone(), ox = 0, oz = 0;
      const w = strand ? 0.22 * s : 0.75 * s, wob = strand ? 1.5 : 0.7;
      for (let i = 1; i <= 30; i++) {
        ox += rnd(wob); oz += rnd(wob); ox *= 0.92; oz *= 0.92;
        const b = V(p.x + ox + (strand ? rnd(0.6) : 0), p.y + (high * i) / 30, p.z + oz);
        streak(a, b, w, strand ? SPARK : PALEB, 0.26 + 0.1 * strand);
        if (!strand && i < 14 && Math.random() < 0.3) forked(b, V(b.x + rnd(9), b.y - 3 - 5 * Math.random(), b.z + rnd(9)), 0.1 * s, SPARK, 0.2, 0.2, 1);
        a = b;
      }
    }
  }
  function zeusFog(p, n, s) { const gy = floorAt(p.x, p.z); for (let i = 0; i < n; i++) fx.spawn({ kind: 2, x: p.x + rnd(4 * s), y: Math.max(p.y, gy) + 0.5 + 2 * Math.random(), z: p.z + rnd(4 * s), vx: rnd(4), vy: 1 + 2 * Math.random(), vz: rnd(4), life: 2.5 + 2.5 * Math.random(), size: [2.5, 8 * s], colour: [0.42, 0.4, 0.75], alpha: 0.3, drag: 1.2 }); }
  /** Where the spear lands: it bursts in threads of light, and the place is marked for the sky. */
  function zeusLand(p, s) {
    threads(p, Math.round(80 * s), 10 * s);
    ruin?.blast(p, 5.5 * s, 1.9 * s);
    sparks(p, Math.round(60 * s), 26, AZURES, 0.7); zeusFog(p, 6, s);
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.18, size: [1.5, 9 * s], colour: [0.75, 0.88, 1], alpha: 0.9 });
    white = Math.max(white, 0.25 * near(p)); shake = Math.max(shake, 0.5 * near(p)); kickNow = Math.max(kickNow, 0.4); lit(p, 40, [1.0, 1.7, 3.2], 1);
    zeus.storm = 1;
    zeus.marks.push({ p: V(p.x, 0, p.z), s, t: 0, life: 0.85 });
    // (a full gathering: the sky will strike twice more, close by)
    if (s > 1.3) for (let i = 1; i <= 2; i++) zeus.marks.push({ p: V(p.x + rnd(10), 0, p.z + rnd(10)), s: 0.8, t: -0.2 * i, life: 0.8 });
  }
  /** The sky's answer. */
  function zeusStrike(p, s, hurt = true) {
    column(p, s);
    if (!hurt) return;
    const gy = floorAt(p.x, p.z), roots = Math.round(9 * s), turn = Math.random() * 6.283;
    for (let i = 0; i < roots; i++) crawl(p.x, p.z, turn + (i / roots) * 6.283 + rnd(0.3), (10 + 12 * Math.random()) * s, 0.4 * s);
    threads(p, Math.round(110 * s), 13 * s);
    ruin?.blast(p, 10 * s, 2.8 * s); ruin?.flatten?.(p, 8 * s);
    if (world.digs && gy > world.water && p.y - gy < 4) { world.dig(p.x, p.z, 3.4 * s, 1.2 * s); ruin?.heave?.(p.x, p.z, 3.2 * s, { sods: 8, clods: 16 }); world.mark(p.x, p.z, 5 * s, 0, 1); }
    sparks(p, Math.round(110 * s), 34, AZURES, 0.9); zeusFog(p, 12, s);
    fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.22, size: [3, 20 * s], colour: [0.85, 0.93, 1], alpha: 0.9 });
    ringOut(p, 60, Math.min(1, 0.7 * s)); white = Math.max(white, Math.min(0.9, 1.1 * near(p) * s)); shake = Math.max(shake, 0.9 * near(p) * s); kickNow = Math.max(kickNow, 0.6);
    lit(p, 80, [1.4, 2.0, 3.4], 1); shakeTrees(p, 40 * s, 1); zeus.storm = 1;
    zeus.strikes.push({ p: p.clone(), s, wait: 0.08, hurt: false }, { p: p.clone(), s: s * 0.7, wait: 0.17, hurt: false });
  }
  function zeusStep(dt, realDt) {
    zeus.storm = Math.max(zeus.hold > 0 ? clamp(zeus.hold / 0.9) : 0, zeus.storm - dt * 0.4);
    if (zeus.storm > 0 && wantDark < 0.7 * zeus.storm) { wantDark = 0.7 * zeus.storm; tint[0] = 0.3; tint[1] = 0.45; tint[2] = 1.0; tint[3] = 0.3; }
    const c = clamp(zeus.hold / 1.6), sp = zeus.spear;
    spearMesh.material.uniforms.uT.value = spin;
    zeusDisc.visible = false; spearMesh.visible = zeus.hold > 0 || Boolean(sp);
    zeus.fade = Math.max(0, zeus.fade - dt);
    if (zeus.hold > 0) {
      // (gathered: the spear hangs close by, to the right of the staff, a little out of the middle of the view so that its length is
      // seen, and points at what is looked at; it grows, and the rings come one by one along its line)
      const right = tmp3.crossVectors(dir, UP).normalize(), up2 = tmp2.crossVectors(right, dir).normalize();
      zeus.o.copy(eye).addScaledVector(dir, 1.9).addScaledVector(right, 0.95).addScaledVector(up2, 0.32);
      zeus.a.copy(eye).addScaledVector(dir, aimAt.none ? 120 : Math.max(aimAt.dist, 12)).sub(zeus.o).normalize(); zeus.c = c;
      spearMesh.position.copy(zeus.o); spearMesh.lookAt(tmp.copy(zeus.o).add(zeus.a)); spearMesh.rotateZ(spin * 2.2); spearMesh.scale.setScalar(0.1 + 0.24 * c);
      if (Math.random() < (14 + 40 * c) * realDt) forked(tmp.copy(zeus.o).addScaledVector(zeus.a, rnd(0.8)), tmp2.copy(zeus.o).add(tmp3.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(0.4 + 0.7 * c)), 0.015, SPARK, 0.1, 0.25, 1);
      lit(zeus.o, 10 + 10 * c, [1.0, 1.7, 3.2], 0.5 + 0.5 * c); shake = Math.max(shake, 0.12 * c);
    }
    // (the rings: each opens as its turn comes, and turns the other way from the one before; let go, they widen and go out)
    const live = zeus.hold > 0 ? 1 : zeus.fade / 0.3;
    zeusRings.forEach((d, i) => {
      const [at, size, from] = RUNGS[i], g = clamp((zeus.c - from) / 0.14);
      d.visible = live > 0 && g > 0;
      if (!d.visible) return;
      const e = 1 - (1 - g) ** 3;
      d.position.copy(zeus.o).addScaledVector(zeus.a, at + (1 - live) * 5); d.lookAt(tmp.copy(d.position).add(zeus.a)); d.rotateZ(spin * (i % 2 ? -1.6 : 1.2) + i);
      d.scale.setScalar(size * (0.3 + 0.7 * e + 0.25 * Math.sin(g * Math.PI)) * (1 + (1 - live) * 0.5)); d.material.uniforms.uK.value = (0.3 + 0.35 * g) * live;
    });
    if (sp) {
      const step = 150 * dt; sp.p.addScaledVector(sp.d, step); sp.far += step;
      spearMesh.position.copy(sp.p); spearMesh.lookAt(tmp.copy(sp.p).add(sp.d)); spearMesh.rotateZ(spin * 9); spearMesh.scale.setScalar(Math.min(1.5 * sp.s, 0.4 + sp.far * 0.12));
      // (what it leaves behind it: a thin line of light, and sparks off it)
      streak(tmp.copy(sp.p).addScaledVector(sp.d, -Math.min(sp.far, 14)), tmp2.copy(sp.p).addScaledVector(sp.d, -1.5), 0.12 * sp.s, SPARK, 0.07);
      if (Math.random() < 0.7) forked(tmp.copy(sp.p).addScaledVector(sp.d, -5 * Math.random()), tmp2.copy(sp.p).add(tmp3.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(2.2)), 0.05, SPARK, 0.1, 0.25, 1);
      lit(sp.p, 26, [1.0, 1.7, 3.2], 1);
      if (sp.p.y <= floorAt(sp.p.x, sp.p.z) + 0.2 || ruin?.touches(sp.p, 0.9) || inTree(sp.p) || sp.far > 220) { zeusLand(sp.p, sp.s); zeus.spear = null; }
    }
    // (the places marked: signs written on the ground, the circle of them widening; then the stroke)
    let used = 0;
    for (let k = zeus.marks.length - 1; k >= 0; k--) {
      const m = zeus.marks[k], was = m.t; m.t += dt;
      if (m.t < 0) continue;
      if (was <= 0) m.p.y = floorAt(m.p.x, m.p.z) + 0.3;
      const u = m.t / m.life;
      if (u >= 1) { zeus.marks.splice(k, 1); zeusStrike(m.p, m.s); continue; }
      const d = markDiscs[used++]; if (!d) continue;
      d.visible = true; d.position.copy(m.p); d.rotation.set(-Math.PI / 2, 0, m.t * 2.2); d.scale.setScalar((1.2 + 4.8 * (1 - (1 - u) ** 2)) * m.s); d.material.uniforms.uK.value = Math.min(1, u * 3) * (0.7 + 0.3 * Math.sin(m.t * 40));
      // (and a thread of light down to it from the sky, that flickers: the stroke finding its way)
      if (Math.random() < 0.7) forked(tmp.set(m.p.x + rnd(2), m.p.y + 80, m.p.z + rnd(2)), m.p, 0.05 + 0.1 * u, SPARK, 0.05, 0.03, 2);
      if (Math.random() < 30 * dt) { const g = Math.random() * 6.283, r = 5 * m.s * Math.random(); fx.spawn({ kind: 3, x: m.p.x + Math.cos(g) * r, y: m.p.y, z: m.p.z + Math.sin(g) * r, vx: 0, vy: 3 + 4 * Math.random(), vz: 0, life: 0.4, size: [0.12, 0.02], colour: [0.7, 0.85, 1] }); }
    }
    for (let i = used; i < markDiscs.length; i++) markDiscs[i].visible = false;
    for (let k = zeus.strikes.length - 1; k >= 0; k--) {
      const st = zeus.strikes[k]; st.wait -= dt;
      if (st.wait > 0) continue;
      zeus.strikes.splice(k, 1); zeusStrike(st.p, st.s, st.hurt);
    }
  }

  // --- the shrine ---
  // No walls: for seven seconds everything within its reach is cut, and cut again. The day goes out to red; great
  // written circles turn about where it was called; the air is full of cuts; and at the last it all closes to one
  // circle and breaks.
  const CUT = [1.0, 0.16, 0.1], REACH = 30, shrine = { t: -1, c: V(), n: 0, next: 0, end: 0, hit: -1, hitNext: 0, fx: { x: 0, z: 0, r: 0, k: 0, e: 0, t: 0, h: 0, seed: 0 }, discs: [disc([1, 0.12, 0.08]), disc([1, 0.12, 0.08]), disc([1, 0.2, 0.12]), disc([1, 0.1, 0.06])] };
  function shrineStep(dt, realDt) {
    const s = shrine;
    if (s.t < 0) { for (const d of s.discs) d.visible = false; return; }
    s.t += dt;
    if (clash.on) { s.t = Math.min(s.t, 3); s.hitNext = Math.max(s.hitNext, 0.6); s.hit = -1; }
    const open = clamp(s.t / 0.9), shut = clamp((s.t - 6.3) / 0.7), k = open * (1 - shut);
    // (the place itself is made over in the finishing pass: page.js `shrine`. Its tide comes out from here.)
    const tide = clamp(s.t / 1.3);
    // (an impact frame: page.js. The world holds for it.)
    if (s.hit >= 0) { s.hit += realDt; pace = Math.min(pace, 0.03); if (s.hit > 0.15) s.hit = -1; }
    s.fx.h = s.hit >= 0 ? Math.max(0.01, s.hit / 0.15) : 0;
    Object.assign(s.fx, { x: s.c.x, z: s.c.z, r: s.t < 1.3 ? 130 * tide * tide : 1000, k: s.end > 0.5 ? 0 : 1, e: s.end, t: s.t });
    if (s.end > 0) {
      // (its end: page.js. The world holds a moment, and is let go.)
      s.end += realDt; if (s.end < 0.22) pace = Math.min(pace, 0.05);
      for (const d of s.discs) d.visible = false;
      if (s.end > 1.45) { s.t = -1; s.end = 0; }
      return;
    }
    // (the circles: one lying over the ground, two leaning and turning, and at the last one before the eye)
    const [flat, lean, stand, last] = s.discs, e = 1 - (1 - open) ** 3;
    flat.visible = lean.visible = stand.visible = true;
    flat.position.set(s.c.x, s.c.y + 5, s.c.z); flat.rotation.set(-Math.PI / 2, 0, s.t * 0.5); flat.scale.setScalar(REACH * 0.8 * e);
    lean.position.set(s.c.x, s.c.y + 8, s.c.z); lean.rotation.set(-Math.PI / 2 + 0.9 * Math.sin(s.t * 0.7), 0.8 * Math.cos(s.t * 0.5), -s.t * 0.8); lean.scale.setScalar(REACH * 0.55 * e);
    stand.position.set(s.c.x, s.c.y + 9, s.c.z); stand.rotation.set(0, s.t * 0.9, s.t * 0.6); stand.scale.setScalar(REACH * 0.4 * e);
    for (const d of [flat, lean, stand]) d.material.uniforms.uK.value = k;
    last.visible = false;
    lit(tmp.set(s.c.x, s.c.y + 6, s.c.z), REACH * 1.6, [3.2, 0.4, 0.3], 0.9 * k);
    if (s.t > 0.9 && s.t < 6.6) {
      // (cuts: fine lines of light any way through the air, a breath each)
      const many = Math.round(900 * dt);
      for (let i = 0; i < many; i++) {
        const g = Math.random() * 6.283, far = REACH * Math.sqrt(Math.random()), q = tmp.set(s.c.x + Math.cos(g) * far, 0, s.c.z + Math.sin(g) * far); q.y = floorAt(q.x, q.z) + 14 * Math.random() ** 1.6;
        const u = tmp2.set(rnd(1), rnd(0.7), rnd(1)).normalize(), len = 6 + 26 * Math.random();
        streak(tmp3.copy(q).addScaledVector(u, -len / 2), q.clone().addScaledVector(u, len / 2), 0.07 + 0.14 * Math.random(), Math.random() < 0.25 ? [1, 0.75, 0.65] : CUT, 0.07 + 0.16 * Math.random());
      }
      // (and what they do: the reach is gone over place by place, again and again, each place cut through)
      s.next -= dt;
      while (s.next <= 0) {
        s.next += 0.045; s.n++;
        const g = s.n * 2.39996, far = REACH * Math.sqrt((s.n * 0.618034) % 1), p = tmp.set(s.c.x + Math.cos(g) * far, 0, s.c.z + Math.sin(g) * far), gy = floorAt(p.x, p.z); p.y = gy + 1 + (s.n % 5) * 2.4;
        ruin?.blast(p, 7.5, 3.2); if (s.n % 3 === 0) ruin?.flatten?.(p, 7);
        if (s.n % 2 === 0 && world.digs && gy > world.water) { const a = Math.random() * 6.283, l = 3 + 5 * Math.random(); const x2 = p.x + Math.cos(a) * l, z2 = p.z + Math.sin(a) * l; if (world.ground(x2, z2) > world.water) world.gash([[p.x, p.z], [x2, z2]], 0.4, 0.55); }
        if (s.n % 4 === 0) sparks(p, 10, 12, CRIMS, 0.5);
      }
      shake = Math.max(shake, 0.4 * near(s.c)); if (Math.random() < 6 * dt) shakeTrees(s.c, REACH * 1.2, 1);
      // (now and again, great cuts: right across the reach, through everything on their way, and the eye is struck)
      s.hitNext -= dt;
      if (s.hitNext <= 0 && s.t < 6.2) {
        s.hitNext = 1.0 + 0.6 * Math.random(); s.hit = 1e-4; s.fx.seed = Math.random() * 90;
        for (let j = 0; j < 3; j++) {
          const a = Math.random() * 6.283, off = rnd(REACH * 0.45), cx = s.c.x - Math.sin(a) * off, cz = s.c.z + Math.cos(a) * off, ux = Math.cos(a), uz = Math.sin(a), h = 1.5 + 5 * Math.random();
          const p0 = V(cx - ux * REACH, floorAt(cx - ux * REACH, cz - uz * REACH) + h, cz - uz * REACH), p1 = V(cx + ux * REACH, floorAt(cx + ux * REACH, cz + uz * REACH) + h + rnd(4), cz + uz * REACH);
          streak(p0, p1, 0.9, [1, 0.9, 0.85], 0.4); streak(p0, p1, 2.2, CUT, 0.3);
          for (let i = 0; i <= 10; i++) {
            const q = tmp.copy(p0).lerp(p1, i / 10); ruin?.blast(q, 6.5, 5.5);
            if (i % 3 === 0) sparks(q, 14, 20, CRIMS, 0.6);
          }
          if (world.digs) for (let i = 0; i < 6; i++) { const xa = cx + ux * REACH * (i / 3 - 1), za = cz + uz * REACH * (i / 3 - 1), xb = xa + ux * REACH / 3, zb = za + uz * REACH / 3; if (world.ground(xa, za) > world.water && world.ground(xb, zb) > world.water) world.gash([[xa, za], [xb, zb]], 0.9, 1.1); }
        }
        kickNow = Math.max(kickNow, 1.6); shake = Math.max(shake, 1);
      }
    }
    if (s.t >= 7) {
      // (it breaks)
      const p = tmp.set(s.c.x, s.c.y + 2, s.c.z);
      ruin?.blast(p, REACH, 3.4); ruin?.flatten?.(p, REACH);
      if (world.digs) for (let i = 0; i < 9; i++) { const g = i * 0.7, far = i ? REACH * (0.25 + 0.5 * Math.random()) : 0, x = s.c.x + Math.cos(g) * far, z = s.c.z + Math.sin(g) * far; if (world.ground(x, z) > world.water) { world.dig(x, z, 5 + 3 * Math.random(), 1.6); ruin?.heave?.(x, z, 6, { sods: 10, clods: 22 }); } }
      sparks(p, 420, 46, CRIMS, 1.6);
      for (let i = 0; i < 70; i++) { const g = Math.random() * 6.283; fx.spawn({ kind: 1, x: eye.x + dir.x * 3 + rnd(2), y: eye.y + rnd(1.5), z: eye.z + dir.z * 3 + rnd(2), vx: Math.cos(g) * (6 + 14 * Math.random()), vy: rnd(10), vz: Math.sin(g) * (6 + 14 * Math.random()), life: 0.7 + 0.8 * Math.random(), size: [0.5, 0.1], colour: pick(CRIMS), drag: 0.6, grav: -6 }); }
      ringOut(p, 70, 1); kickNow = Math.max(kickNow, 2);
      s.hit = -1; s.fx.seed = Math.random() * 90; s.end = 1e-4; for (const d of s.discs) d.visible = false;
    }
  }
  // --- the void without end ---
  // A domain that does no harm and needs none: all that it holds is given everything to know at once, and so
  // can do nothing. Here: the world within stands still, and its maker walks about in it.
  const mkFx = (m) => ({ x: 0, z: 0, r: 0, k: 0, e: 0, t: 0, h: 0, seed: 0, m, m2: 0, split: 0, gold: 0, dx: 0, dz: 1, nx: 1, nz: 0, off: 0 });
  const inf = { t: -1, c: V(), fx: mkFx(1) };
  function infStep(dt, realDt) {
    const s = inf; if (s.t < 0) return;
    s.t += realDt; if (clash.on) s.t = Math.min(s.t, 3);
    const tide = clamp(s.t / 0.9), out = clamp((s.t - 6.2) / 0.6);
    Object.assign(s.fx, { x: s.c.x, z: s.c.z, r: s.t < 1.8 ? 130 * (s.t / 1.8) ** 2 : 1000, k: 1 - out, t: s.t, vt: clash.on ? -1 : s.t });
    if (s.t > 0.35 && s.t < 6.2 && !clash.on) pace = Math.min(pace, 0.02);
    lit(tmp.set(s.c.x, s.c.y + 6, s.c.z), 60, [0.5, 0.8, 3], 0.7 * (1 - out));
    if (s.t >= 6.8) { s.t = -1; white = Math.max(white, 0.25); }
  }
  // --- the gamble ---
  // A domain that is a machine of chance: three wheels of numbers turn and are stopped one by one. Three alike
  // pays: for a while after, its maker has no end of power (here: no spell needs to rest). Two alike first is a
  // reach, and the third wheel is long in stopping. Each loss makes the next more likely to pay (and the turn
  // after a win, likelier still).
  // Which game is played changes the place, and the odds a little: the last train pays best. While it pays, its
  // maker is more than they were: nothing needs to rest, what is held gathers twice as fast, every blow
  // reaches further and breaks more, and they are quicker on their feet.
  const JACK = [[0.3, 1, 0.5], [1, 0.95, 0.4], [1, 1, 1], [1, 0.4, 0.8]], PAYS = 41.1;
  const GAMES = [['Cartão de Transporte', 0], ['Disputa de Assento', 0.05], ['Emergência no Banheiro', 0.1], ['Último Trem de Sexta', 0.2]], MIGHT = { reach: 1.4, force: 1.6, haste: 1.3, gather: 2 };
  const gam = { t: -1, c: V(), fin: [7, 7, 7], at: [1.1, 1.8, 2.5], win: false, reach: false, done: false, endAt: 0, miss: 0, hot: false, jack: 0, puff: 0, fx: mkFx(2), ui: { d: [1, 1, 1], state: '', left: 0, game: '' } };
  if (ruin?.blast) { const blast = ruin.blast.bind(ruin); ruin.blast = (p, r, power, ...more) => gam.jack > 0 ? blast(p, r * MIGHT.reach, power * MIGHT.force, ...more) : blast(p, r, power, ...more); }
  function gamRoll() {
    const g = gam, v = Math.floor(Math.random() * GAMES.length), chance = (g.hot ? 0.75 : Math.min(0.9, 0.3 + 0.15 * g.miss)) + GAMES[v][1], d = 1 + Math.floor(Math.random() * 7), other = (x) => 1 + (x + Math.floor(Math.random() * 6)) % 7;
    g.win = Math.random() < chance; g.reach = g.win || Math.random() < 0.4;
    g.fin = g.win ? [d, d, d] : g.reach ? [d, d, other(d)] : [d, other(d), 1 + Math.floor(Math.random() * 7)];
    g.at = [1.1, 1.8, g.reach ? 3.8 : 2.5]; g.done = false; g.fx.v = v; g.ui.game = GAMES[v][0];
  }
  function gamStep(dt, realDt) {
    const g = gam;
    if (g.jack > 0) {
      g.jack -= dt; cool = 0; g.puff -= dt;
      if (g.puff <= 0) { g.puff = 0.06; const f = tmp.copy(eye); f.y -= 1.4; sparks(f, 3, 5, JACK, 0.8, 0.3); }
      lit(eye, 14, [0.4, 2.4, 0.9], 0.5);
    }
    g.ui.left = Math.max(0, g.jack);
    if (g.t < 0) { g.ui.state = g.jack > 0 ? 'fever' : ''; return; }
    g.t += dt; if (clash.on) g.t = Math.min(g.t, 1);
    const tide = clamp(g.t / 0.7), out = g.done ? clamp((g.t - g.endAt) / 0.6) : 0, slow = g.reach && g.t > g.at[1];
    for (let i = 0; i < 3; i++) g.ui.d[i] = g.t >= g.at[i] ? g.fin[i] : 1 + Math.floor(g.t * (i === 2 && slow ? 7 : 22) + i * 3) % 7;
    if (!g.done && g.t >= g.at[2]) {
      g.done = true;
      if (g.win) {
        g.jack = PAYS; g.hot = true; g.miss = 0; g.endAt = g.t + 1.8; white = Math.max(white, 0.6); kickNow = Math.max(kickNow, 2);
        const f = tmp.copy(eye); f.y -= 1.2; sparks(f, 260, 18, JACK, 1.4, 0.6); ringOut(f, 50, 1);
      } else { g.miss++; g.hot = false; g.endAt = g.t + 0.6; }
    }
    g.ui.state = g.done ? (g.win ? 'jackpot' : 'miss') : slow ? 'reach' : 'spin';
    Object.assign(g.fx, { x: g.c.x, z: g.c.z, r: g.t < 0.7 ? 130 * tide * tide : 1000, k: 1 - out, t: g.t, gold: g.done && g.win ? 1 : slow && !g.done ? 0.5 : 0 });
    if (out >= 1) { g.t = -1; if (!g.win) cool = Math.max(cool, 1); }
  }
  // --- two domains at once ---
  // A domain opened where another stands does not replace it: they meet. Each holds its side of a wall that
  // stands through where the second was called, and the wall burns and is pushed to and fro. The one that was
  // there first presses steadily; the newcomer gains ground with every press of its spell. After a few
  // breaths, or when one side is driven far back, the loser breaks and the other has the whole place.
  const DOMS = { shrine, inf, gam };
  shrine.fx.m = 0;
  const clash = { on: false, A: '', B: '', off: 0, t: 0, won: 0, bolt: 0, n: V(1, 0, 0), c: V(), fx: mkFx(0) };
  const openOnes = () => Object.keys(DOMS).filter((k) => DOMS[k].t >= 0);
  /** May this domain be opened now? (If another is open, yes, and they clash; pressing again then pushes.) */
  function opens(me) {
    const open = openOnes();
    if (!open.length) return cool <= 0;
    if (clash.on) { if (!clash.won && me === clash.B) { clash.off -= 3.4; kickNow = Math.max(kickNow, 0.8); white = Math.max(white, 0.12); } return false; }
    if (open.length > 1 || open[0] === me) return false;
    const l = Math.hypot(dir.x, dir.z) || 1;
    Object.assign(clash, { on: true, A: open[0], B: me, off: 0, t: 0, won: 0, bolt: 0 });
    clash.n.set(-dir.z / l, 0, dir.x / l); clash.c.set(eye.x, floorAt(eye.x, eye.z), eye.z);
    white = Math.max(white, 0.6); freeze(0.1, true); kickNow = Math.max(kickNow, 2.2);
    return true;
  }
  function clashStep(dt, realDt) {
    const k = clash; if (!k.on) return;
    const A = DOMS[k.A], B = DOMS[k.B];
    if (A.t < 0 || B.t < 0) { k.on = false; return; }
    k.t += realDt;
    if (!k.won) { k.off += (4.2 + 6 * Math.sin(k.t * 5.3)) * realDt; if (k.t >= 4.5 || Math.abs(k.off) > 16) k.won = k.off > 0 ? 1 : 2; }
    else {
      k.off += (k.won === 1 ? 1 : -1) * 240 * realDt;
      if (Math.abs(k.off) > 140) {
        // (it breaks)
        const lost = k.won === 1 ? B : A; lost.t = -1; if (lost === shrine) { shrine.end = 0; shrine.hit = -1; }
        k.on = false; white = Math.max(white, 0.7); freeze(0.14, true); kickNow = Math.max(kickNow, 2.4);
        const f = tmp.copy(eye).addScaledVector(dir, 3); sparks(f, 320, 34, PALE, 1.3); ringOut(f, 60, 1);
        return;
      }
    }
    // (the wall: light runs up it)
    k.bolt -= realDt;
    if (k.bolt <= 0 && !k.won) {
      k.bolt = 0.04;
      const u = rnd(28), x = k.c.x + k.n.x * k.off - k.n.z * u, z = k.c.z + k.n.z * k.off + k.n.x * u, y = floorAt(x, z);
      forked(V(x, y, z), V(x + rnd(3), y + 10 + 14 * Math.random(), z + rnd(3)), 0.22, Math.random() < 0.5 ? [1, 1, 1] : Math.random() < 0.5 ? [1, 0.25, 0.2] : [0.5, 0.75, 1], 0.16, 1.6, 2);
      if (Math.random() < 0.3) sparks(tmp.set(x, y + 1, z), 8, 14, PALE, 0.5);
    }
    shake = Math.max(shake, 0.7); pace = Math.max(pace, Math.min(pace, 1));
    Object.assign(k.fx, A.fx, { m: A.fx.m || 0, x: k.c.x, z: k.c.z, r: 1000, k: 1, e: 0, h: 0, m2: B.fx.m || 0, v: gam.fx.v, vt: -1, split: 1, nx: k.n.x, nz: k.n.z, off: k.off, dx: inf.fx.dx, dz: inf.fx.dz, gold: gam.fx.gold, t: k.t + 2 });
  }
  /** The domain that is open (its look, for the finishing pass), or null. */
  const domain = () => clash.on ? clash.fx : shrine.t >= 0 ? shrine.fx : inf.t >= 0 ? inf.fx : gam.t >= 0 ? gam.fx : null;
  const stormReset = () => { clash.on = false; inf.t = -1; gam.t = -1; gam.jack = 0; gam.miss = 0; gam.hot = false; zeus.hold = 0; zeus.spear = null; zeus.strikes.length = 0; zeus.marks.length = 0; zeus.storm = 0; spearMesh.visible = false; zeus.fade = 0; zeus.c = 0; for (const d of markDiscs) d.visible = false; for (const d of zeusRings) d.visible = false; shrine.t = -1; shrine.end = 0; streaks.length = 0; streakMesh.count = 0; zeusDisc.visible = false; for (const d of shrine.discs) d.visible = false; };

  let kickNow = 0;

  const tmp = V(), tmp2 = V(), tmp3 = V(), quat = new THREE.Quaternion(), FWD = V(0, 0, 1);
  const none = { power: 1, circle: 0, kick: 0 };

  const api = {
    light, warps, crack, sheet, glass, tint,
    get pace() { return pace; }, get shake() { return shake; }, get fov() { return fov; }, get dark() { return dark; }, get white() { return white; }, get ink() { return ink; }, inkAt,
    /** How far the spell in hand is gathered, 0 to 1 (for the rim of its medallion). */
    get charge() { return charge; },
    /** What the spell in hand should be called just now, if not by its own name (the purple, by how far it is gathered). */
    get label() { return label; },
    get busy() { return blue.on || red.on || back.on || pur.on || ray.shots.length > 0 || ray.live.length > 0 || ki.shot !== null || ki.bore !== null || ki.pellets.length > 0 || ki.nuke !== null || boom.t < 1.3; },
    /** Told each frame where the eye is, the way it looks, where the staff's head is, and what it points at. */
    aim(e, d, t, hit) { eye.copy(e); dir.copy(d); tip.copy(t); aimAt.dist = hit.dist; aimAt.none = Boolean(hit.none); },
    /** The spell in hand is one of these: `down` is whether it is being cast. Gives back what the staff should show. */
    cast(key, down, dt) {
      const pressed = down && !was; was = down;
      if (gam.jack > 0) dt *= MIGHT.gather;
      let power = 1, circle = 0, kick = 0;
      charge = 0; label = null;
      if (key === 'blue' || key === 'blueMax') {
        const follow = key === 'blueMax';
        if (down && !blue.on && cool <= 0 && !hole?.busy) blueGo(follow);
        if (blue.on && blue.end <= 0) {
          // (let go, it stays where it is a few seconds more: long enough to throw the red into it)
          if (blue.held > (follow ? 12 : 9) || (pressed && blue.linger > 0)) blue.end = 1e-4;
          else if (!down) { if (!(blue.linger > 0)) blue.linger = 4.5; }
          else { blue.held += dt; if (follow) ahead(blue.to, 7, 48, 1.3); }
        }
        if (blue.on) { power = 1.6 + 0.2 * Math.sin(U.uNow.value * 15); circle = 0.4; charge = 1; }
      } else if (key === 'red') {
        if (down && cool <= 0 && !red.on) { red.hold += dt; const c = clamp((red.hold - 0.15) / 1.0); power = 1.3 + 1.7 * c; circle = 0.35 + 0.65 * c; charge = c; }
        else if (red.hold > 0) { if (!red.on) { const c = clamp((red.hold - 0.15) / 1.0); Object.assign(red, { on: true, c, far: 0 }); red.p.copy(tip).addScaledVector(dir, 0.5); red.d.copy(dir); kick = 0.9 + 0.6 * c; sparks(red.p, 30, 8, REDS, 0.4); } red.hold = 0; }
      } else if (key === 'redMax') {
        if (down && cool <= 0 && !back.on) { back.hold += dt; const c = clamp((back.hold - 0.15) / 1.0); power = 1.3 + 1.7 * c; circle = 0.35 + 0.65 * c; charge = c; }
        else if (back.hold > 0) {
          if (!back.on) {
            const c = clamp((back.hold - 0.15) / 1.0), far = clamp(aimAt.none ? 45 : aimAt.dist + 6, 18, 60);
            Object.assign(back, { on: true, c, t: 0, T: (2 * far) / 38, hit: 0, turned: false, cutting: false });
            back.a.copy(tip).addScaledVector(dir, 0.5); back.p.copy(back.a); back.apex.copy(eye).addScaledVector(dir, far);
            back.apex.y = Math.max(back.apex.y, floorAt(back.apex.x, back.apex.z) + 0.6);
            kick = 0.9 + 0.6 * c;
          }
          back.hold = 0;
        }
      } else if (key === 'purple') {
        if (pur.on) { if (pressed) purpleBoom(pur.p, TIERS[pur.tier].boom); }
        else if (down && cool <= 0 && boom.t > 0.4) { pur.hold = Math.min(TWICE + 0.01, pur.hold + dt); charge = clamp(pur.hold / TWICE); label = TIERS[tierOf(pur.hold)].name; power = 1.4 + 1.8 * charge; circle = 0.3 + 0.7 * charge; }
        else if (pur.hold > 0) { if (pur.hold > 0.12) kick = purpleThrow(); pur.hold = 0; }
      } else if (key === 'skybreak') {
        if (down && cool <= 0) { if (sky.hold <= 0) skyTake(); sky.hold += dt; charge = clamp(sky.far / 25); power = 1.4 + 1.2 * charge + 0.2 * sky.stored; circle = 0.3 + 0.7 * charge; if (sky.stored > 0) label = `Quebra-Céu ×${Math.ceil(sky.stored)}`; }
        else if (sky.hold > 0) { if (sky.hold > 0.15 && sky.strike < 0) { kick = skyStrike(); cool = 1.2; } sky.hold = 0; }
      } else if (key === 'cannon') {
        if (down && cool <= 0 && !ki.bore) { ki.boreHold += dt; charge = clamp(ki.boreHold / 1.4); power = 1.4 + 1.8 * charge; circle = 0.4 + 0.6 * charge; if (ki.demon) label = 'Canhão Demoníaco'; }
        else if (ki.boreHold > 0) {
          if (ki.boreHold > 0.25 && !ki.bore) { const c = clamp(ki.boreHold / 1.4); ki.bore = { t: 0, life: 0.9 + 0.7 * c, r: (0.8 + 0.9 * c) * Math.sqrt(might()), tick: 0, cut: 0, last: null }; kick = 2.2; cool = ki.bore.life + 0.6; white = Math.max(white, 0.12); freeze(0.06, false); }
          ki.boreHold = 0;
        }
        if (ki.bore) { power = 2.4; circle = 1; charge = 1 - ki.bore.t / ki.bore.life; }
      } else if (key === 'gun') {
        if (down && cool <= 0 && !ki.shot) { ki.hold += dt; const last = ki.hold >= 2.6; charge = last ? 1 : clamp(ki.hold / 2.6); power = 1.3 + 1.7 * clamp(ki.hold / 1.1) + (last ? 0.8 : 0); circle = 0.35 + 0.65 * clamp(ki.hold / 1.1); label = last ? (ki.demon ? 'Tiro Demoníaco Final' : 'Tiro Desesperado') : ki.demon ? 'Tiro Demoníaco' : null; }
        else if (ki.hold > 0) {
          if (ki.hold > 0.06 && !ki.shot) { const big = ki.hold >= 2.6, c = clamp(ki.hold / 1.1), m = Math.sqrt(might()); ki.shot = { p: V().copy(tip).addScaledVector(dir, big ? 3.4 : 0.6), d: V().copy(eye).addScaledVector(dir, aimAt.none ? 150 : Math.max(aimAt.dist, 8)).sub(tip).normalize(), c, big, r: big ? 2.3 * m : (0.3 + 0.45 * c) * m, v: big ? 70 : 125, far: 0, ring: 0, through: 0 }; kick = big ? 3.2 : 1.1 + c; white = Math.max(white, big ? 0.5 : 0.12); freeze(big ? 0.12 : 0.035, big); cool = big ? 1.2 : 0.4; }
          ki.hold = 0;
        }
      } else if (key === 'shotgun') {
        if (pressed && cool <= 0) {
          const right = tmp3.crossVectors(dir, UP).normalize(), up2 = tmp2.crossVectors(right, dir).normalize(), n = ki.demon ? 26 : 16;
          for (let i = 0; i < n; i++) ki.pellets.push({ p: V().copy(tip).addScaledVector(dir, 0.5), d: V().copy(dir).addScaledVector(right, rnd(1) * 0.17).addScaledVector(up2, rnd(1) * 0.12).normalize(), far: 0, v: 100 + 25 * Math.random() });
          const h = hue(); fx.spawn({ kind: 6, x: tip.x + dir.x * 0.6, y: tip.y + dir.y * 0.6, z: tip.z + dir.z * 0.6, life: 0.12, size: [0.6, 3.2], colour: h.glow, alpha: 0.9 }); sparks(tmp.copy(tip).addScaledVector(dir, 0.6), 30, 10, h.cols, 0.35);
          kick = 1.7; cool = 0.5; white = Math.max(white, 0.1);
        }
        if (ki.demon) label = 'Rajada Demoníaca';
        power = 1.3;
      } else if (key === 'zeus') {
        if (down && cool <= 0 && !zeus.spear) { zeus.hold += dt; charge = clamp(zeus.hold / 1.6); power = 1.3 + 1.7 * charge; circle = 0.3 + 0.7 * charge; }
        else if (zeus.hold > 0) {
          if (zeus.hold > 0.12) {
            const c = clamp(zeus.hold / 1.6), s = 0.8 + 0.8 * c, at = V().copy(eye).addScaledVector(dir, aimAt.none ? 120 : Math.max(aimAt.dist, 6));
            if (eye.y - floorAt(eye.x, eye.z) > 3.4) {
              // (from the air: no spear, but strokes rained about the place)
              const n = Math.round(5 + 6 * c);
              for (let i = 0; i < n; i++) zeus.marks.push({ p: V(at.x + (i ? rnd(16) : 0), 0, at.z + (i ? rnd(16) : 0)), s: i ? 0.75 : s, t: -0.13 * i, life: 0.6 });
              label = 'Chuva de Raios';
            } else zeus.spear = { p: zeus.o.clone(), d: at.sub(zeus.o).normalize(), s, far: 0 };
            zeus.fade = 0.3;
            kick = 1.4 + 1.6 * c; cool = 0.7; white = Math.max(white, 0.15);
          }
          zeus.hold = 0;
        }
      } else if (key === 'shrine') {
        if (pressed && opens('shrine')) { shrine.t = 0; shrine.end = 0; shrine.hit = -1; shrine.hitNext = 1.2; shrine.n = 0; shrine.next = 0; shrine.c.set(eye.x, floorAt(eye.x, eye.z), eye.z); kick = 2.4; cool = 9.5; sparks(shrine.c, 160, 14, CRIMS, 1.2, 0.3); }
        if (shrine.t >= 0) { power = 3; circle = 1; label = clash.on ? 'Colisão de Domínios' : 'Santuário Malevolente'; }
      } else if (key === 'infinite') {
        if (pressed && opens('inf')) {
          const l = Math.hypot(dir.x, dir.z) || 1;
          inf.t = 0; inf.c.set(eye.x, floorAt(eye.x, eye.z), eye.z); inf.fx.dx = dir.x / l; inf.fx.dz = dir.z / l; kick = 2; cool = 9; white = Math.max(white, 0.5);
        }
        if (inf.t >= 0) { power = 3; circle = 1; label = clash.on ? 'Colisão de Domínios' : 'Vazio Infinito'; }
      } else if (key === 'gamble') {
        if (pressed && gam.jack <= 0 && opens('gam')) { gam.t = 0; gam.c.set(eye.x, floorAt(eye.x, eye.z), eye.z); gamRoll(); kick = 1.6; cool = 1; sparks(gam.c, 120, 12, JACK, 1, 0.3); }
        if (gam.jack > 0) { label = 'Jackpot'; charge = clamp(gam.jack / PAYS); power = 2; circle = 1; }
        else if (gam.t >= 0) { label = clash.on ? 'Colisão de Domínios' : 'Aposta da Morte Ociosa'; power = 2.4; circle = 1; }
      } else if (key === 'demon') {
        if (pressed && cool <= 0) {
          ki.demon = !ki.demon; ki.since = 0; paint(); cool = 0.6; kick = 1.2;
          const feet = tmp.copy(eye); feet.y -= 1.5; sparks(feet, 220, 16, ki.demon ? CRIMS : AZURES, 1.0, 0.5); ringOut(feet, 40, 0.8); white = Math.max(white, 0.3); freeze(0.1, true);
        }
        label = ki.demon ? 'Forma Demoníaca: ativa' : null; charge = ki.demon ? 1 : 0; power = ki.demon ? 1.7 : 1.1; circle = ki.demon ? 0.8 : 0.2;
      } else if (key === 'ray') {
        // (a press stops the view and takes the brush out; a second, held, paints; let go, they are loosed)
        if (pressed && ray.phase === 'idle' && cool <= 0 && !ray.shots.length) {
          ray.phase = 'draw'; ray.tick = -0.2; ray.tapped = false; ray.cloud = false; ray.hold = 0; ray.bx = ray.by = ray.lx = ray.ly = 0;
          ray.to.copy(eye).addScaledVector(dir, aimAt.none ? 90 : Math.min(Math.max(aimAt.dist + 0.4, 3), 120));
          if (!ray.circles.length) rayFirst();
        } else if (pressed && ray.phase === 'aim') { ray.phase = 'draw'; ray.tick = 0; ray.lx = ray.bx; ray.ly = ray.by; }
        if (ray.phase === 'draw' && !down) {
          // (nothing painted: the first time, the view stays stopped and the brush out; the second, the one at the staff is loosed)
          if (ray.circles.length < 2 && !ray.tapped) { ray.phase = 'aim'; ray.tapped = true; }
          else { kick = rayLoose(); cool = 0.3; ray.phase = 'idle'; }
        }
        if (ray.phase !== 'idle') { charge = clamp(ray.circles.length / MOST); power = 1.3 + 1.6 * charge; circle = 0.4 + 0.6 * charge; label = ray.phase === 'aim' ? 'Feixe: clique e arraste' : null; }
      } else if (key === 'rayCloud') {
        if (down && cool <= 0 && !ray.shots.length && ray.phase === 'idle') { ray.cloud = true; ray.hold += dt; charge = clamp(ray.circles.length / MOST); power = 1.3 + 1.6 * charge; circle = 0.4 + 0.6 * charge; }
        else if (ray.hold > 0) { kick = rayLoose(); cool = 0.25; ray.hold = 0; }
      }
      if (kickNow > 0) { kick = Math.max(kick, kickNow); kickNow = 0; }
      none.power = power; none.circle = circle; none.kick = kick;
      return none;
    },
    /**
     * The look, while circles are being painted: it moves the brush over the view, and the view is to stay as it is
     * (says true then, as the Cleave's does).
     */
    /** Whether the view is stopped for painting; and the right button, that puts the brush away with nothing loosed. */
    /** The shrine, for the finishing pass (null: there is none). */
    get domainFx() { return domain(); },
    /** How much quicker its maker is on their feet (the gamble, paying). */
    get haste() { return gam.jack > 0 ? MIGHT.haste : 1; },
    /** Two domains are meeting: how the wall stands (below 0: the newcomer is gaining), and who. */
    get clash() { return clash.on ? clash : null; },
    /** The gamble's wheels and what they say (null: it is not being played, nor paying). */
    get gamble() { return gam.t < 0 && gam.jack <= 0 ? null : gam.ui; },
    get painting() { return ray.phase !== 'idle'; },
    /** The instant many circles are loosed: 1 ink, 2 violet and cracked, 3 the day coming back from the middle (0: none). */
    get zol() { return ray.fx < 0 ? 0 : ray.fx < 0.075 ? 1 : ray.fx < 0.15 ? 2 : 3; },
    /** Where the brush is in the world (for the pointer drawn over the view), and whether it is drawing. */
    get brushP() { const d = brushAt(); return tmp3.copy(eye).addScaledVector(d, OUT); }, get drawing() { return ray.phase === 'draw'; },
    cancel() { ray.phase = 'idle'; ray.hold = 0; ray.fx = -1; },
    steer(dx, dy) {
      if (!ray.paint) return false;
      ray.bx = clamp(ray.bx + dx, -0.8, 0.8); ray.by = clamp(ray.by + dy, -0.45, 0.45);
      return true;
    },
    /** How many things the held sheet has caught. */
    get stored() { return sky.stored; },
    /**
     * Something thrown is at p: if the sheet is held and p is in it, it is caught (true), to be sent back when the
     * sheet is broken. `power`: how much it counts for. Whatever throws things at the player asks this each frame.
     */
    absorb(p, power = 1) {
      if (sky.hold <= 0 || sky.k < 0.3 || sky.stored >= 6) return false;
      const wideAt = 0.3 * sky.far;
      const ab = tmp3.copy(sheet.b).sub(sheet.a), len2 = ab.lengthSq() || 1, u = clamp(tmp.copy(p).sub(sheet.a).dot(ab) / len2);
      if (tmp.copy(sheet.a).addScaledVector(ab, u).distanceTo(p) > 0.7 + wideAt * u) return false;
      sky.stored = Math.min(6, sky.stored + power);
      sparks(p, 50, 7, PALE, 0.5); fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.25, size: [0.5, 4], colour: [0.6, 1, 0.95], alpha: 0.8 });
      white = Math.max(white, 0.08);
      return true;
    },
    /** Another spell is taken in hand: what was being held or gathered is let go. What is in flight goes on. */
    drop() { if (blue.on && blue.end <= 0 && !(blue.linger > 0)) blue.linger = 4.5; ki.hold = 0; ki.boreHold = 0; zeus.hold = 0; ray.phase = 'idle'; red.hold = 0; back.hold = 0; pur.hold = 0; sky.hold = 0; sky.stored = 0; ray.hold = 0; ray.open = 0; was = false; },
    /** All of it comes to nothing (the meadow is being put back). */
    reset() {
      if (fx.attract === pull) fx.attract = null;
      if (blue.on) { U.uHole.value.w = 0; U.uPush.value[3].w = 0; }
      ki.demon = false; ki.hold = 0; ki.boreHold = 0; ki.shot = null; ki.bore = null; ki.nuke = null; ki.pellets.length = 0; ki.burst.t = 9; paint(); blue.linger = 0;
      for (const m of [kiBall, kiOrb, kiHalo, kiOrbHalo, boreIn, boreOut, boreCore, kiTail.mesh]) m.visible = false;
      blue.on = red.on = back.on = pur.on = false; red.hold = back.hold = pur.hold = sky.hold = 0; sky.stored = 0; sky.k = 0; sky.bang = 9; sky.wave = null; sky.strike = -1; cloth.visible = false; cracks.visible = false; stormReset(); ray.circles.length = 0; ray.phase = 'idle'; rings.count = 0; bolts.count = 0; sheet.k = 0; ray.hold = 0; ray.open = 0; ray.shots.length = 0; ray.live.length = 0; boom.t = 9; burstT = 9; ring.on = false; ring.k = 0;
      U.uShock.value.w = 0; cool = 0.3; stop = 0; white = 0; ink = 0; dark = 0; fov = 0;
      for (const m of [blueBall, redBall, backBall, purBall, boomBall, seedBlue, seedRed]) m.visible = false;
      wake.mesh.visible = tail.mesh.visible = false;
      for (const r of rays) r.mesh.visible = false;
      blueHalo.visible = redHalo.visible = backHalo.visible = false;
    },
    update(dt, realDt) {
      pace = 1; shake = 0; light.power = 0; wantDark = 0; wantFov = 0; ink = 0;
      for (const w of warps) w.k = 0;
      cool = Math.max(0, cool - dt); spin += dt;
      if (stop > 0) { stop -= realDt; pace = 0.05; if (stopInk > 0) { ink = stop > stopInk * 0.5 ? 1 : -1; } if (stop <= 0) stopInk = 0; }
      if (!blue.on) blue.linger = 0; else if (blue.linger > 0 && blue.end <= 0 && (blue.linger -= dt) <= 0) blue.end = 1e-4;
      kiStep(dt, realDt); zeusStep(dt, realDt); shrineStep(dt, realDt); infStep(dt, realDt); gamStep(dt, realDt); clashStep(dt, realDt); streakStep(dt);
      blueStep(dt); redStep(dt); backStep(dt); purpleStep(dt, realDt); skyStep(dt, realDt); rayStep(dt, realDt);
      follow(blueHalo, blueBall, 4.4); follow(redHalo, redBall, 4.2); follow(backHalo, backBall, 4.2);
      // the ring a burst sends out through the grass
      if (ring.on) {
        ring.r += ring.speed * dt; ring.k = Math.max(0, ring.k - dt * 0.9);
        U.uShock.value.set(ring.p.x, ring.p.z, ring.r, 4.5 * ring.k);
        if (ring.k <= 0) { ring.on = false; U.uShock.value.w = 0; }
      }
      white = Math.max(0, white - realDt * 3.2);
      dark += (wantDark - dark) * Math.min(1, realDt * (wantDark > dark ? 4 : 2.4));
      fov += (wantFov - fov) * Math.min(1, realDt * 9);
    },
    /** The ring in the air, for the page: where, how far out, how strong. */
    ring,
  };
  return api;
}
