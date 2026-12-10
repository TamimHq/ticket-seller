/** Drag-to-look 360 degree viewer. A single WebGL quad, no 3D library. */
export class Pano {
  yaw = 0; pitch = -0.1;
  private gl: WebGL2RenderingContext | null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private vy = 0; private vp = 0; private drag: { x: number; y: number } | null = null;
  private on = false; private flip = 1; private loaded = '';
  onDrag: () => void = () => {};
  static fovY(aspect: number) { const v = (78 * Math.PI) / 180; return aspect <= 16 / 9 ? v : 2 * Math.atan((Math.tan(v / 2) * (16 / 9)) / aspect); }

  constructor(private cv: HTMLCanvasElement) {
    const gl = (this.gl = cv.getContext('webgl2', { antialias: false })); if (!gl) return;
    const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nout vec2 p;void main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;p=v;gl_Position=vec4(v,0,1);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;in vec2 p;out vec4 o;uniform sampler2D t;uniform vec4 c;uniform vec2 f;void main(){vec3 d=normalize(vec3(p.x*f.x*c.z,p.y*f.y,1.));float a=-c.y,b=c.x;d.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*d.yz*vec2(1.);d=vec3(d.x,d.y,d.z);float u=(atan(d.x,d.z)+b)/6.2831853+.5,v=.5-asin(clamp(d.y,-1.,1.))/3.14159265;o=vec4(textureLod(t,vec2(u,v),0.).rgb,1.);}'));
    gl.linkProgram(pr); gl.useProgram(pr);
    for (const n of ['c', 'f']) this.u[n] = gl.getUniformLocation(pr, n);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    cv.addEventListener('pointerdown', (e) => { this.drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); this.vy = this.vp = 0; });
    cv.addEventListener('pointermove', (e) => { if (!this.drag) return; const k = Pano.fovY(1) / cv.clientHeight; this.vy = -(e.clientX - this.drag.x) * k; this.vp = (e.clientY - this.drag.y) * k; this.turn(this.vy, this.vp); this.drag = { x: e.clientX, y: e.clientY }; this.onDrag(); });
    for (const k of ['pointerup', 'pointercancel'] as const) cv.addEventListener(k, () => (this.drag = null));
    addEventListener('keydown', (e) => { if (!this.on || (e.target as HTMLElement).tagName === 'INPUT') return; const d: Record<string, [number, number]> = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }; if (d[e.key]) { this.turn(...d[e.key]); this.onDrag(); } });
  }
  turn(y: number, p: number) { this.yaw += y * this.flip; this.pitch = Math.max(-0.9, Math.min(0.9, this.pitch + p)); }
  /** The picture, ready to show. Null when WebGL is missing. */
  async load(src: string) {
    if (!this.gl) return false; if (this.loaded === src) return true;
    const im = new Image(); im.src = src; try { await im.decode(); } catch { return false; }
    this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGB, this.gl.RGB, this.gl.UNSIGNED_BYTE, im); this.loaded = src; return true;
  }
  show(yaw: number, pitch: number, flip: boolean) { this.yaw = yaw; this.pitch = pitch; this.vy = this.vp = 0; this.flip = flip ? -1 : 1; this.cv.classList.add('on'); if (!this.on) { this.on = true; this.frame(); } }
  hide() { this.on = false; this.cv.classList.remove('on'); }
  private frame() {
    if (!this.on || !this.gl) return;
    const gl = this.gl, r = Math.min(devicePixelRatio, 1.5), w = Math.round(this.cv.clientWidth * r), h = Math.round(this.cv.clientHeight * r);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; gl.viewport(0, 0, w, h); }
    if (!this.drag) { this.turn(this.vy, this.vp); this.vy *= 0.93; this.vp *= 0.93; }
    const t = Math.tan(Pano.fovY(w / h) / 2); gl.uniform2f(this.u.f, (t * w) / h, t); gl.uniform4f(this.u.c, this.yaw, this.pitch, this.flip, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); requestAnimationFrame(() => this.frame());
  }
}
