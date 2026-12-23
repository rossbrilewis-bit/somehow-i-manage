/** Shader code shared by the world, people, guns and effects, so everything sits in the same light. */
export const LIGHT = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler2D uSky; uniform vec3 uSunDir, uSunCol; uniform float uSkyScale, uSkyRot, uFogD, uFogH, uFogY, uTime; uniform vec3 uFogTint, uSkyAmb;
uniform highp sampler2DShadow uShadow; uniform mat4 uShadowM; uniform vec2 uShadowPx; uniform vec4 uFlash; uniform vec3 uFlashCol; uniform float uNV;
const float PI = 3.14159265;
vec3 skyTex(vec3 d, float lod) { float u = atan(d.x, -d.z) / (2. * PI) + .5 + uSkyRot; float v = clamp(asin(clamp(d.y, 0., 1.)) / (PI * .5), .004, .996); vec3 c = textureLod(uSky, vec2(u, v), lod).rgb; return c * c * uSkyScale; }
float d_ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d + 1e-5); }
vec3 sunSpec(vec3 N, vec3 V, float r, vec3 f0) { vec3 H = normalize(V + uSunDir); float nl = max(dot(N, uSunDir), 0.), nh = max(dot(N, H), 0.), nv = max(dot(N, V), .06), vh = max(dot(V, H), 0.); float a = max(r * r, .02), k = (r + 1.) * (r + 1.) / 8.; vec3 F = f0 + (1. - f0) * pow(1. - vh, 5.); return F * d_ggx(nh, a) * nl / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k) + 1e-4); }
vec3 envSpec(vec3 N, vec3 V, float r, vec3 f0) { vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.); vec3 up = skyTex(R, r * 6.5); vec3 c = mix(uSkyAmb * .22, up, smoothstep(-.12, .12, R.y)); vec3 F = f0 + (max(vec3(1. - r), f0) - f0) * pow(1. - nv, 5.); return c * F; }
float charShadow(vec3 wp) { vec4 p = uShadowM * vec4(wp, 1.); vec3 q = p.xyz * .5 + .5; if (any(lessThan(q, vec3(.01))) || any(greaterThan(q, vec3(.99)))) return 1.; q.z -= .0012; float s = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(uShadow, vec3(q.xy + vec2(x, y) * uShadowPx * 1.1, q.z)); return s / 9.; }
vec3 fog(vec3 c, vec3 wp, vec3 cam) { vec3 d = wp - cam; float L = length(d); d /= L; float h = exp(-max(0., (min(cam.y, wp.y) - uFogY)) * uFogH); float f = 1. - exp(-L * uFogD * h); vec3 hz = skyTex(normalize(vec3(d.x, max(d.y, .0) + .05, d.z)), 5.) * uFogTint; float s = pow(max(dot(d, uSunDir), 0.), 6.); hz += uSunCol * s * .10; return mix(c, hz, f); }
vec3 flashLight(vec3 wp, vec3 N) { vec3 l = uFlash.xyz - wp; float d2 = dot(l, l); return uFlashCol * uFlash.w * max(dot(N, l) / sqrt(d2) * .7 + .3, 0.) / (1. + d2 * .35); }
`;
export const TBN = /* glsl */`
vec3 bump(vec3 N, vec3 wp, vec2 uv, vec2 n, float k) { vec3 dp1 = dFdx(wp), dp2 = dFdy(wp); vec2 d1 = dFdx(uv), d2 = dFdy(uv); vec3 p2 = cross(dp2, N), p1 = cross(N, dp1); vec3 T = p2 * d1.x + p1 * d2.x, B = p2 * d1.y + p1 * d2.y; float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); vec2 q = (n * 2. - 1.) * k; float z = sqrt(max(.05, 1. - dot(q, q))); return normalize(T * m * q.x + B * m * q.y + N * z); }
`;
export const WORLD_VS = /* glsl */`
in vec2 uv0, uv1; in float layer; in vec4 lcol; out vec3 vW, vN; out vec2 vUv, vUv1; out vec4 vL; flat out int vM;
void main() { vW = position; vN = normal; vUv = uv0; vUv1 = vec2(uv1.x, 1. - uv1.y); vL = lcol; vM = int(layer + .5); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }
`;
/** P: 0 = lightmapped surfaces, 1 = vertex-lit scanned props */
export const worldFS = (prop: boolean, cut: boolean, nm: number) => LIGHT + TBN + /* glsl */`
uniform sampler2DArray tC, tN; uniform sampler2D tLight, tSun; uniform float uLmScale; uniform vec4 uA[${nm}], uB[${nm}], uC[${nm}];
in vec3 vW, vN; in vec2 vUv, vUv1; in vec4 vL; flat in int vM; layout(location = 0) out vec4 o;
void main() {
  vec4 A = uA[vM], B = uB[vM], C = uC[vM]; // A: tint rgb, layer(-1 = plain)  B: rough, metal, spec, bump  C: avg luminance, variation, snow, emit
  vec3 Ng = normalize(vN), N = Ng, V = normalize(cameraPosition - vW), base; float rough = B.x;
  if (A.w < -.5) base = A.rgb; else {
    vec2 q = vec2(vUv.x, -vUv.y); vec4 c = texture(tC, vec3(q, A.w)); ${cut ? 'if (c.a < .5) discard;' : ''} vec3 n = texture(tN, vec3(q, A.w)).rgb; base = c.rgb * A.rgb; rough = clamp(n.b * B.x, .08, 1.);
    ${prop ? '' : `float m = dot(textureLod(tC, vec3(vUv * .113 + .37, A.w), 3.5).rgb, vec3(.33)) / C.x; float m2 = dot(textureLod(tC, vec3(vUv.yx * .031, A.w), 4.).rgb, vec3(.33)) / C.x; base *= mix(1., clamp(m * m2, .45, 1.7), C.y);`}
    N = bump(Ng, vW, vUv, n.rg, B.w);
    if (C.z > 0.) { float s = smoothstep(.45, .75, N.y + (dot(c.rgb, vec3(.33)) - .3) * .5) * C.z; base = mix(base, vec3(.80, .85, .92), s); rough = mix(rough, .62, s); N = normalize(mix(N, Ng, s * .55)); }
  }
  vec4 L = ${prop ? 'vL' : 'vec4(texture(tLight, vUv1).rgb, texture(tSun, vUv1).r)'}; vec3 amb = L.rgb * L.rgb * uLmScale; float sv = L.a; sv = smoothstep(.04, .96, sv); if (sv > .01) sv *= charShadow(vW);
  float la = dot(amb, vec3(.33)); amb *= clamp(1. + (dot(N, Ng) - 1.) * 1.1 + (N.y - Ng.y) * .35, .35, 1.5); amb = mix(amb, vec3(la), .12);
  float nl = max(dot(N, uSunDir), 0.); vec3 dif = amb + uSunCol * nl * sv + flashLight(vW, N); vec3 f0 = mix(vec3(.04) * B.z, base, B.y); vec3 col = base * (1. - B.y * .85) * dif;
  float occ = clamp(la / max(.02, dot(uSkyAmb, vec3(.33))) * 1.6, 0., 1.); col += envSpec(N, V, rough, f0) * occ * B.z + sunSpec(N, V, max(rough, .16), f0) * uSunCol * sv * B.z; col += A.rgb * C.w;
  o = vec4(fog(col, vW, cameraPosition), 1.);
}`;
