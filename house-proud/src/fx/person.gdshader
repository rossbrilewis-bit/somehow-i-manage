shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
// A person: skin, clothes, hair. The light round them is felt at one place and handed over as four numbers for each colour.
#include "bake.gdshaderinc"
uniform sampler2D ta : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tn : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float has_n = 0.0;
uniform float rough = 0.6;
uniform float cut = 0.0; // 1: hair and lashes, with holes in the picture
uniform float skin = 0.0;
uniform vec3 dye : source_color = vec3(1.0);
instance uniform vec3 sh0 = vec3(0.2);
instance uniform vec3 shx = vec3(0.0);
instance uniform vec3 shy = vec3(0.0);
instance uniform vec3 shz = vec3(0.0);
instance uniform float feet = 0.0; // how high the floor is
varying vec3 at;
void vertex() { at = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; bake_e = vec3(0.0); bake_d = vec3(0.0); }
vec3 round_light(vec3 n) { vec3 e = max(sh0 * 0.16, sh0 + 2.0 * (shx * n.x + shy * n.y + shz * n.z)); e *= balance; return mix(vec3(dot(e, vec3(0.2126, 0.7152, 0.0722))), e, 0.58); }
void fragment() {
	vec4 a = texture(ta, UV); if (cut > 0.5) { ALPHA = a.a; ALPHA_SCISSOR_THRESHOLD = 0.35; ALPHA_ANTIALIASING_EDGE = 0.3; ALPHA_TEXTURE_COORDINATE = UV * vec2(textureSize(ta, 0)); }
	vec3 al = a.rgb * dye; vec3 n0 = normalize(NORMAL); vec3 nm = has_n > 0.5 ? texture(tn, UV).xyz * 2.0 - 1.0 : vec3(0.0, 0.0, 1.0); nm.z = sqrt(max(0.0, 1.0 - dot(nm.xy, nm.xy)));
	vec3 n = normalize(TANGENT * nm.x + BINORMAL * nm.y + n0 * nm.z); mat3 iv = mat3(INV_VIEW_MATRIX); vec3 w = iv * n; float rr = bake_soft(rough, n);
	// under the chin, between the arms and near the floor less light comes in than out in the room
	float low = smoothstep(0.0, 0.9, at.y - feet), occ = mix(0.62, 1.0, clamp(low + 0.35 * max(w.y, 0.0), 0.0, 1.0)); vec3 li = round_light(w) * occ;
	if (skin > 0.5) { vec3 so = round_light(normalize(mix(w, iv * VIEW, 0.35))) * occ; li = vec3(mix(li.r, so.r, 0.75), mix(li.g, so.g, 0.35), mix(li.b, so.b, 0.2)); } // red light wanders a little way inside
	NORMAL = n; ALBEDO = al; ROUGHNESS = rr; METALLIC = 0.0; SPECULAR = mix(0.4, 0.22, smoothstep(0.3, 0.7, rr)); IRRADIANCE = vec4(li * expo, 1.0);
	vec3 V = iv * VIEW, d = vec3(dot(shx, vec3(0.33)), dot(shy, vec3(0.33)), dot(shz, vec3(0.33))); float k = max(dot(sh0, vec3(0.33)), 1e-4), l = clamp(length(d) / k * 1.5, 0.0, 0.95); vec3 em = vec3(0.0);
	if (l > 0.05) { d = normalize(d); vec3 h = normalize(d + V + vec3(0.0, 1e-4, 0.0)); float al2 = max(rr * rr, 0.09) + (1.0 - l) * 0.5; al2 *= al2; float nh = clamp(dot(w, h), 0.0, 1.0), q = nh * nh * (al2 - 1.0) + 1.0; em = round_light(d) * l * clamp(dot(w, d), 0.0, 1.0) * al2 / (q * q) * 0.25 * 0.035 / 0.6; }
	EMISSION = em * expo * occ;
}
#include "res://src/fx/sunlight.gdshaderinc"
