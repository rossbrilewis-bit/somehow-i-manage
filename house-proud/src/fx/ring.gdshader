shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
// The marker round the chosen piece: a rounded line on the floor or the wall, drawn over rugs but behind furniture.
uniform vec2 size = vec2(1.0);
uniform float wash = 0.10;
void fragment() {
	vec2 p = (UV - 0.5) * size, h = size * 0.5 - vec2(0.03); float r = min(0.12, min(h.x, h.y)); vec2 q = abs(p) - h + r; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; float aa = fwidth(d);
	float line = 1.0 - smoothstep(0.006, 0.006 + max(aa, 0.004), abs(d)); float fill = (1.0 - smoothstep(-aa, aa, d)) * wash; ALBEDO = vec3(0.10, 0.62, 0.45) * 1.3; ALPHA = max(line * 0.95, fill);
}
