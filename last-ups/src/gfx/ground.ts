// The field: lawn, clay, chalk and warning track, all worked out for each dot on the screen from where it is, so lines stay sharp at any distance.
import * as THREE from 'three';
import { DEG } from '../sim/num';
import type { Park } from '../sim/parks';
import { tex } from './mat';
export interface Turf { /** two greens, and the clay */ a: string; b: string; clay: string; /** how it is mown */ mow: 'none' | 'lines' | 'check' | 'rings' | 'rays'; /** width of a stripe */ wide: number; /** 0 a proper diamond, 1 worn patches in a back garden */ worn: number; /** colour outside the fence */ out: string }
export async function ground(P: Park, T: Turf): Promise<THREE.Group> {
  const [lc, ln, cc, cn] = await Promise.all([tex('tex/lawn_c'), tex('tex/lawn_n', false), tex('tex/clay_c'), tex('tex/clay_n', false)]), m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), F = P.fence.map(f => new THREE.Vector2(Math.sin(f[0] * DEG) * f[1], -Math.cos(f[0] * DEG) * f[1])); while (F.length < 6) F.push(F[F.length - 1].clone());
  const col = (c: string) => ({ value: new THREE.Color(c) }), B = P.base;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { lc: { value: lc }, ln: { value: ln }, cc: { value: cc }, cn: { value: cn }, gA: col(T.a), gB: col(T.b), gC: col(T.clay), gO: col(T.out), F: { value: F }, base: { value: B }, mound: { value: P.mound }, worn: { value: T.worn }, wide: { value: T.wide }, side: { value: P.side }, back: { value: P.back } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = ( modelMatrix * vec4( position, 1. ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D lc, ln, cc, cn; uniform vec3 gA, gB, gC, gO; uniform vec2 F[6]; uniform float base, mound, worn, wide, side, back; float clay_, chalk_;
      float seg( vec2 p, vec2 a, vec2 b ){ vec2 q = p - a, d = b - a; return length( q - d * clamp( dot( q, d ) / max( dot( d, d ), 1e-4 ), 0., 1. ) ); }
      float n2( vec2 p ){ return clamp( ( texture2D( cc, p ).g / max( .02, textureLod( cc, vec2( .5 ), 12. ).g ) - 1. ) * 1.6, -1., 1. ); }
      float cov( float d, float w ){ float f = max( fwidth( d ), 1e-4 ); return clamp( ( w - d ) / f + .5, 0., 1. ) * min( 1., w * 2. / f ); }`)
      .replace('#include <map_fragment>', `{
      vec2 p = vW.xz; float r = length( p ), far_ = length( vViewPosition ); vec2 q = vec2( p.x - p.y, -p.x - p.y ) * .70710678; /* along first base line, along third base line */
      float rough_ = n2( p * .31 ) * .5 + n2( p * .083 ) * .7; float sz = base / 27.4; vec2 mc = vec2( 0., -mound );
      /* clay: the skin round the infield, less the square of grass inside it */
      float skin = 29. * sz - length( p - mc * vec2( 1., .98 ) ); float inn = min( min( q.x, q.y ) - 1.7 * sz, base - 1.7 * sz - max( q.x, q.y ) ); float d = min( skin, -inn ); d = min( d, min( q.x, q.y ) + 1.9 * sz ); d = max( d, 4. * sz - r );
      for ( int i = 0; i < 3; i++ ) { vec2 b_ = i == 0 ? vec2( base, 0. ) : i == 1 ? vec2( base ) : vec2( 0., base ); d = max( d, min( 4. * sz - length( q - b_ ), skin + 2. ) ); } d = max( d, 2.75 * sz - length( p - mc ) );
      /* the lane: bare patches where feet have been */
      float w = max( 1.5 - r, 1.15 - length( p - mc ) ); w = max( w, .8 - min( min( length( q - vec2( base, 0. ) ), length( q - vec2( base ) ) ), length( q - vec2( 0., base ) ) ) ); w = max( w, .32 - min( min( seg( q, vec2( 0. ), vec2( base, 0. ) ), seg( q, vec2( base, 0. ), vec2( base ) ) ), min( seg( q, vec2( base ), vec2( 0., base ) ), seg( q, vec2( 0., base ), vec2( 0. ) ) ) ) ); w += rough_ * 1.3;
      d = mix( d + rough_ * .22, w, worn );
      /* the track in front of the fence, and foul ground */
      float fd = 1e3; for ( int i = 0; i < 5; i++ ) fd = min( fd, seg( p, F[i], F[i + 1] ) ); float a = atan( p.x, -p.y ), beyond = 0.; for ( int i = 0; i < 5; i++ ) { vec2 e = F[i + 1] - F[i]; if ( dot( e, e ) > .01 ) { float c1 = F[i].x * -p.y + F[i].y * p.x, c2 = p.x * -F[i + 1].y + p.y * F[i + 1].x; if ( c1 <= 0. && c2 <= 0. && ( e.x * ( p.y - F[i].y ) - e.y * ( p.x - F[i].x ) ) < 0. ) beyond = 1.; } }
      float line_ = -min( q.x, q.y ); if ( line_ > side + .5 || p.y > back + .5 ) beyond = 1.; if ( line_ > 0. && max( q.x, q.y ) > max( length( F[0] ), length( F[5] ) ) + 2. ) beyond = 1.; float track = ( 4.6 * sz - fd ); track = max( track, line_ - side + 3.2 * sz ); d = max( d, mix( track + rough_ * .1, -9., worn ) );
      float edge = max( fwidth( d ), .07 ); clay_ = smoothstep( -edge, edge, d );
      /* lawn */
      float mw = 0.; ${T.mow === 'lines' ? 'mw = sin( q.x * 3.14159 / wide );' : T.mow === 'check' ? 'mw = sin( q.x * 3.14159 / wide ) * .62 + sin( q.y * 3.14159 / wide ) * .62; ' : T.mow === 'rings' ? 'mw = sin( length( p - mc ) * 3.14159 / wide );' : T.mow === 'rays' ? 'mw = sin( a * 26. ) * step( 1., r / ( 29. * sz ) ) + sin( length( p - mc ) * 3.14159 / wide ) * step( r / ( 29. * sz ), 1. );' : ''}
      float hw = fwidth( mw ) + .12; mw = smoothstep( -hw, hw, mw ); vec3 v_ = normalize( vViewPosition ); vec3 lawn = mix( gA, gB, mw ); float lm = max( textureLod( lc, vec2( .5 ), 12. ).g, .02 ) * 2.; vec3 bl = texture2D( lc, p * .62 ).rgb / lm; vec3 bl2 = texture2D( lc, p.yx * .083 + .3 ).rgb / lm; float near_ = smoothstep( 38., 6., far_ ); lawn *= mix( 1., bl.g * 2., .25 + .6 * near_ ) * mix( 1., bl2.g * 2., .22 ); lawn = mix( lawn, lawn * vec3( 1.16, 1.03, .72 ), clamp( rough_ * .5 + .2 * worn, 0., .6 ) ); lawn = mix( lawn, gO * bl.g * 2., beyond );
      vec3 cm = max( textureLod( cc, vec2( .5 ), 12. ).rgb, vec3( .02 ) ), cl = texture2D( cc, p * .37 ).rgb / cm, cl2 = texture2D( cc, p.yx * .061 ).rgb / cm; cl = mix( vec3( dot( cl, vec3( .333 ) ) ), cl, .5 ); vec3 dirt = gC * cl * mix( vec3( 1. ), cl2, .45 ); dirt *= 1. - .1 * smoothstep( .35, .0, abs( d - .1 ) );
      vec3 c = mix( lawn, dirt, clay_ * ( 1. - beyond ) );
      /* chalk */
      float wd = .05 * mix( 1., .8, worn ), k = 0.; if ( worn < .5 ) { float past = step( 1.25 * sz, r ); k = max( cov( abs( q.y ), wd ) * step( 0., q.x ), cov( abs( q.x ), wd ) * step( 0., q.y ) ) * past * ( 1. - beyond ) * step( r, max( length( F[0] ), length( F[4] ) ) + 2. );
        vec2 bx = vec2( abs( p.x ) - 1.05, p.y ); vec2 hb = abs( bx ) - vec2( .61, .92 ); k = max( k, cov( abs( max( hb.x, hb.y ) ), .042 ) ); vec2 ct = abs( p - vec2( 0., 1.95 ) ) - vec2( .56, .85 ); k = max( k, cov( abs( max( ct.x, ct.y ) ), .04 ) * step( .95, p.y ) ); vec2 rl = vec2( q.x - base * .75, q.y + .92 * sz ); k = max( k, cov( abs( rl.y ), .045 ) * step( abs( rl.x ), base * .25 ) ); }
      chalk_ = k * ( .82 + .3 * rough_ ); c = mix( c, vec3( .86, .85, .8 ), clamp( chalk_, 0., 1. ) ); diffuseColor.rgb = c; }`)
      .replace('#include <normal_fragment_maps>', `{ vec2 p = vW.xz; float n_ = smoothstep( 26., 3., length( vViewPosition ) ); vec3 a_ = texture2D( ln, p * .62 ).xyz * 2. - 1., b_ = texture2D( cn, p * .37 ).xyz * 2. - 1.; vec2 d_ = mix( a_.xy * .75, b_.xy * .8, clay_ ) * n_; normal = normalize( normal + ( viewMatrix * vec4( d_.x, 0., -d_.y, 0. ) ).xyz ); }`);
  }; m.customProgramCacheKey = () => 'ground' + T.mow;
  const g = new THREE.Group(), flat = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2), m); flat.receiveShadow = true; g.add(flat);
  if (!T.worn) { const R = 2.75 * (B / 27.4), h = 0.25 * (B / 27.4), hill = new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2), pts: THREE.Vector2[] = []; hill.dispose(); for (let i = 0; i <= 10; i++) { const r = (i / 10) * R; pts.push(new THREE.Vector2(Math.max(r, 0.001), h * Math.min(1, (R - r) / (R * 0.72)))); } const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 36), m); mesh.position.set(0, 0.004, -P.mound); mesh.receiveShadow = true; m.side = THREE.DoubleSide; g.add(mesh); }
  return g;
}
/** height of the mound under somebody's feet */
export const lift = (P: Park, worn: number, x: number, z: number) => { if (worn) return 0; const k = P.base / 27.4, R = 2.75 * k, r = Math.hypot(x, z + P.mound); return 0.25 * k * Math.max(0, Math.min(1, (R - r) / (R * 0.72))); };
