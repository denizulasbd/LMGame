// (G) WebGL son işlem kanalı. Oyun her kareyi bugünkü gibi 2D tuvale çizer; bu sınıf o kareyi doku olarak alır,
// shader'larla ışık, su yansıması, parıltı (bloom), renk ve kenar kararması ekler ve sonucu aynı tuvale geri basar.
// Geçişler:
//   1. sahne : sahne + ışık haritası + su maskesi + nesne aynası (WaterReflections) -> A (tam çözünürlük)
//   2. parlak: A'nın parlak yerleri -> B (küçük çözünürlük), 3. bulanıklaştırma B <-> C (yatay / dikey)
//   4. son   : A + B (parıltı), renk ayarı, kenar kararması -> ekran
// WebGL yoksa ya da bir hata olursa `failed` olur; çağıran klasik görünüme döner.
import { BLOOM, VIGNETTE, WATER } from '../data/graphics.js';

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
`;

const SCENE_FRAG = `${PRECISION}
uniform sampler2D u_scene;
uniform sampler2D u_light;
uniform sampler2D u_mask;
uniform sampler2D u_refl;
uniform vec2 u_res;
uniform vec2 u_camPx;
uniform float u_zoom;
uniform float u_tile;
uniform vec2 u_maskOrigin;
uniform vec2 u_maskSize;
uniform float u_time;
uniform float u_lightOn;
uniform vec3 u_ambient;
uniform float u_lightGain;
uniform float u_airGlow;
uniform float u_water;
uniform float u_day;
uniform float u_night;
uniform vec3 u_waterTint;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec3 col = texture2D(u_scene, v_uv).rgb;
  vec3 L = u_lightOn > 0.5 ? texture2D(u_light, v_uv).rgb : vec3(0.0);
  vec2 sp = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  vec2 world = (sp + u_camPx) / u_zoom;

  if (u_water > 0.0) {
    vec2 tile = floor(world / u_tile);
    vec2 mc = (tile - u_maskOrigin + 0.5) / u_maskSize;
    if (mc.x > 0.0 && mc.y > 0.0 && mc.x < 1.0 && mc.y < 1.0) {
      vec4 m = texture2D(u_mask, mc);
      if (m.r > 0.5) {
        // Yalnızca suyun mavi pikselleri (kıyı köpüğü, kayık, iskele etkilenmez)
        float wet = smoothstep(0.06, 0.2, col.b - max(col.r, col.g * 0.85));
        float py = floor(world.y);
        float ripple = floor(sin(py * ${WATER.rippleFreq.toFixed(3)} + u_time * ${WATER.rippleSpeed.toFixed(3)}) * ${WATER.ripple.toFixed(3)} + 0.5);
        vec4 refl = texture2D(u_refl, v_uv + vec2(ripple * u_zoom / u_res.x, 0.0));
        vec3 rc = mix(refl.rgb, u_waterTint, ${WATER.tintMix.toFixed(3)});
        col = mix(col, rc, refl.a * wet * u_water * ${WATER.reflect.toFixed(3)});
        // Gündüz güneş pırıltısı
        float glint = step(1.0 - ${WATER.sparkleDensity.toFixed(4)}, hash(vec2(floor(world.x * 0.5), py) + floor(u_time * 3.0) * vec2(3.1, 1.7)));
        col += glint * wet * u_day * u_water * ${WATER.sparkle.toFixed(3)};
        // Gece ışıklar suda parlar (kıyıdaki ışığın yansıması + yakındaki ışığın parlaması)
        if (u_lightOn > 0.5) col += L * wet * u_water * u_night * ${WATER.lightReflect.toFixed(3)};
      }
    }
  }

  if (u_lightOn > 0.5) {
    // Üst üste binen ışıklar yumuşakça doyar (beyaza patlamaz)
    vec3 Ls = 1.0 - exp(-L * 1.6);
    col = col * (u_ambient + Ls * u_lightGain) + Ls * u_airGlow;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const BRIGHT_FRAG = `${PRECISION}
uniform sampler2D u_src;
uniform vec2 u_texel;
uniform float u_threshold;
uniform float u_knee;
void main() {
  vec3 c = texture2D(u_src, v_uv + u_texel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(u_src, v_uv + u_texel * vec2(1.0, -1.0)).rgb;
  c += texture2D(u_src, v_uv + u_texel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(u_src, v_uv + u_texel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - u_threshold + u_knee, 0.0, 2.0 * u_knee);
  soft = soft * soft / (4.0 * u_knee + 0.0001);
  float w = max(soft, br - u_threshold) / max(br, 0.0001);
  gl_FragColor = vec4(c * w, 1.0);
}`;

const BLUR_FRAG = `${PRECISION}
uniform sampler2D u_src;
uniform vec2 u_dir;
void main() {
  vec3 c = texture2D(u_src, v_uv).rgb * 0.227027;
  c += texture2D(u_src, v_uv + u_dir * 1.3846154).rgb * 0.3162162;
  c += texture2D(u_src, v_uv - u_dir * 1.3846154).rgb * 0.3162162;
  c += texture2D(u_src, v_uv + u_dir * 3.2307692).rgb * 0.0702703;
  c += texture2D(u_src, v_uv - u_dir * 3.2307692).rgb * 0.0702703;
  gl_FragColor = vec4(c, 1.0);
}`;

const FINAL_FRAG = `${PRECISION}
uniform sampler2D u_src;
uniform sampler2D u_bloom;
uniform vec2 u_res;
uniform float u_bloomGain;
uniform float u_grade;
uniform float u_sat;
uniform float u_contrast;
uniform vec3 u_warm;
uniform vec3 u_hazeColor;
uniform float u_haze;
uniform float u_vignette;
void main() {
  vec3 c = texture2D(u_src, v_uv).rgb;
  if (u_bloomGain > 0.0) c += texture2D(u_bloom, v_uv).rgb * u_bloomGain;
  if (u_grade > 0.0) {
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    vec3 g = mix(vec3(lum), c, u_sat);
    g = (g - 0.5) * u_contrast + 0.5;
    g *= u_warm;
    g = mix(g, u_hazeColor * max(lum, 0.35) + g * 0.5, u_haze * (0.4 + 0.6 * v_uv.y));
    c = mix(c, g, u_grade);
  }
  if (u_vignette > 0.0) {
    vec2 d = (v_uv - 0.5) * 2.0;
    d.x *= mix(1.0, u_res.x / u_res.y, 0.5);
    float v = smoothstep(${VIGNETTE.inner.toFixed(3)}, ${VIGNETTE.outer.toFixed(3)}, length(d) * 0.75);
    c *= 1.0 - v * u_vignette * ${VIGNETTE.strength.toFixed(3)};
  }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`shader derlenemedi: ${gl.getShaderInfoLog(shader)}`);
  return shader;
}

function program(gl, vert, fragSource) {
  const p = gl.createProgram();
  gl.attachShader(p, vert);
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fragSource));
  gl.bindAttribLocation(p, 0, 'a_pos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader bağlanamadı: ${gl.getProgramInfoLog(p)}`);
  const uniforms = {};
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(p, i).name;
    uniforms[name] = gl.getUniformLocation(p, name);
  }
  return { p, u: uniforms };
}

export class PostFX {
  constructor() {
    this.failed = false;
    this.ready = false;
    this.canvas = document.createElement('canvas');
    this.gl = null;
    this.size = { w: 0, h: 0, bloomDiv: 0 };
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.failed = true;
    });
  }

  /** İlk kullanımda kurulur; başarısızsa false (failed). */
  init() {
    if (this.ready) return true;
    if (this.failed) return false;
    try {
      const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
      if (!gl) throw new Error('WebGL yok');
      this.gl = gl;
      const vert = compile(gl, gl.VERTEX_SHADER, VERT);
      this.scene = program(gl, vert, SCENE_FRAG);
      this.bright = program(gl, vert, BRIGHT_FRAG);
      this.blur = program(gl, vert, BLUR_FRAG);
      this.final = program(gl, vert, FINAL_FRAG);
      this.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.sceneTex = this.texture(gl.NEAREST);
      this.lightTex = this.texture(gl.LINEAR);
      this.maskTex = this.texture(gl.NEAREST);
      this.reflTex = this.texture(gl.NEAREST);
      this.clearTex = this.texture(gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, this.clearTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      this.blackTex = this.texture(gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, this.blackTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      this.ready = true;
      return true;
    } catch (error) {
      this.failed = true;
      throw error;
    }
  }

  texture(filter) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  target(w, h) {
    const gl = this.gl;
    const tex = this.texture(gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w, h };
  }

  freeTarget(t) {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fb);
  }

  resize(w, h, bloomDiv) {
    const s = this.size;
    if (s.w === w && s.h === h && s.bloomDiv === bloomDiv) return;
    this.canvas.width = w;
    this.canvas.height = h;
    for (const t of [this.a, this.b, this.c]) this.freeTarget(t);
    this.a = this.target(w, h);
    const bw = Math.max(1, Math.round(w / bloomDiv));
    const bh = Math.max(1, Math.round(h / bloomDiv));
    this.b = this.target(bw, bh);
    this.c = this.target(bw, bh);
    this.size = { w, h, bloomDiv };
  }

  upload(tex, source, flip) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  uploadMask(mask) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mask.w, mask.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask.data);
  }

  bind(unit, tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  draw(target) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, target ? target.w : this.size.w, target ? target.h : this.size.h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * Kareyi işler ve 2D tuvale geri basar.
   * @param {import('./Renderer.js').Renderer} renderer
   * @param {object} p hazırlanmış parametreler (GraphicsPipeline.frameParams)
   */
  apply(renderer, p) {
    const gl = this.gl;
    const { width: w, height: h } = renderer;
    this.resize(w, h, p.bloomDiv);
    this.upload(this.sceneTex, renderer.canvas, true);
    if (p.lightCanvas) this.upload(this.lightTex, p.lightCanvas, true);
    if (p.mask) this.uploadMask(p.mask);
    if (p.mask && p.reflCanvas) this.upload(this.reflTex, p.reflCanvas, true);

    // 1. Sahne
    const s = this.scene;
    gl.useProgram(s.p);
    this.bind(0, this.sceneTex);
    this.bind(1, p.lightCanvas ? this.lightTex : this.blackTex);
    this.bind(2, p.mask ? this.maskTex : this.blackTex);
    this.bind(3, p.mask && p.reflCanvas ? this.reflTex : this.clearTex);
    gl.uniform1i(s.u.u_refl, 3);
    gl.uniform1i(s.u.u_scene, 0);
    gl.uniform1i(s.u.u_light, 1);
    gl.uniform1i(s.u.u_mask, 2);
    gl.uniform2f(s.u.u_res, w, h);
    gl.uniform2f(s.u.u_camPx, p.camPx[0], p.camPx[1]);
    gl.uniform1f(s.u.u_zoom, p.zoom);
    gl.uniform1f(s.u.u_tile, p.tile);
    gl.uniform2f(s.u.u_maskOrigin, p.mask ? p.mask.x0 : 0, p.mask ? p.mask.y0 : 0);
    gl.uniform2f(s.u.u_maskSize, p.mask ? p.mask.w : 1, p.mask ? p.mask.h : 1);
    gl.uniform1f(s.u.u_time, p.time);
    gl.uniform1f(s.u.u_lightOn, p.lightOn ? 1 : 0);
    gl.uniform3fv(s.u.u_ambient, p.ambient);
    gl.uniform1f(s.u.u_lightGain, p.lightGain);
    gl.uniform1f(s.u.u_airGlow, p.airGlow);
    gl.uniform1f(s.u.u_water, p.mask ? p.water : 0);
    gl.uniform1f(s.u.u_day, p.day);
    gl.uniform1f(s.u.u_night, p.night);
    gl.uniform3fv(s.u.u_waterTint, WATER.tint);
    this.draw(this.a);

    // 2-3. Parıltı
    let bloomTex = this.blackTex;
    if (p.bloom > 0) {
      const b = this.bright;
      gl.useProgram(b.p);
      this.bind(0, this.a.tex);
      gl.uniform1i(b.u.u_src, 0);
      gl.uniform2f(b.u.u_texel, 1 / w, 1 / h);
      gl.uniform1f(b.u.u_threshold, p.bloomThreshold);
      gl.uniform1f(b.u.u_knee, BLOOM.knee);
      this.draw(this.b);
      const bl = this.blur;
      gl.useProgram(bl.p);
      gl.uniform1i(bl.u.u_src, 0);
      for (let i = 0; i < p.blurPasses; i++) {
        this.bind(0, this.b.tex);
        gl.uniform2f(bl.u.u_dir, (1 + i) / this.b.w, 0);
        this.draw(this.c);
        this.bind(0, this.c.tex);
        gl.uniform2f(bl.u.u_dir, 0, (1 + i) / this.b.h);
        this.draw(this.b);
      }
      bloomTex = this.b.tex;
    }

    // 4. Son
    const f = this.final;
    gl.useProgram(f.p);
    this.bind(0, this.a.tex);
    this.bind(1, bloomTex);
    gl.uniform1i(f.u.u_src, 0);
    gl.uniform1i(f.u.u_bloom, 1);
    gl.uniform2f(f.u.u_res, w, h);
    gl.uniform1f(f.u.u_bloomGain, p.bloom);
    gl.uniform1f(f.u.u_grade, p.grade);
    gl.uniform1f(f.u.u_sat, p.sat);
    gl.uniform1f(f.u.u_contrast, p.contrast);
    gl.uniform3fv(f.u.u_warm, p.warm);
    gl.uniform3fv(f.u.u_hazeColor, p.hazeColor);
    gl.uniform1f(f.u.u_haze, p.haze);
    gl.uniform1f(f.u.u_vignette, p.vignette);
    this.draw(null);

    const ctx = renderer.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(this.canvas, 0, 0);
    ctx.restore();
    if (gl.isContextLost()) this.failed = true;
  }
}
