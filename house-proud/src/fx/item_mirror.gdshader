shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
#define MIRROR
#include "bake.gdshaderinc"
#include "item_body.gdshaderinc"
#include "res://src/fx/sunlight.gdshaderinc"
