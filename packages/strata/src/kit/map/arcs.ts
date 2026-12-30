/**
 * Raised lines for `GeoMap`, as one MapLibre custom layer (canvas chunk only):
 * links raised into arcs, the stems under raised points, and raised trails.
 *
 * MapLibre's own line layers lie on the ground, so anything with a height is
 * drawn here: each path is a strip of screen-space quads (a constant width in
 * pixels at any tilt), projected by the engine's own shader prelude so the
 * same code draws on the flat map and on the globe, through the transition
 * between them, and clipped at the globe's horizon.
 *
 * Heights are metres. On the flat map the engine wants mercator units
 * (`MercatorCoordinate.fromLngLat(ll, h).z`); on the globe it wants metres;
 * both are uploaded and the shader picks by the `GLOBE` define.
 *
 * A state's dash is drawn by cutting the path in segment units, so it reads
 * at any zoom without a texture (the same four dashes as the key: solid,
 * dashed, dotted, dash-dot).
 */
import type { MercatorCoordinate, CustomLayerInterface, CustomRenderMethodInput, MapLibre } from './GeoMapCanvas';
import { arcHeights } from './geodesy';
import type { LonLat } from './model';

export interface RaisedPath {
  /** Longitudes continuous (see `unwrapPath`). */
  ll: LonLat[];
  /** Metres at each point. */
  h: number[];
  /** Premultiplied or not: straight RGBA 0–1; premultiplied on upload. */
  rgba: [number, number, number, number];
  /** Pixels. */
  width: number;
  /** Index into `DASHES`: 0 solid, 1 dashed, 2 dotted, 3 dash-dot. */
  dash: number;
}

/** The heights along a link: its ends' heights blended, plus the arc. */
export function linkHeights(n: number, from: number, to: number, apex: number): number[] {
  const arc = arcHeights(n, apex);
  return arc.map((a, i) => a + from + ((to - from) * i) / Math.max(1, n - 1));
}

const FLOATS = 16; // pos2 z m | next2 nz nm | side u dash width | rgba4
const STRIDE = FLOATS * 4;

const VS = (prelude: string, define: string) => `#version 300 es
${prelude}
${define}
in vec2 a_pos; in float a_z; in float a_m;
in vec2 a_next; in float a_nz; in float a_nm;
in float a_side; in float a_u; in float a_dash; in float a_width;
in vec4 a_color;
uniform vec2 u_view;
uniform float u_ratio;
out vec4 v_color; out float v_u; out float v_dash;
vec4 P(vec2 p, float z, float m) {
#ifdef GLOBE
  return projectTileFor3D(p, m);
#else
  return projectTileFor3D(p, z);
#endif
}
void main() {
  vec4 c = P(a_pos, a_z, a_m); vec4 n = P(a_next, a_nz, a_nm);
  v_color = a_color; v_u = a_u; v_dash = a_dash;
  if (c.w <= 0.0 || n.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 sc = c.xy / c.w * u_view; vec2 sn = n.xy / n.w * u_view;
  vec2 d = sn - sc; float len = length(d); d = len > 0.0 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-d.y, d.x) * a_side * a_width * u_ratio * 0.5;
  gl_Position = vec4((sc + nrm) / u_view * c.w, c.z, c.w);
}`;

const FS = `#version 300 es
precision highp float;
in vec4 v_color; in float v_u; in float v_dash;
out vec4 o;
void main() {
  float on = 1.0;
  if (v_dash > 0.5 && v_dash < 1.5) on = step(fract(v_u / 2.0), 0.6);
  else if (v_dash > 1.5 && v_dash < 2.5) on = step(fract(v_u), 0.35);
  else if (v_dash > 2.5) { float f = fract(v_u / 3.0); on = (f < 0.45 || (f > 0.6 && f < 0.75)) ? 1.0 : 0.0; }
  if (on < 0.5) discard;
  o = v_color;
}`;

interface Program {
  p: WebGLProgram;
  u: (n: string) => WebGLUniformLocation | null;
  a: (n: string) => number;
}

/** One custom layer holding every raised path of the map. */
export class RaisedLayer implements CustomLayerInterface {
  readonly id: string;
  readonly type = 'custom' as const;
  readonly renderingMode = '3d' as const;
  private map: MapLibre | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private vbo: WebGLBuffer | null = null;
  private ibo: WebGLBuffer | null = null;
  private count = 0;
  private dirty = true;
  private paths: RaisedPath[] = [];
  private programs = new Map<string, Program>();
  /** The last frame's matrix and whether it was the globe: to place buttons on raised things. */
  last: { matrix: Float64Array | number[]; globe: boolean } | null = null;

  /** The engine's `MercatorCoordinate`, passed in by the canvas: only the canvas chunk loads the engine. */
  private readonly mercator: typeof MercatorCoordinate;

  constructor(id: string, mercator: typeof MercatorCoordinate) { this.id = id; this.mercator = mercator; }

  setPaths(paths: RaisedPath[]): void {
    this.paths = paths;
    this.dirty = true;
    this.map?.triggerRepaint();
  }

  onAdd(map: MapLibre, gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    this.map = map;
    this.gl = gl as WebGL2RenderingContext;
    this.vbo = gl.createBuffer();
    this.ibo = gl.createBuffer();
    this.dirty = true;
  }

  onRemove(): void {
    const gl = this.gl;
    if (gl) {
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.ibo) gl.deleteBuffer(this.ibo);
      for (const pr of this.programs.values()) gl.deleteProgram(pr.p);
    }
    this.programs.clear();
    this.vbo = null; this.ibo = null; this.gl = null; this.map = null; this.last = null;
  }

  private upload(gl: WebGL2RenderingContext) {
    const verts: number[] = []; const idx: number[] = [];
    for (const path of this.paths) {
      const n = Math.min(path.ll.length, path.h.length);
      if (n < 2) continue;
      const m = path.ll.slice(0, n).map((ll, i) => { const c = this.mercator.fromLngLat(ll, path.h[i]); return [c.x, c.y, c.z, path.h[i]]; });
      const [r, g, b, a] = path.rgba;
      const base = verts.length / FLOATS;
      for (let i = 0; i < n; i++) {
        const j = i < n - 1 ? i + 1 : i - 1; const flip = i < n - 1 ? 1 : -1;
        for (const side of [1, -1]) {
          verts.push(m[i][0], m[i][1], m[i][2], m[i][3], m[j][0], m[j][1], m[j][2], m[j][3], side * flip, i, path.dash, path.width, r * a, g * a, b * a, a);
        }
      }
      for (let i = 0; i < n - 1; i++) {
        const v = base + 2 * i;
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.DYNAMIC_DRAW);
    this.count = idx.length;
    this.dirty = false;
  }

  private program(gl: WebGL2RenderingContext, variant: string, prelude: string, define: string): Program {
    const have = this.programs.get(variant);
    if (have) return have;
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Raised lines: ${gl.getShaderInfoLog(s) ?? 'shader failed'}`);
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VS(prelude, define)));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Raised lines: ${gl.getProgramInfoLog(p) ?? 'link failed'}`);
    const uc = new Map<string, WebGLUniformLocation | null>(); const ac = new Map<string, number>();
    const pr: Program = {
      p,
      u: (n) => { if (!uc.has(n)) uc.set(n, gl.getUniformLocation(p, n)); return uc.get(n)!; },
      a: (n) => { if (!ac.has(n)) ac.set(n, gl.getAttribLocation(p, n)); return ac.get(n)!; },
    };
    this.programs.set(variant, pr);
    return pr;
  }

  render(glIn: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput): void {
    const gl = glIn as WebGL2RenderingContext;
    const sd = args.shaderData; const pd = args.defaultProjectionData;
    this.last = { matrix: pd.mainMatrix as unknown as number[], globe: sd.define.includes('GLOBE') };
    if (this.dirty) this.upload(gl);
    if (!this.count || !this.map) return;
    const pr = this.program(gl, sd.variantName, sd.vertexShaderPrelude, sd.define);
    gl.useProgram(pr.p);
    gl.uniformMatrix4fv(pr.u('u_projection_matrix'), false, new Float32Array(pd.mainMatrix as unknown as number[]));
    const fb = pr.u('u_projection_fallback_matrix'); if (fb) gl.uniformMatrix4fv(fb, false, new Float32Array(pd.fallbackMatrix as unknown as number[]));
    const tm = pr.u('u_projection_tile_mercator_coords'); if (tm) gl.uniform4f(tm, ...(pd.tileMercatorCoords as [number, number, number, number]));
    const cp = pr.u('u_projection_clipping_plane'); if (cp) gl.uniform4f(cp, ...(pd.clippingPlane as [number, number, number, number]));
    const tr = pr.u('u_projection_transition'); if (tr) gl.uniform1f(tr, pd.projectionTransition);
    const c = this.map.getCanvas();
    gl.uniform2f(pr.u('u_view'), c.width / 2, c.height / 2);
    gl.uniform1f(pr.u('u_ratio'), c.width / Math.max(1, c.clientWidth || c.width));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    const at = (n: string, size: number, off: number) => {
      const l = pr.a(n);
      if (l < 0) return;
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, STRIDE, off * 4);
    };
    at('a_pos', 2, 0); at('a_z', 1, 2); at('a_m', 1, 3);
    at('a_next', 2, 4); at('a_nz', 1, 6); at('a_nm', 1, 7);
    at('a_side', 1, 8); at('a_u', 1, 9); at('a_dash', 1, 10); at('a_width', 1, 11);
    at('a_color', 4, 12);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
  }

  /**
   * Where a raised point lands on screen (CSS px), from the last frame's
   * matrix: on the flat map only (the globe's matrix is per tile), else null.
   */
  project(ll: LonLat, h: number, width: number, height: number): { x: number; y: number } | null {
    if (!this.last || this.last.globe) return null;
    const c = this.mercator.fromLngLat(ll, h);
    const m = this.last.matrix;
    const x = m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12];
    const y = m[1] * c.x + m[5] * c.y + m[9] * c.z + m[13];
    const w = m[3] * c.x + m[7] * c.y + m[11] * c.z + m[15];
    if (!(w > 0)) return null;
    return { x: ((x / w + 1) / 2) * width, y: ((1 - y / w) / 2) * height };
  }
}
