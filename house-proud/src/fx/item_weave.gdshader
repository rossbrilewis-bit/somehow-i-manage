shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
#define WEAVE
#include "bake.gdshaderinc"
#include "item_body.gdshaderinc"
#include "res://src/fx/sunlight.gdshaderinc"
