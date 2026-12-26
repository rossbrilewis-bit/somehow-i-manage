// What every surface in the game shares: the sun with its two shadow pictures, lamp light at night, haze, and rain on the ground.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uSun: { value: new THREE.Vector3(0.5, 0.6, 0.3) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uHaze: { value: new THREE.Color(0.6, 0.7, 0.8) }, uGlowC: { value: new THREE.Color(1, 0.8, 0.6) }, uDen: { value: 0.0016 }, uLamp: { value: null as THREE.Texture | null }, uNoise: { value: null as THREE.Texture | null }, uWind: { value: 0.5 }, uLive: { value: null as THREE.Texture | null }, uLiveOn: { value: 0 }, uPhase: { value: 0 },
  /** three real lamp beams: your own headlights and two searchlights */ uBp: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uBd: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -1, 0, 0.9)) }, uBc: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
};
export const LAMP_HALF = 800;
const cut = (s: string, from: string, to: string) => { const a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0) throw new Error('three.js shader has changed: ' + from); return [s.slice(0, a), s.slice(b)] as const; };
const LIGHTS = (() => { const src = THREE.ShaderChunk.lights_fragment_begin, [a, b] = cut(src, '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_RECT_AREA_LIGHTS > 0 )'); return a + /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  DirectionalLight directionalLight = directionalLights[ 0 ]; getDirectionalLightInfo( directionalLight, directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  if ( receiveShadow ) { vec3 q = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w - 0.5; float e = max( max( abs( q.x ), abs( q.y ) ), abs( q.z ) ), k = smoothstep( 0.44, 0.49, e ), s = 0.0; DirectionalLightShadow d0 = directionalLightShadows[ 0 ], d1 = directionalLightShadows[ 1 ];
    if ( k < 1.0 ) s += ( 1.0 - k ) * getShadow( directionalShadowMap[ 0 ], d0.shadowMapSize, d0.shadowIntensity, d0.shadowBias, d0.shadowRadius, vDirectionalShadowCoord[ 0 ] );
    if ( k > 0.0 ) { vec3 q1 = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w - 0.5; float e1 = max( abs( q1.x ), abs( q1.y ) ); s += k * ( e1 > 0.495 ? 1.0 : getShadow( directionalShadowMap[ 1 ], d1.shadowMapSize, d1.shadowIntensity, d1.shadowBias, d1.shadowRadius, vDirectionalShadowCoord[ 1 ] ) ); }
    gSh = s; directLight.color *= s; }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` + b; })();
export interface Extra { /** helpers and varyings for the fragment part */ head?: string; vhead?: string; vert?: string; /** sets diffuseColor and rough, metal */ color?: string; normal?: string; rough?: string; metal?: string; /** after the lights */ after?: string; glow?: string; ground?: boolean; uniforms?: Record<string, THREE.IUniform>; noLamp?: boolean; end?: string; vend?: string }
export function dress<T extends THREE.Material>(m: T, x: Extra = {}): T {
  /* named by its text, so that every kind of car shares one shader and every person another: counting up gave each its own, 96 to build instead of a couple of dozen */ const { uniforms: _, ...text } = x, key = JSON.stringify(text); m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, x.uniforms ?? {}); let v = s.vertexShader, f = s.fragmentShader;
    v = v.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${x.vhead ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${x.vert ?? ''}`).replace('#include <fog_vertex>', `{ vec4 w4 = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n w4 = instanceMatrix * w4;\n#endif\n vW = ( modelMatrix * w4 ).xyz; }\n${x.vend ?? ''}`);
    f = f.replace('#include <common>', `#include <common>
varying vec3 vW; uniform float uTime, uNight, uWet, uDen, uPhase, uLiveOn; uniform vec3 uSun, uSunC, uHaze, uGlowC; uniform sampler2D uLamp, uNoise; uniform samplerCube uLive; uniform vec4 uBp[ 3 ], uBd[ 3 ], uBc[ 3 ]; float gSh = 1.0; float gRough = 1.0, gMetal = 0.0, gAO = 1.0; vec3 gEmit = vec3( 0.0 ); vec3 gN = vec3( 0.0, 1.0, 0.0 );
${x.head ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${x.color ?? ''}`).replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness; ${x.rough ?? ''}`).replace('#include <metalnessmap_fragment>', `float metalnessFactor = metalness; ${x.metal ?? ''}`).replace('#include <normal_fragment_maps>', x.normal ?? '#include <normal_fragment_maps>').replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${x.noLamp ? '' : `{ vec4 lp = texture2D( uLamp, vW.xz / ${(LAMP_HALF * 2).toFixed(1)} + 0.5 ); float hh = vW.y - lp.a * 12.0; vec3 wn = inverseTransformDirection( normal, viewMatrix ); float k = uNight * ( 1.0 - smoothstep( 4.5, 10.0, hh ) ) * ( 0.62 + 0.38 * wn.y ); vec3 L = lp.rgb * lp.rgb * 4.6 * k; L = L / ( 1.0 + 0.35 * L ); reflectedLight.directDiffuse += L * material.diffuseColor; reflectedLight.directSpecular += L * material.specularColor * 0.6 * ( 1.0 - material.roughness ); if ( uWet * uNight > 0.0 && wn.y > 0.6 ) { /* lamps and shop fronts shine back from a wet road, drawn out towards you */ vec3 vr = normalize( vW - cameraPosition ), R = reflect( vr, wn ); vec2 dir = normalize( vr.xz ), q0 = vW.xz + dir * min( 60.0, 6.5 / max( 0.05, -vr.y ) * length( vr.xz ) ); vec3 a = vec3( 0.0 ); for ( float i = -1.0; i < 2.0; i += 1.0 ) { vec3 s = texture2D( uLamp, ( q0 + dir * i * 2.5 ) / 1600.0 + 0.5 ).rgb; a += pow( s, vec3( 4.0 ) ); } float fr = 0.03 + 0.6 * pow( 1.0 - clamp( -vr.y, 0.0, 1.0 ), 5.0 ), gl = 1.0 - smoothstep( 0.05, 0.6, material.roughness ); reflectedLight.directSpecular += a * uNight * uWet * fr * ( 0.35 + 2.2 * gl ); } }`}
if ( uBc[ 0 ].w + uBc[ 1 ].w > 0.0 ) { vec3 wn = inverseTransformDirection( normal, viewMatrix ); for ( int i = 0; i < 3; i ++ ) if ( uBc[ i ].w > 0.0 ) { vec3 bl = uBp[ i ].xyz - vW; float bd = length( bl ); bl /= bd; float bc = dot( -bl, uBd[ i ].xyz ), bk = smoothstep( uBd[ i ].w, mix( uBd[ i ].w, 1.0, 0.55 ), bc ) * max( dot( wn, bl ), 0.0 ) * smoothstep( uBp[ i ].w, uBp[ i ].w * 0.3, bd ) * uBc[ i ].w; reflectedLight.directDiffuse += uBc[ i ].rgb * bk * material.diffuseColor; } }
${x.after ?? ''}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= mix( gAO, 1.0, 0.25 ) * gAO; reflectedLight.directDiffuse *= mix( 1.0, gAO, 0.35 );').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += gEmit; ${x.glow ?? ''}`)
      .replace('#include <fog_fragment>', `{ vec3 vd = vW - cameraPosition; float dist = length( vd ); vd /= dist; float ds = max( dot( vd, uSun ), 0.0 ), hk = exp( -max( max( vW.y, cameraPosition.y ), 0.0 ) * 0.02 ), ff = 1.0 - exp( -dist * uDen * ( 0.18 + 0.82 * hk ) ); vec3 hc = mix( uHaze, uGlowC, 0.75 * pow( ds, 6.0 ) ); gl_FragColor.rgb = mix( gl_FragColor.rgb, hc, ff ); }\n${x.end ?? ''}`);
    s.vertexShader = v; s.fragmentShader = f;
  }; return m;
}
