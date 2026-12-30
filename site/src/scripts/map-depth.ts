/**
 * The three.js part of a map: lit balls and bent fibres, one draw call each. It is loaded after the first picture is on
 * screen. The view itself (turn, zoom, what is bright) is worked out in map.ts; this file only paints what it is told.
 * One unit is one pixel at the middle of the map, so names drawn on the canvas above sit exactly on their dots.
 */
import {
  BufferAttribute, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector2, WebGLRenderer,
} from 'three';

export interface View { scale: number; x: number; y: number; z: number; tall: number; yaw: number; pitch: number; depth: number }
export type Depth = Awaited<ReturnType<typeof open>>;

const DOTS = /* glsl */ `
  attribute vec4 at; attribute vec4 tint; attribute vec2 look;
  varying vec2 uvs; varying vec4 paint; varying vec2 kind;
  void main() {
    vec4 p = modelViewMatrix * vec4(at.xyz, 1.0);
    float reach = at.w * look.y + 1.5;
    p.xy += position.xy * reach;
    uvs = position.xy * reach / at.w; paint = tint; kind = look;
    gl_Position = projectionMatrix * p;
  }`;
const BALL = /* glsl */ `
  uniform float depth;
  varying vec2 uvs; varying vec4 paint; varying vec2 kind;
  void main() {
    bool box = kind.x > 0.5;
    vec2 q = abs(uvs);
    float d = box ? length(max(q - 0.55, 0.0)) / 0.33 + min(max(q.x, q.y) - 0.55, 0.0) : length(uvs);
    float edge = max(fwidth(d), 0.001);
    float core = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, d);
    float halo = (1.0 - smoothstep(0.9, kind.y, length(uvs))) * 0.28 * depth;
    vec3 n = box ? normalize(vec3(uvs * 0.7, 1.0)) : vec3(uvs, sqrt(max(0.0, 1.0 - dot(uvs, uvs))));
    float light = max(dot(n, normalize(vec3(-0.45, 0.6, 0.75))), 0.0);
    vec3 lit = paint.rgb * mix(1.0, 0.6 + 0.5 * light, depth) + depth * 0.32 * pow(light, 22.0);
    gl_FragColor = vec4(mix(paint.rgb, lit, core), max(core, halo) * paint.a);
  }`;
const FIBRES = /* glsl */ `
  attribute vec3 from; attribute vec3 over; attribute vec3 to; attribute vec4 tint; attribute float thick;
  uniform vec2 size;
  varying vec4 paint; varying float off; varying float half_;
  void main() {
    float t = position.x;
    vec3 q = mix(mix(from, over, t), mix(over, to, t), t);
    vec3 dq = (1.0 - t) * (over - from) + t * (to - over);
    vec4 p = modelViewMatrix * vec4(q, 1.0);
    vec4 a = projectionMatrix * p, b = projectionMatrix * modelViewMatrix * vec4(q + dq * 0.02, 1.0);
    vec2 way = (b.xy / b.w - a.xy / a.w) * size;
    way = length(way) > 0.0001 ? normalize(way) : vec2(1.0, 0.0);
    half_ = thick * 0.5 * size.y * projectionMatrix[1][1] * 0.5 / -p.z;
    off = position.y * (half_ + 1.0);
    a.xy += vec2(-way.y, way.x) * off * 2.0 / size * a.w;
    paint = tint; gl_Position = a;
  }`;
const FIBRE = /* glsl */ `
  varying vec4 paint; varying float off; varying float half_;
  void main() { gl_FragColor = vec4(paint.rgb, paint.a * clamp(half_ + 0.5 - abs(off), 0.0, 1.0)); }`;

const instanced = (corners: number[], index: number[], parts: Record<string, number>, count: number) => {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  g.setIndex(index);
  g.instanceCount = count;
  const out: Record<string, InstancedBufferAttribute> = {};
  for (const [name, n] of Object.entries(parts)) {
    out[name] = new InstancedBufferAttribute(new Float32Array(count * n), n);
    out[name].setUsage(DynamicDrawUsage);
    g.setAttribute(name, out[name]);
  }
  return { g, parts: out };
};

export async function open(canvas: HTMLCanvasElement, dots: number, lines: number, eye: number, lost: () => void) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost(); }, { once: true });
  const camera = new PerspectiveCamera(45, 1, 10, eye * 4);
  camera.position.z = eye;
  const size = { value: new Vector2(1, 1) }, depth = { value: 0 };
  const turn = new Group(), scene = new Scene();
  scene.add(turn);

  const STEPS = 14, strip: number[] = [], order: number[] = [];
  for (let i = 0; i <= STEPS; i++) {
    strip.push(i / STEPS, -1, 0, i / STEPS, 1, 0);
    if (i) { const k = i * 2; order.push(k - 2, k - 1, k, k, k - 1, k + 1); }
  }
  const fibres = instanced(strip, order, { from: 3, over: 3, to: 3, tint: 4, thick: 1 }, lines);
  const balls = instanced([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], { at: 4, tint: 4, look: 2 }, dots);
  const usual = { transparent: true, depthTest: false, depthWrite: false, side: 2 as const };
  const under = new Mesh(fibres.g, new ShaderMaterial({ vertexShader: FIBRES, fragmentShader: FIBRE, uniforms: { size }, ...usual }));
  const above = new Mesh(balls.g, new ShaderMaterial({ vertexShader: DOTS, fragmentShader: BALL, uniforms: { depth }, ...usual }));
  above.renderOrder = 1;
  for (const mesh of [under, above]) { mesh.frustumCulled = false; turn.add(mesh); }

  return {
    fibres: fibres.parts, balls: balls.parts,
    resize(wide: number, high: number, dpr: number) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(wide, high, false);
      size.value.set(wide, high);
      camera.aspect = wide / high;
      camera.fov = (2 * Math.atan(high / 2 / eye) * 180) / Math.PI;
      camera.updateProjectionMatrix();
    },
    paint(v: View, moved: boolean) {
      if (moved) for (const k of ['from', 'over', 'to']) fibres.parts[k].needsUpdate = true;
      for (const k of ['tint', 'thick']) fibres.parts[k].needsUpdate = true;
      for (const k of ['at', 'tint', 'look']) balls.parts[k].needsUpdate = true;
      depth.value = v.depth;
      turn.rotation.set(v.pitch * v.depth, v.yaw * v.depth, 0);
      for (const mesh of [under, above]) {
        mesh.scale.set(v.scale, -v.scale, Math.max(v.tall, 1e-6));
        mesh.position.set(-v.x * v.scale, v.y * v.scale, -v.z * v.tall);
      }
      renderer.render(scene, camera);
    },
    close() { renderer.dispose(); },
  };
}
