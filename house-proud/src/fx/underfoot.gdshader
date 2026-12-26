shader_type spatial;
render_mode unshaded, blend_mul, depth_draw_never, shadows_disabled;
// The soft dark under a person's feet: x, z and height above the floor of each foot, measured from the middle of this sheet
uniform vec3 one = vec3(-0.1, 0.0, 0.0);
uniform vec3 two = vec3(0.1, 0.0, 0.0);
uniform float strong = 1.0;
varying vec2 q;
void vertex() { q = VERTEX.xz; }
float dark(vec3 f) { vec2 d = q - f.xy; float w = 0.085 + f.z * 0.9; return 0.62 / (1.0 + f.z * 14.0) * exp(-dot(d, d) / (2.0 * w * w)); }
void fragment() { float body = 0.30 * exp(-dot(q, q) / 0.11), edge = 1.0 - smoothstep(0.7, 0.98, length(q)); ALBEDO = vec3(1.0 - clamp(1.0 - (1.0 - dark(one)) * (1.0 - dark(two)) * (1.0 - body), 0.0, 0.85) * edge * strong); }
