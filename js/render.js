// Renderer, sky, moonlight, post-processing, pooled point lights, dust.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { settings, QUALITY } from './settings.js';

const HorrorShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, grain: { value: 0.08 }, vignette: { value: 1.1 },
    fear: { value: 0 }, damage: { value: 0 }, blackout: { value: 0 }, res: { value: new THREE.Vector2(1, 1) },
    prev: { value: null }, blur: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, grain, vignette, fear, damage, blackout; uniform vec2 res;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c,c);
      // fear: lens wobble + chromatic aberration
      float wob = fear * 0.004;
      uv += vec2(sin(uv.y*18.0 + time*3.0), cos(uv.x*14.0 + time*2.3)) * wob;
      float ca = (0.0015 + fear * 0.009) * (0.3 + r2*3.0);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c*ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c*ca).b;
      // desaturate & cold tint with fear
      float l = dot(col, vec3(0.299,0.587,0.114));
      col = mix(col, vec3(l)*vec3(0.92,0.98,1.06), 0.25 + fear*0.45);
      // pulse
      col *= 1.0 - fear * 0.18 * (0.5 + 0.5*sin(time*7.0));
      // vignette
      float v = smoothstep(0.85, 0.15, length(c) * vignette * (1.0 + fear*0.35));
      col *= mix(0.25, 1.0, v);
      // damage red
      col = mix(col, vec3(0.5,0.0,0.0) + col*0.3, damage * (1.0 - v*0.6));
      // film grain + scanline flicker
      float n = hash(uv*res + fract(time)*100.0) - 0.5;
      col += n * grain * (1.0 + fear);
      col *= 0.985 + 0.015*sin(time*60.0 + uv.y*800.0) * fear;
      col *= 1.0 - blackout;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x070a10, 0.03);
    this.scene.background = new THREE.Color(0x020306);
    this.camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.05, 400);
    this.scene.add(this.camera);
    this.clockT = 0;
    this._buildSky();
    this._buildLights();
    this._buildPost();
    this._buildDust();
    this.applySettings();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  _buildSky() {
    const geo = new THREE.SphereGeometry(300, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { time: { value: 0 }, moonDir: { value: new THREE.Vector3(-0.62, 0.48, 0.62).normalize() }, flash: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `
        varying vec3 vDir; uniform float time, flash; uniform vec3 moonDir;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float fbm(vec3 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*noise(p); p*=2.03; a*=0.5;} return s; }
        void main(){
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 col = mix(vec3(0.035,0.04,0.055), vec3(0.006,0.008,0.016), pow(h, 0.5));
          // stars
          vec3 sp = floor(d*420.0);
          float st = step(0.9975, hash(sp)) * smoothstep(0.0, 0.25, h);
          col += st * vec3(0.7,0.75,0.9) * (0.5 + 0.5*sin(time*2.0 + hash(sp)*30.0));
          // moon + halo
          float md = dot(d, moonDir);
          col += vec3(0.85,0.88,0.95) * smoothstep(0.9993, 0.9996, md);
          col += vec3(0.25,0.3,0.4) * pow(max(md,0.0), 300.0) * 0.6 + vec3(0.06,0.08,0.12) * pow(max(md,0.0), 18.0);
          // clouds drifting across
          vec2 cuv = d.xz / (d.y + 0.15);
          float cl = fbm(vec3(cuv*1.3 + vec2(time*0.012, time*0.004), time*0.01));
          cl = smoothstep(0.45, 0.8, cl) * smoothstep(0.0, 0.2, h);
          vec3 cloudCol = vec3(0.05,0.055,0.07) + vec3(0.12,0.13,0.16) * pow(max(md,0.0), 6.0);
          col = mix(col, cloudCol, cl * 0.9);
          col += flash * vec3(0.5,0.55,0.7) * (0.4 + cl);
          // horizon fog
          col = mix(col, vec3(0.03,0.035,0.045), smoothstep(0.12, 0.0, d.y));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);
  }

  _buildLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0x1a2030, 0x060504, 0.35);
    s.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x9aa8d0, 1.1);
    const md = this.sky.material.uniforms.moonDir.value;
    this.moon.position.copy(md).multiplyScalar(60);
    this.moon.target.position.set(0, 0, 0);
    s.add(this.moon, this.moon.target);
    this.moon.castShadow = true;
    const sc = this.moon.shadow.camera;
    sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 1; sc.far = 160;
    this.moon.shadow.bias = -0.0008; this.moon.shadow.normalBias = 0.05;
    this.moon.shadow.autoUpdate = false;
    this.moonShadowTimer = 0;
    // pooled point lights
    this.pool = [];
    this.vlights = [];
  }
  setVirtualLights(vlights) {
    this.vlights = vlights;
    const n = QUALITY[settings.quality].lights;
    for (const l of this.pool) this.scene.remove(l);
    this.pool = [];
    for (let i = 0; i < n; i++) {
      const L = new THREE.PointLight(0xffc880, 0, 6, 2);
      L.castShadow = false;
      this.scene.add(L); this.pool.push(L);
    }
    this._lightTimer = 0;
  }
  updateLights(dt, camPos, ghostPos, ghostRage) {
    const t = this.clockT;
    this._lightTimer -= dt;
    if (this._lightTimer <= 0) {
      this._lightTimer = 0.25;
      const cand = [];
      for (const v of this.vlights) { const d = v.pos.distanceToSquared(camPos); if (d < 900) cand.push([d, v]); }
      cand.sort((a, b) => a[0] - b[0]);
      this._assigned = cand.slice(0, this.pool.length).map((c) => c[1]);
    }
    const as = this._assigned || [];
    for (let i = 0; i < this.pool.length; i++) {
      const L = this.pool[i], v = as[i];
      if (!v) { L.intensity = 0; continue; }
      L.position.copy(v.pos); L.color.copy(v.color); L.distance = v.distance;
    }
    for (const v of this.vlights) {
      // flicker (perlin-ish)
      let f = 1 - v.flicker * (0.5 + 0.5 * Math.sin(t * 13 + v.seed) * Math.sin(t * 7.3 + v.seed * 2)) * Math.random() * 0.8;
      if (v.broken) f *= (Math.sin(t * 2.1 + v.seed) > 0.6 || Math.random() < 0.02) ? (Math.random() < 0.5 ? 0 : 1) : 0;
      if (ghostPos) {
        const gd = v.pos.distanceTo(ghostPos);
        if (gd < 9) { const k = 1 - gd / 9; f *= Math.random() < k * (0.5 + ghostRage) ? 0.05 : 1 - k * 0.5; }
      }
      v._f = f;
      if (v.mesh) { const m = v.mesh.material; if (m.emissive) m.emissiveIntensity = (v.baseEmissive || 2) * f; else m.color.setScalar(0.3 + f * 0.7); }
    }
    for (let i = 0; i < this.pool.length; i++) { const v = as[i]; if (v) this.pool[i].intensity = v.intensity * (v._f ?? 1); }
    // moon shadow refresh
    this.moonShadowTimer -= dt;
    if (this.moonShadowTimer <= 0) { this.moonShadowTimer = 3; this.moon.shadow.needsUpdate = true; }
  }

  _buildPost() {
    const r = this.renderer;
    this.composer = new EffectComposer(r);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    this.gtao = new GTAOPass(this.scene, this.camera, innerWidth, innerHeight);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    this.gtao.enabled = false;
    this.composer.addPass(this.gtao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.55, 0.6, 0.82);
    this.composer.addPass(this.bloom);
    this.horror = new ShaderPass(HorrorShader);
    this.composer.addPass(this.horror);
    this.composer.addPass(new OutputPass());
  }

  _buildDust() {
    const N = 600, pos = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) pos[i] = (Math.random() - 0.5) * 8;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
    const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const m = new THREE.PointsMaterial({ size: 0.012, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.55, depthWrite: false, color: 0xc8c0a8, sizeAttenuation: true });
    this.dust = new THREE.Points(g, m);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }
  updateDust(dt, camPos) {
    const p = this.dust.geometry.attributes.position.array, t = this.clockT;
    for (let i = 0; i < p.length; i += 3) {
      p[i] += Math.sin(t * 0.3 + i) * 0.002; p[i + 1] -= 0.0015 + Math.sin(t + i) * 0.001; p[i + 2] += Math.cos(t * 0.27 + i) * 0.002;
      for (let a = 0; a < 3; a++) {
        const c = a === 0 ? camPos.x : a === 1 ? camPos.y : camPos.z;
        if (p[i + a] < c - 4) p[i + a] += 8; else if (p[i + a] > c + 4) p[i + a] -= 8;
      }
    }
    this.dust.geometry.attributes.position.needsUpdate = true;
  }

  lightning() {
    this._flash = 1;
  }

  applySettings() {
    const q = QUALITY[settings.quality] || QUALITY.high;
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, 2) * q.pixelRatio * settings.resolutionScale);
    r.shadowMap.enabled = settings.shadows;
    this.moon.shadow.mapSize.set(q.moonShadow, q.moonShadow);
    if (this.moon.shadow.map) { this.moon.shadow.map.dispose(); this.moon.shadow.map = null; }
    this.moon.shadow.needsUpdate = true;
    this.bloom.enabled = settings.bloom;
    this.gtao.enabled = settings.ao;
    this.horror.uniforms.grain.value = settings.filmGrain ? 0.07 : 0.0;
    r.toneMappingExposure = 0.9 * settings.brightness;
    this.camera.fov = settings.fov; this.camera.updateProjectionMatrix();
    if (this.vlights.length && this.pool.length !== q.lights) this.setVirtualLights(this.vlights);
    this.resize();
    // force shader recompile on shadow toggle
    this.scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => (m.needsUpdate = true)); } });
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.horror.uniforms.res.value.set(w, h);
  }

  render(dt, fx = {}) {
    this.clockT += dt;
    const u = this.horror.uniforms;
    u.time.value = this.clockT;
    u.fear.value += ((fx.fear ?? 0) - u.fear.value) * Math.min(1, dt * 3);
    u.damage.value = fx.damage ?? 0;
    u.blackout.value = fx.blackout ?? 0;
    this.sky.material.uniforms.time.value = this.clockT;
    if (this._flash > 0) {
      this._flash -= dt * 2.5;
      const f = Math.max(0, this._flash) * (Math.random() < 0.7 ? 1 : 0.2);
      this.sky.material.uniforms.flash.value = f;
      this.moon.intensity = 1.1 + f * 4;
      this.hemi.intensity = 0.35 + f * 1.2;
    } else { this.sky.material.uniforms.flash.value = 0; this.moon.intensity = 1.1; this.hemi.intensity = 0.35; }
    this.sky.position.copy(this.camera.position);
    this.composer.render(dt);
  }
}
