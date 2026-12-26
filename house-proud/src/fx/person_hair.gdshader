shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
// Hair and lashes, with holes in their pictures. The light round them is felt at one place and handed over as four numbers for each colour.
#include "bake.gdshaderinc"
#define STRANDS
#include "person_body.gdshaderinc"
#include "res://src/fx/sunlight.gdshaderinc"
