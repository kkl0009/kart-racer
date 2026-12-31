'use strict';
/* ================================================================
   MODELS  swap makeKart / makeDriver for your own assets later
   Model space: +z is forward, y = 0 is the ground, 1 unit = 1 m
   ================================================================ */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
const coarse = matchMedia('(pointer: coarse)').matches; let res = Math.min(devicePixelRatio, coarse ? 1.6 : 2);
renderer.setPixelRatio(res);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbfe0e6); scene.fog = new THREE.Fog(0xbfe0e6, 180, 560);
const cam = new THREE.PerspectiveCamera(P.fov, 1, .1, 1200);
const hemi = new THREE.HemisphereLight(0xf3fbff, 0x6b9a80, 1.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.6); sun.castShadow = true; sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);
const beam = new THREE.SpotLight(0xfff0cc, 0, 90, .8, 1, .55); scene.add(beam, beam.target);                          // headlight
const cover = { value: 0 };                                // settled snow, 0 to 1
function snowy(m, share = 1) {                             // lets a material collect snow on whatever faces up
  if (!m.isMeshStandardMaterial || Object.hasOwn(m, 'onBeforeCompile')) return m;
  m.userData.snowy = true; const own = { value: share };
  m.onBeforeCompile = q => { q.uniforms.uCover = cover; q.uniforms.uShare = own;
    q.vertexShader = 'varying vec3 vSn;\n' + q.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vSn = (modelMatrix * vec4(transformed, 1.)).xyz;');
    q.fragmentShader = `varying vec3 vSn; uniform float uCover, uShare;
      float sh(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sh(i), sh(i + vec2(1., 0.)), f.x), mix(sh(i + vec2(0., 1.)), sh(i + 1.), f.x), f.y); }
    ` + q.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uCover > .001) { float up = smoothstep(.35, .8, inverseTransformDirection(normal, viewMatrix).y), n = sn(mod(vSn.xz, 512.) * .35) * .6 + sn(mod(vSn.xz, 512.) * 1.7) * .4, c = uCover * uShare;
        float a = up * smoothstep(1.02 - c * 1.15, 1.35 - c * 1.05, n + .35) * min(1., .35 + c * .7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .91, .97), a); roughnessFactor = mix(roughnessFactor, .95, a); totalEmissiveRadiance *= 1. - a; }`); };
  m.needsUpdate = true; return m;
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...o });
const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const tube = (pts, r, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', .2), 40, r, 8, closed);
const rbox = (w, h, d, r = .06) => { const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r; s.moveTo(-a - r, -b); s.lineTo(-a - r, b); s.quadraticCurveTo(-a - r, b + r, -a, b + r); s.lineTo(a, b + r); s.quadraticCurveTo(a + r, b + r, a + r, b); s.lineTo(a + r, -b); s.quadraticCurveTo(a + r, -b - r, a, -b - r); s.lineTo(-a, -b - r); s.quadraticCurveTo(-a - r, -b - r, -a - r, -b); const g = new THREE.ExtrudeGeometry(s, { depth: h - r, bevelSize: r * .5, bevelThickness: r * .5, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); g.translate(0, -h / 2 + r / 2, 0); return g; };
