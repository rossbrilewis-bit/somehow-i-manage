// The grass round the house, the same on the hillside and on the level ground
uniform sampler2D lawn : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec4 pad = vec4(0.0, 0.0, 9.0, 8.0); // the level ground round the house: its middle and half its size
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0)), f.x), f.y); }
float grass_r(vec2 q) { return length(max(abs(q - pad.xy) - pad.zw + 4.0, vec2(0.0))) + (no(q * 0.21) - 0.5) * 9.0; } // how far from the house, unevenly
vec3 grass(vec2 q, float r, float d) {
	const vec3 y = vec3(0.3, 0.6, 0.1); vec3 g = vec3(mix(dot(texture(lawn, q * 0.41).rgb, y), dot(texture(lawn, q.yx * 0.093 + 0.37).rgb, y), 0.45) * 6.1); g = mix(g, vec3(0.86), smoothstep(9.0, 34.0, d)); /* far off the pattern would show */
	vec3 m = texture(lawn, q * 0.52).rgb; m = mix(vec3(dot(m, y)), m, 0.72) * vec3(0.58, 0.64, 0.75); float dry = no(q * 0.13 + 7.0) * 0.6 + no(q * 0.6) * 0.4;
	g *= mix(vec3(0.080, 0.100, 0.034), vec3(0.200, 0.160, 0.078), smoothstep(0.35, 0.72, dry)); g = mix(m, g, smoothstep(2.0, 9.0, r + 4.0 * dry)); return g * (0.72 + 0.28 * smoothstep(0.25, 0.6, no(q * 1.7)));
}
