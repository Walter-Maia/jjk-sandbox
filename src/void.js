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
  const freeze = (seconds, inked) => { stop = Math.max(stop, seconds); stopInk = inked ? seconds : 0; };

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
      if (p.y <= floorAt(p.x, p.z) + r * 0.5 || red.far > 115 || ruin?.touches(p, r) || inTree(p)) redBurst(p, red.c);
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
    freeze(0.14, true); white = Math.max(white, 0.9);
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
  const sky = { hold: 0, k: 0, age: 0, stored: 0, far: 3, anchor: V(), bang: 9, bangS: 1, mid: V() }, sheet = { a: V(), b: V(), k: 0, t: 0 };
  const LONGEST = 42;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 56, 18), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: V() }, uB: { value: V() }, uT: { value: 0 }, uK: { value: 0 }, uHot: { value: 0 } },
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
      uniform float uT; uniform float uK; uniform float uHot; varying vec3 vW; varying vec2 vUv; varying vec3 vN;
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
        vec3 col = env * (0.75 + 0.7 * fres) + vec3(1.0) * streak * 0.9 + vec3(0.6, 1.0, 0.9) * uHot * 0.35;
        float edge = smoothstep(0.0, 0.04, vUv.x) * (1.0 - smoothstep(0.93, 1.0, vUv.x)) * smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        gl_FragColor = vec4(col, uK * edge * (0.62 + 0.33 * fres + 0.3 * streak));
      }`,
  }));
  cloth.frustumCulled = false; cloth.visible = false; cloth.renderOrder = 8; scene.add(cloth);
  // The cracks it leaves in the air: straight white lines out from where it hung, joined across like a web. They stay
  // where they are in the world, and fade.
  const CRACKS = 6000, crackGeo = new THREE.BufferGeometry(), crackPos = new Float32Array(CRACKS * 3);
  crackGeo.setAttribute('position', new THREE.BufferAttribute(crackPos, 3));
  const cracks = new THREE.LineSegments(crackGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  cracks.frustumCulled = false; cracks.visible = false; cracks.renderOrder = 10; scene.add(cracks);
  function crackAt(centres, R) {
    let n = 0;
    const seg = (a, b) => { if (n + 6 > CRACKS * 3) return; crackPos[n++] = a.x; crackPos[n++] = a.y; crackPos[n++] = a.z; crackPos[n++] = b.x; crackPos[n++] = b.y; crackPos[n++] = b.z; };
    for (const c of centres) {
      const spokes = [];
      for (let i = 0; i < 9; i++) {
        const g = (i + Math.random() * 0.7) / 9 * 6.283, tilt = rnd(1.2), d = V(Math.cos(g) * Math.cos(tilt), Math.sin(tilt) * 0.8 + 0.15, Math.sin(g) * Math.cos(tilt)).normalize();
        const pts = [c.clone()], far = R * (1.1 + 1.6 * Math.random());
        for (let j = 1; j <= 4; j++) pts.push(c.clone().addScaledVector(d, far * (j / 4) ** 1.3).add(V(rnd(far * 0.07), rnd(far * 0.07), rnd(far * 0.07))));
        for (let j = 0; j < 4; j++) seg(pts[j], pts[j + 1]);
        spokes.push(pts);
      }
      for (let i = 0; i < 9; i++) for (let j = 1; j <= 3; j++) if (Math.random() < 0.8) seg(spokes[i][j], spokes[(i + 1) % 9][j + (Math.random() < 0.3 && j < 3 ? 1 : 0)]);
    }
    crackGeo.attributes.position.needsUpdate = true; crackGeo.setDrawRange(0, n / 3);
  }
  function skyTake() {
    const fl = Math.hypot(dir.x, dir.z) || 1, left = tmp2.crossVectors(UP, dir).normalize();
    sky.anchor.copy(tip).addScaledVector(tmp.set(dir.x / fl, 0, dir.z / fl), 2.2).addScaledVector(left, 1.2);
    sky.anchor.y = Math.max(sky.anchor.y, floorAt(sky.anchor.x, sky.anchor.z) + 1.3);
    sky.stored = 0; sky.age = 0;
  }
  function skyBreak() {
    const a = sheet.a, b = sheet.b, L = a.distanceTo(b), boost = 1 + 0.35 * sky.stored, n = Math.max(2, Math.ceil(L / 2.4));
    const R = clamp(2.4 + 0.3 * L, 2.4, 9) * Math.sqrt(boost), power = (2.1 + 0.07 * L) * boost, centres = [];
    for (let i = 0; i <= n; i++) {
      const p = tmp.copy(a).lerp(b, i / n); p.y = Math.max(p.y, floorAt(p.x, p.z) + 0.8) + 1.2;
      if (i % 2 === 0 || n < 4) centres.push(p.clone());
      ruin?.blast(p, R, power); ruin?.flatten?.(p, R * 1.2);
      // (the pieces of it: thrown out from where it hung, and falling)
      for (let q = 0; q < 46; q++) { const g = Math.random() * 6.283, u = Math.random() * 2 - 1, w = Math.sqrt(1 - u * u), sp = (6 + 22 * Math.random()) * Math.sqrt(boost); fx.spawn({ kind: q % 3 ? 3 : 1, x: p.x + rnd(R * 0.4), y: p.y + rnd(R * 0.5), z: p.z + rnd(R * 0.4), vx: Math.cos(g) * w * sp, vy: u * sp + 3, vz: Math.sin(g) * w * sp, life: 0.6 + 1.1 * Math.random(), size: [0.26, 0.05], colour: pick(PALE), drag: 0.9, grav: -7 }); }
      fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.24, size: [R * 0.5, R * 1.5], colour: [0.75, 0.95, 1], alpha: 0.3 });
    }
    crackAt(centres, R); cracks.visible = true;
    // (and the ground under it is scored where it stood)
    const ga = world.ground(a.x, a.z), gb = world.ground(b.x, b.z);
    if (world.digs && L > 2 && ga > world.water && gb > world.water) { world.gash([[a.x, a.z], [b.x, b.z]], 0.6 + 0.04 * L, 0.5 + 0.25 * boost); for (let i = 1; i < n; i += 2) { const p = tmp.copy(a).lerp(b, i / n); ruin?.heave?.(p.x, p.z, 1.3, { sods: 2, clods: 5, power: 0.7 }); } }
    sky.mid.copy(a).lerp(b, 0.5); sky.bang = 0; sky.bangS = clamp(0.5 + L / 30, 0.5, 1.4) * Math.sqrt(boost);
    ringOut(sky.mid, 40 + 2 * L, 0.5 + 0.3 * Math.min(1, L / 20)); white = Math.max(white, 0.08); freeze(0.09, false);
    shakeTrees(sky.mid, 20 + L, 1);
    sky.stored = 0;
    return 1.4;
  }
  function skyStep(dt, realDt) {
    crack.k = 0; sheet.k = 0;
    const held = sky.hold > 0;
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
      cracks.material.opacity = sky.bang < 0.12 ? 1 : Math.max(0, 1 - (sky.bang - 0.12) / 2.2) ** 1.5;
      if (sky.bang >= 2.4) cracks.visible = false;
      if (sky.bang < 0.7) { const u = sky.bang / 0.7; lit(sky.mid, 70, [2.2, 2.8, 3.4], (1 - u) ** 2 * sky.bangS); shake = Math.max(shake, 1.1 * sky.bangS * (1 - u) * near(sky.mid)); Object.assign(warps[1], { r: (5 + 9 * sky.bangS) * (0.3 + u), k: -1.0 * (1 - u) ** 2 }); warps[1].p.copy(sky.mid); }
    }
  }

  // --- circles of light, and a beam from each ---
  // One circle at the staff for a touch of the button; held, more and more open in the air about whoever casts,
  // dozens of them. Let go, every one sends a thin straight beam at what is aimed at, a moment apart.
  for (const r of rays) r.mesh.visible = false;
  const MOST = 48, ray = { hold: 0, open: 0, circles: [], shots: [], live: [] }, m4 = new THREE.Matrix4(), bx = V(), by = V(), bz = V();
  const ringK = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1), ringGeo = new THREE.PlaneGeometry(1, 1);
  ringGeo.setAttribute('aK', ringK);
  const rings = new THREE.InstancedMesh(ringGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute float aK; varying vec2 vP; varying float vK; void main() { vP = (uv - 0.5) * 2.0; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP; varying float vK;
      float tri(vec2 p, float r) { const float k = 1.7320508; p.x = abs(p.x) - r; p.y = p.y + r / k; if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0; p.x -= clamp(p.x, -2.0 * r, 0.0); return -length(p) * sign(p.y); }
      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        float ring = (1.0 - smoothstep(0.0, 0.035, abs(r - 0.93))) + (1.0 - smoothstep(0.0, 0.02, abs(r - 0.8))) * 0.8;
        float star = min(abs(tri(vP, 0.5)), abs(tri(vec2(vP.x, -vP.y), 0.5))), lines = 1.0 - smoothstep(0.015, 0.05, star);
        float a = ring + lines + 0.16 * (1.0 - smoothstep(0.0, 0.93, r)) + 0.5 * exp(-r * r * 30.0);
        gl_FragColor = vec4(mix(vec3(0.75, 0.6, 1.0), vec3(1.0), clamp(a, 0.0, 1.0)) * a * vK * 1.5, 1.0);
      }`,
  }), MOST);
  rings.frustumCulled = false; rings.count = 0; rings.renderOrder = 11; scene.add(rings);
  const boltGeo = new THREE.BufferGeometry(), boltFade = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
  boltGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1, 0, -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1], 3));
  boltGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  boltGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); boltGeo.setAttribute('aFade', boltFade);
  const bolts = new THREE.InstancedMesh(boltGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute float aFade; varying float vX; varying float vF; void main() { vX = uv.x; vF = aFade; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying float vX; varying float vF; void main() { float f = clamp(1.0 - abs(vX * 2.0 - 1.0), 0.0, 1.0), core = pow(f, 7.0); gl_FragColor = vec4((mix(vec3(0.5, 0.25, 1.0), vec3(1.0, 0.95, 1.0), core) * (pow(f, 2.2) * 0.9 + core * 2.6)) * vF, 1.0); }`,
  }), MOST);
  bolts.frustumCulled = false; bolts.count = 0; bolts.renderOrder = 11; scene.add(bolts);
  /** While it is held there are so many circles: one at once, a dozen in a second, all of them in two. */
  function rayGrow() {
    const want = Math.min(MOST, 1 + Math.floor(12 * ray.hold * ray.hold));
    while (ray.circles.length < want) {
      const i = ray.circles.length, p = V();
      if (i === 0) p.copy(tip).addScaledVector(dir, 0.45);
      else { const right = tmp3.crossVectors(dir, UP).normalize(); p.copy(eye).addScaledVector(dir, 4.5 + 4 * Math.random()).addScaledVector(right, rnd(1) * 9).addScaledVector(UP, -1 + 6 * Math.random()); p.y = Math.max(p.y, floorAt(p.x, p.z) + 0.5); }
      ray.circles.push({ p, age: 0, out: 0, size: i === 0 ? 0.3 : 0.4 + 0.25 * Math.random() });
    }
  }
  function rayLoose() {
    rayGrow();
    const to = V().copy(eye).addScaledVector(dir, aimAt.none ? 90 : Math.min(aimAt.dist, 120)), n = ray.circles.length, spread = Math.min(1.6, 0.25 * Math.sqrt(n));
    ray.circles.forEach((c, i) => ray.shots.push({ c, wait: i * 0.014, to: to.clone().add(tmp.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(i ? spread : 0)) }));
    return 0.6 + 0.02 * n;
  }
  function rayStep(dt, realDt) {
    if (ray.hold > 0) { rayGrow(); lit(tip, 8 + 0.2 * ray.circles.length, [1.8, 1.6, 2.6], 0.3 + 0.02 * ray.circles.length); }
    // (loosed: each in its turn)
    for (let k = ray.shots.length - 1; k >= 0; k--) {
      const sh = ray.shots[k]; sh.wait -= dt;
      if (sh.wait > 0) continue;
      const from = sh.c.p, d = tmp.copy(sh.to).sub(from).normalize();
      ruin?.blast(sh.to, 2.4, 1.7); if (ruin?.touches(tmp2.copy(sh.to).addScaledVector(d, 1.8), 0.9)) ruin.blast(tmp2, 2.2, 1.3);
      const gy = world.ground(sh.to.x, sh.to.z);
      if (Math.abs(sh.to.y - gy) < 0.8 && gy > world.water && Math.random() < 0.3) world.mark(sh.to.x, sh.to.z, 1.1, 0, 0.8);
      sparks(sh.to, 18, 14, [[0.85, 0.8, 1], [1, 1, 1], [0.55, 0.45, 1]], 0.6);
      fx.spawn({ kind: 6, x: sh.to.x, y: sh.to.y, z: sh.to.z, life: 0.16, size: [0.8, 4], colour: [0.85, 0.8, 1], alpha: 0.6 });
      ray.live.push({ a: from.clone(), b: sh.to.clone(), t: 0 }); if (ray.live.length > MOST) ray.live.shift();
      sh.c.out = 1e-4;
      white = Math.max(white, 0.03); kickNow = Math.max(kickNow, 0.3);
      shake = Math.max(shake, 0.2 * near(sh.to) + 0.04);
      ray.shots.splice(k, 1);
    }
    // (the circles: each opens with a start, faces the way that is aimed, and is gone a little after it has loosed)
    const idle = ray.hold <= 0 && !ray.shots.length, right = bx.crossVectors(dir, UP).normalize(), up2 = by.crossVectors(right, dir).normalize();
    let n = 0;
    for (let k = ray.circles.length - 1; k >= 0; k--) {
      const c = ray.circles[k]; c.age += realDt;
      if (c.out > 0 || idle) c.out += dt;
      if (c.out > 0.3) { ray.circles.splice(k, 1); continue; }
      const pop = Math.min(1, c.age * 7), sz = c.size * (0.5 + 0.5 * pop + 0.25 * Math.sin(Math.min(1, c.age * 7) * Math.PI));
      m4.makeBasis(tmp.copy(right).multiplyScalar(sz * 2), tmp2.copy(up2).multiplyScalar(sz * 2), dir).setPosition(c.p);
      rings.setMatrixAt(n, m4); ringK.array[n] = pop * (1 - c.out / 0.3); n++;
    }
    rings.count = n; rings.visible = n > 0;
    if (n) { rings.instanceMatrix.needsUpdate = true; ringK.needsUpdate = true; }
    // (the beams: a hard thin line that is gone in a quarter of a second)
    n = 0;
    for (let k = ray.live.length - 1; k >= 0; k--) {
      const b = ray.live[k]; b.t += dt;
      const u = b.t / 0.26;
      if (u >= 1) { ray.live.splice(k, 1); continue; }
      bz.copy(b.b).sub(b.a); const w = 0.34 * (1 - u) ** 1.2 + 0.03;
      tmp.crossVectors(bz, UP).normalize().multiplyScalar(w); tmp2.crossVectors(tmp, bz).normalize().multiplyScalar(w);
      m4.makeBasis(tmp, tmp2, bz).setPosition(b.a);
      bolts.setMatrixAt(n, m4); boltFade.array[n] = (1 - u) ** 0.7; n++;
      if (k % 6 === 0) lit(b.b, 22, [2.0, 1.8, 3.0], 1 - u);
    }
    bolts.count = n; bolts.visible = n > 0;
    if (n) { bolts.instanceMatrix.needsUpdate = true; boltFade.needsUpdate = true; }
  }
  let kickNow = 0;

  const tmp = V(), tmp2 = V(), tmp3 = V(), quat = new THREE.Quaternion(), FWD = V(0, 0, 1);
  const none = { power: 1, circle: 0, kick: 0 };

  const api = {
    light, warps, crack, sheet, tint,
    get pace() { return pace; }, get shake() { return shake; }, get fov() { return fov; }, get dark() { return dark; }, get white() { return white; }, get ink() { return ink; },
    /** How far the spell in hand is gathered, 0 to 1 (for the rim of its medallion). */
    get charge() { return charge; },
    /** What the spell in hand should be called just now, if not by its own name (the purple, by how far it is gathered). */
    get label() { return label; },
    get busy() { return blue.on || red.on || back.on || pur.on || ray.shots.length > 0 || ray.live.length > 0 || boom.t < 1.3; },
    /** Told each frame where the eye is, the way it looks, where the staff's head is, and what it points at. */
    aim(e, d, t, hit) { eye.copy(e); dir.copy(d); tip.copy(t); aimAt.dist = hit.dist; aimAt.none = Boolean(hit.none); },
    /** The spell in hand is one of these: `down` is whether it is being cast. Gives back what the staff should show. */
    cast(key, down, dt) {
      const pressed = down && !was; was = down;
      let power = 1, circle = 0, kick = 0;
      charge = 0; label = null;
      if (key === 'blue' || key === 'blueMax') {
        const follow = key === 'blueMax';
        if (down && !blue.on && cool <= 0 && !hole?.busy) blueGo(follow);
        if (blue.on && blue.end <= 0) {
          if (!down || blue.held > (follow ? 12 : 9)) blue.end = 1e-4;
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
        else if (sky.hold > 0) { if (sky.hold > 0.15) { kick = skyBreak(); cool = 1.0; } sky.hold = 0; }
      } else if (key === 'ray') {
        if (down && cool <= 0 && !ray.shots.length) { ray.hold += dt; charge = clamp(ray.circles.length / MOST); power = 1.3 + 1.6 * charge; circle = 0.4 + 0.6 * charge; }
        else if (ray.hold > 0) { kick = rayLoose(); cool = 0.25; ray.hold = 0; }
      }
      if (kickNow > 0) { kick = Math.max(kick, kickNow); kickNow = 0; }
      none.power = power; none.circle = circle; none.kick = kick;
      return none;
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
    drop() { if (blue.on && blue.end <= 0) blue.end = 1e-4; red.hold = 0; back.hold = 0; pur.hold = 0; sky.hold = 0; sky.stored = 0; ray.hold = 0; ray.open = 0; was = false; },
    /** All of it comes to nothing (the meadow is being put back). */
    reset() {
      if (fx.attract === pull) fx.attract = null;
      if (blue.on) { U.uHole.value.w = 0; U.uPush.value[3].w = 0; }
      blue.on = red.on = back.on = pur.on = false; red.hold = back.hold = pur.hold = sky.hold = 0; sky.stored = 0; sky.k = 0; sky.bang = 9; cloth.visible = false; cracks.visible = false; ray.circles.length = 0; rings.count = 0; bolts.count = 0; sheet.k = 0; ray.hold = 0; ray.open = 0; ray.shots.length = 0; ray.live.length = 0; boom.t = 9; burstT = 9; ring.on = false; ring.k = 0;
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
