shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
// Steam over warm water, on cards that turn to the camera
global uniform float clock;
uniform vec3 sky_col = vec3(0.4);
uniform float out_k = 1.0;
varying float seed;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
void vertex() { vec3 o = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; seed = fract(dot(o, vec3(7.1, 3.3, 5.7))) * 17.0; vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), INV_VIEW_MATRIX[2].xyz)); o += r * UV2.x + vec3(0.0, UV2.y, 0.0); POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(o, 1.0); }
void fragment() { vec2 p = vec2(UV.x * 2.0 - 1.0, 1.0 - UV.y); float t = clock * 0.35 + seed; float a = n2(p * vec2(1.6, 1.3) + vec2(seed, -t)) * 0.6 + n2(p * vec2(3.5, 2.6) + vec2(-seed, -t * 1.7)) * 0.4; ALPHA = 0.30 * smoothstep(0.38, 0.85, a) * smoothstep(1.0, 0.35, abs(p.x)) * smoothstep(0.0, 0.12, p.y) * smoothstep(1.0, 0.3, p.y); ALBEDO = sky_col * out_k * 1.1; }
