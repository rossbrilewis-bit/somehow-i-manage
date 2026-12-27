shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
// Rain and snow. VERTEX is the drop's own place in a box of 1, UV the corner of its little card.
global uniform float clock;
uniform float snow = 0.0;
uniform vec3 sky_col = vec3(0.4);
uniform float out_k = 1.0;
uniform vec4 rooms[24];
uniform float tops[24];
uniform int many = 0;
varying float al;
void vertex() {
	vec3 b = mix(vec3(22.0, 13.0, 22.0), vec3(18.0, 11.0, 18.0), snow), id = VERTEX; float s = fract(id.x * 91.7 + id.z * 37.1);
	vec3 v = mix(vec3(0.9, -8.5 - 1.5 * s, 0.5), vec3(0.35, -1.0 - 0.5 * s, 0.2), snow); vec3 cam = CAMERA_POSITION_WORLD; vec3 p = id * b + v * clock + snow * 0.35 * vec3(sin(clock * 1.3 + s * 40.0), 0.0, cos(clock * 1.1 + s * 63.0));
	p = mod(p - cam, b) - b * 0.5 + cam; vec3 to = p - cam; float d = length(to); al = smoothstep(0.5, 1.6, d) * (1.0 - smoothstep(0.36, 0.5, max(abs(to.x) / b.x, abs(to.z) / b.z)));
	for (int i = 0; i < many; i++) if (p.x > rooms[i].x && p.z > rooms[i].y && p.x < rooms[i].z && p.z < rooms[i].w && p.y < tops[i]) al = 0.0;
	if (p.y < -0.3) al = 0.0;
	vec3 up = mix(-normalize(v), normalize(INV_VIEW_MATRIX[1].xyz), snow), side = normalize(cross(to, up)); float w = mix(0.0024, 0.007 + 0.006 * s, snow), wide = max(w, d * 0.0007); al *= mix(0.75, 0.9, snow) * mix(w / wide, 1.0, snow * 0.5);
	vec3 q = p + side * UV.x * wide + up * UV.y * mix(0.16, wide, snow); if (al < 0.004) q = cam + vec3(0.0, -400.0, 0.0);
	POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(q, 1.0);
}
void fragment() { float e = mix((1.0 - UV.x * UV.x) * (1.0 - UV.y * UV.y), 1.0 - smoothstep(0.35, 1.0, length(UV)), snow); ALBEDO = sky_col * mix(1.5, 1.0, snow) * out_k; ALPHA = al * e; }
