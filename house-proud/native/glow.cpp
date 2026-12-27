#include "glow.h"
#include <chrono>
#include <godot_cpp/core/class_db.hpp>
#if defined(__linux__)
#include <sys/resource.h>
#include <sys/syscall.h>
#include <unistd.h>
#endif
static const float PI = 3.14159265f;
static inline V3 g(Vector3 v) { return {(float)v.x, (float)v.y, (float)v.z}; }
static Xf g(const Transform3D &t) { Xf r; r.x = g(t.basis.get_column(0)); r.y = g(t.basis.get_column(1)); r.z = g(t.basis.get_column(2)); r.o = g(t.origin); return r; }
static uint32_t hash3(V3 p) { auto q = [](float f) { return (uint32_t)(int)std::lround(f * 500); }; uint32_t h = q(p.x) * 73856093u ^ q(p.y) * 19349663u ^ q(p.z) * 83492791u; h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; return h ^ (h >> 16); }
static inline void frame(V3 n, V3 &t, V3 &b) { float s = n.z >= 0 ? 1 : -1, a = -1 / (s + n.z), c = n.x * n.y * a; t = V3(1 + s * n.x * n.x * a, s * c, -s * n.x); b = V3(c, s + n.y * n.y * a, -n.y); }
static void nice_down() {
#if defined(__linux__)
	setpriority(PRIO_PROCESS, (id_t)syscall(SYS_gettid), 6); // the picture and the finger come first
#endif
}

Glow::Glow() { int c = (int)std::thread::hardware_concurrency(); threads = c > 5 ? c - 2 : std::max(1, c); }
Glow::~Glow() { stop(); }
void Glow::stop() { halt = true; if (boss.joinable()) boss.join(); halt = false; busy = false; pbusy = false; }
void Glow::clear() { stop(); meshes.clear(); inst.clear(); lamps.clear(); portals.clear(); tex.clear(); mats.clear(); total = 0; holes.clear(); for (int i = 0; i < 2; i++) { cache[i].clear(); acc[i].clear(); out[i].clear(); direct[i].clear(); pub[i].clear(); } dirty = true; }

template <class F> void Glow::each(int n, int grain, F f) {
	std::atomic<int> next{0}; auto run = [&]() { nice_down(); for (;;) { while (asleep && !halt) std::this_thread::sleep_for(std::chrono::milliseconds(60)); int a = next.fetch_add(grain); if (a >= n || halt) return; f(a, std::min(n, a + grain)); } };
	std::vector<std::thread> t; for (int i = 1; i < threads; i++) t.emplace_back(run); run(); for (auto &x : t) x.join();
}

static void fill(Mesh &m, const PackedVector3Array &p, const PackedVector3Array &n, const PackedVector2Array &uv, const PackedInt32Array &idx, const PackedByteArray &col) {
	int c = (int)p.size(); m.p.resize(c); m.n.resize(c); m.uv.assign(c * 2, 0); for (int i = 0; i < c; i++) { m.p[i] = g(p[i]); m.n[i] = g(n[i]); if (i < uv.size()) { m.uv[i * 2] = uv[i].x; m.uv[i * 2 + 1] = uv[i].y; } }
	m.idx.resize(idx.size()); for (int i = 0; i < idx.size(); i++) m.idx[i] = (uint32_t)idx[i]; m.col.assign(c * 4, 0); if (col.size() == c * 4) memcpy(m.col.data(), col.ptr(), c * 4); else for (int i = 0; i < c * 4; i++) m.col[i] = i % 4 == 3 ? 0 : 160; m.finish();
}
int Glow::add_mesh(PackedVector3Array p, PackedVector3Array n, PackedVector2Array uv, PackedInt32Array idx, PackedByteArray col) { auto m = std::make_shared<Mesh>(); fill(*m, p, n, uv, idx, col); stop(); for (size_t i = 0; i < meshes.size(); i++) if (!meshes[i]) { meshes[i] = m; return (int)i; } meshes.push_back(m); return (int)meshes.size() - 1; }
void Glow::free_mesh(int id) { stop(); if (id >= 0 && id < (int)meshes.size()) meshes[id].reset(); }
int Glow::alloc(int n) {
	for (size_t i = 0; i < holes.size(); i++) if (holes[i].second >= n) { int a = holes[i].first; holes[i].first += n; holes[i].second -= n; if (!holes[i].second) holes.erase(holes.begin() + i); return a; }
	int a = total; total += n; for (int k = 0; k < 2; k++) { cache[k].resize(total); acc[k].resize(total); out[k].resize(total); direct[k].resize(total); } return a;
}
static void give(std::vector<std::pair<int, int>> &h, int a, int n) { h.push_back({a, n}); std::sort(h.begin(), h.end()); std::vector<std::pair<int, int>> o; for (auto &e : h) if (!o.empty() && o.back().first + o.back().second == e.first) o.back().second += e.second; else o.push_back(e); h.swap(o); }
int Glow::add_inst(int mesh, Transform3D xf, bool bake) {
	stop(); Inst n; n.mesh = mesh; n.on = true; n.bake = bake; n.m = g(xf); n.inv = n.m.inverse(); if (bake) { int c = (int)meshes[mesh]->p.size(); n.at = alloc(c); V3 s[2] = {0, 0}; for (int k = 0; k < 2; k++) { keep[k].resize(total); for (int i = 0; i < c; i++) { keep[k][n.at + i] = Smp{}; cache[k][n.at + i] = s[k]; out[k][n.at + i] = Smp{s[k], V3(0, 1, 0)}; } } }
	dirty = true; for (size_t i = 0; i < inst.size(); i++) if (!inst[i].on) { inst[i] = n; return (int)i; } inst.push_back(n); return (int)inst.size() - 1;
}
void Glow::free_inst(int id) { if (id < 0 || id >= (int)inst.size() || !inst[id].on) return; stop(); Inst &i = inst[id]; if (i.at >= 0) give(holes, i.at, (int)meshes[i.mesh]->p.size()); i = Inst(); dirty = true; }
void Glow::set_mesh(int id, PackedVector3Array p, PackedVector3Array n, PackedVector2Array uv, PackedInt32Array idx, PackedByteArray col) { stop(); auto m = std::make_shared<Mesh>(); fill(*m, p, n, uv, idx, col); size_t old = meshes[id] ? meshes[id]->p.size() : 0; for (auto &i : inst) if (i.on && i.mesh == id && i.bake) { give(holes, i.at, (int)old); i.at = alloc((int)m->p.size()); } meshes[id] = m; dirty = true; }
void Glow::move_inst(int id, Transform3D xf) { stop(); inst[id].m = g(xf); inst[id].inv = inst[id].m.inverse(); dirty = true; }
void Glow::look_inst(int id, Color t, float glass, bool shown, int mat) { stop(); Inst &i = inst[id]; i.tint = V3(t.r, t.g, t.b); i.glass = glass; if (i.shown != shown) dirty = true; i.shown = shown; i.mat = mat; }

void Glow::top_build() {
	if (!dirty) return; dirty = false; topOf.clear(); std::vector<Box> bx;
	for (size_t k = 0; k < inst.size(); k++) { Inst &i = inst[k]; if (!i.on || !i.shown || i.mesh < 0 || !meshes[i.mesh] || meshes[i.mesh]->idx.empty()) continue; const Box &a = meshes[i.mesh]->bvh.all; Box b; for (int c = 0; c < 8; c++) b.add(i.m.pt(V3(c & 1 ? a.b.x : a.a.x, c & 2 ? a.b.y : a.a.y, c & 4 ? a.b.z : a.a.z))); i.box = b; bx.push_back(b); topOf.push_back((int)k); }
	top.build(bx, 1);
}
bool Glow::closest(V3 o, V3 d, Hit &h) const {
	bool any = false; top.walk(o, d, h.t, [&](int a, int n) { for (int k = a; k < a + n; k++) { int id = topOf[top.prim[k]]; const Inst &i = inst[id]; if (meshes[i.mesh]->ray(i.inv.pt(o), i.inv.dir(d), h)) { h.inst = id; any = true; } } return false; }); return any;
}
static inline float through(const Mesh &m, const Inst &i, const Hit &h, V3 &c) { const uint32_t *t = &m.idx[h.tri * 3]; float w = 1 - h.u - h.v; const uint8_t *q = m.col.data(); float a = (q[t[0] * 4 + 3] * w + q[t[1] * 4 + 3] * h.u + q[t[2] * 4 + 3] * h.v) / 255.f; if (i.glass > 0) a = std::max(a, i.glass); if (a > 0) c = V3(q[t[0] * 4], q[t[0] * 4 + 1], q[t[0] * 4 + 2]) * (1 / 255.f); return a; }
// How much light gets from o along d over distance t: nothing, everything, or what a lampshade, curtain or leaves let by.
V3 Glow::vis(V3 o, V3 d, float t, bool sun) const {
	V3 k(1); int was = -1; for (int step = 0; step < 12; step++) { Hit h; h.t = t; if (!closest(o, d, h)) return k; const Inst &i = inst[h.inst]; bool same = h.inst == was && h.t < .012f; was = h.inst; /* the two sides of a thin shade count once */ const Mesh &m = *meshes[i.mesh]; if (!m.see && i.glass <= 0) return 0; V3 c; float a = through(m, i, h, c); if (a <= .004f) return 0; if (!same) k *= (i.glass > .8f ? V3(a) : c * i.tint * a); o = o + d * (h.t + 1e-3f); t -= h.t + 1e-3f; if (t <= 0 || lum(k) < .004f) break; } return k;
}
V3 Glow::sky(V3 d) const {
	if (!ew) return 0; float u = std::atan2(d.x, -d.z) / (2 * PI) + .5f, v = std::acos(std::max(-1.f, std::min(1.f, d.y))) / PI; float x = u * ew - .5f, y = v * eh - .5f; int x0 = (int)std::floor(x), y0 = (int)std::floor(y); float fx = x - x0, fy = y - y0;
	auto at = [&](int a, int b) { a = (a % ew + ew) % ew; b = std::max(0, std::min(eh - 1, b)); return env[b * ew + a]; }; return (at(x0, y0) * ((1 - fx) * (1 - fy)) + at(x0 + 1, y0) * (fx * (1 - fy)) + at(x0, y0 + 1) * ((1 - fx) * fy) + at(x0 + 1, y0 + 1) * (fx * fy)) * envK;
}
void Glow::set_env(PackedFloat32Array a, int w, int h, float k) { stop(); { uint64_t q = 1469598103934665603ull; for (int64_t i = 0; i < a.size(); i++) q = (q ^ (uint64_t)(int64_t)std::lround(a[i] * k * 4096)) * 1099511628211ull; if (q != env_key) other = true; env_key = q; } ew = w; eh = h; envK = k; env.resize(w * h); for (int i = 0; i < w * h; i++) env[i] = V3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
	double m = 0; int up = std::max(1, w * h / 2); for (int i = 0; i < up && i < w * h; i++) m += lum(env[i]); float top = (float)(m / up) * 3.5f; for (auto &e : env) { float l = lum(e); if (l > top && l > 0) e = e * (top / l); } } // the sun and the moon are lit on their own; left in here they turn into blotches
void Glow::set_sun(Vector3 d, Color c, float k, float r) { stop(); if (len(norm(g(d)) - sunDir) > .001f || len(V3(c.r, c.g, c.b) * k - sunCol) > .002f * len(sunCol)) other = true; sunDir = norm(g(d)); sunCol = V3(c.r, c.g, c.b) * k; sunR = r; }
void Glow::set_lamps(PackedFloat32Array a) { stop(); lamps.clear(); for (int i = 0; i + 11 < a.size(); i += 12) { Lamp l; l.p = V3(a[i], a[i + 1], a[i + 2]); l.r = a[i + 3]; l.c = V3(a[i + 4], a[i + 5], a[i + 6]); l.dir = V3(a[i + 7], a[i + 8], a[i + 9]); l.cone = a[i + 10]; l.clear = a[i + 11]; lamps.push_back(l); } }
void Glow::set_portals(PackedFloat32Array a) { stop(); portals.clear(); for (int i = 0; i + 8 < a.size(); i += 9) { Portal p; p.c = V3(a[i], a[i + 1], a[i + 2]); p.u = V3(a[i + 3], a[i + 4], a[i + 5]); p.v = V3(a[i + 6], a[i + 7], a[i + 8]); V3 c = cross(p.u, p.v); p.n = norm(c); p.area = 4 * len(c); portals.push_back(p); } }

static inline float port_w(const Portal &q, V3 p) { V3 d = q.c - p; float l = std::sqrt(dot(d, d)) + .3f; return q.area * (std::fabs(dot(d, q.n)) / l + .15f) / (l * l); }
float Glow::portal_pdf(V3 p, V3 d) const {
	float tot = 0, s = 0; for (auto &q : portals) { float w = port_w(q, p); tot += w; float dn = dot(d, q.n); if (std::fabs(dn) < 1e-4f) continue; float t = dot(q.c - p, q.n) / dn; if (t <= 1e-3f) continue; V3 h = p + d * t - q.c; float a = dot(h, q.u) / dot(q.u, q.u), b = dot(h, q.v) / dot(q.v, q.v); if (std::fabs(a) > 1 || std::fabs(b) > 1) continue; s += w * t * t / (std::fabs(dn) * q.area); } return tot > 0 ? s / tot : 0;
}
void Glow::surface(const Hit &h, V3 d, V3 &n, V3 &alb, int base[3], float w[3]) const {
	const Inst &i = inst[h.inst]; const Mesh &m = *meshes[i.mesh]; const uint32_t *t = &m.idx[h.tri * 3]; w[0] = 1 - h.u - h.v; w[1] = h.u; w[2] = h.v; V3 a; n = 0; for (int k = 0; k < 3; k++) { a += V3(m.col[t[k] * 4], m.col[t[k] * 4 + 1], m.col[t[k] * 4 + 2]) * w[k]; n += m.n[t[k]] * w[k]; base[k] = i.at < 0 ? -1 : i.at + (int)t[k]; }
	n = i.m.nrm(n); if (dot(n, d) > 0) n = -n; alb = a * (1 / 255.f) * i.tint;
}
// What a ray sees: 0 daylight, 1 lamps. Uses what is already known about the light where it lands.
V3 Glow::look(V3 o, V3 d, int kind, Rng &r) const {
	V3 k(1); int was = -1; for (int s = 0; s < 9; s++) { Hit h; if (!closest(o, d, h)) return kind ? V3(0) : k * sky(d); const Inst &i = inst[h.inst]; const Mesh &m = *meshes[i.mesh]; V3 c; float a = m.see || i.glass > 0 ? through(m, i, h, c) : 0; bool same = h.inst == was && h.t < .012f && a > .004f; if (same || (a > 0 && r.f() < a)) { if (i.glass < .8f && !same) k *= c * i.tint; was = h.inst; o = o + d * (h.t + 1e-3f); continue; }
		if (i.at < 0) return 0; V3 n, alb; int b[3]; float w[3]; surface(h, d, n, alb, b, w); V3 e; for (int q = 0; q < 3; q++) e += cache[kind][b[q]] * w[q]; V3 L = k * alb * e; if (kind) { float l = lum(L); if (l > .05f) L = L * (.05f / l); } return L; } /* the inside of a lampshade, a finger from the bulb, must not turn into bright spots on the wall */
	return 0;
}
// The same for both kinds of light with one ray
void Glow::look2(V3 o, V3 d, Rng &r, V3 &day, V3 &lamp) const {
	V3 k(1); int was = -1; day = lamp = 0; for (int s = 0; s < 9; s++) { Hit h; if (!closest(o, d, h)) { day = k * sky(d); return; } const Inst &i = inst[h.inst]; const Mesh &m = *meshes[i.mesh]; V3 c; float a = m.see || i.glass > 0 ? through(m, i, h, c) : 0; bool same = h.inst == was && h.t < .012f && a > .004f; if (same || (a > 0 && r.f() < a)) { if (i.glass < .8f && !same) k *= c * i.tint; was = h.inst; o = o + d * (h.t + 1e-3f); continue; }
		if (i.at < 0) return; V3 n, alb; int b[3]; float w[3]; surface(h, d, n, alb, b, w); V3 e, f; for (int q = 0; q < 3; q++) { e += cache[0][b[q]] * w[q]; f += cache[1][b[q]] * w[q]; } day = k * alb * e; lamp = k * alb * f; float l = lum(lamp); if (l > .05f) lamp = lamp * (.05f / l); return; }
}
template <class T> void Glow::spread(std::vector<T> &s) { for (size_t ik = 0; ik < inst.size(); ik++) { auto &i = inst[ik]; if (!i.on || !i.bake || !i.shown || i.mesh < 0 || !act[ik]) continue; const Mesh &m = *meshes[i.mesh]; if (m.rep.empty()) continue; int n = (int)m.p.size(); std::vector<T> o(n); for (int v = 0; v < n; v++) { T q{}; float sw = 0; for (int k = 0; k < 4; k++) { float w = m.part[v * 4 + k]; int u = i.at + m.from[v * 4 + k]; if (w <= 0 || (bur[u] && !hid[i.at + v])) continue; sw += w; const T &x = s[u]; if constexpr (std::is_same_v<T, Smp>) { q.e += x.e * w; q.d += x.d * w; } else q += x * w; } if (sw > 0 && sw < .999f) { if constexpr (std::is_same_v<T, Smp>) { q.e = q.e * (1.f / sw); q.d = q.d * (1.f / sw); } else q = q * (1.f / sw); } o[v] = q; } std::copy(o.begin(), o.end(), s.begin() + i.at); } }
// After a small change most of a house looks as it did. So: which corners get some of their light past something that changed, and how much of it? The others keep the light they have, and in between the two are mixed. That is most of the work saved, and most of the heat.
static bool crosses(const Box &b, V3 o, V3 d, float far_, float &in, float &out) { in = 0; out = far_; for (int k = 0; k < 3; k++) { float p = o[k], q = d[k], lo = b.a[k] - .015f, hi = b.b[k] + .015f; if (std::fabs(q) < 1e-7f) { if (p < lo || p > hi) return false; continue; } float x = (lo - p) / q, y = (hi - p) / q; if (x > y) std::swap(x, y); in = std::max(in, x); out = std::min(out, y); if (in > out) return false; } return true; }
void Glow::remember() { // how everything stands and shines, once the light for it is ready
	before.clear(); for (auto &i : inst) if (i.on && i.shown && i.mesh >= 0) before.push_back({look_key(i), i.box}); std::sort(before.begin(), before.end(), [](const Was &a, const Was &b) { return a.k < b.k; }); lamps0 = lamps; portals0 = portals;
}
uint64_t Glow::look_key(const Inst &i) const { uint64_t h = key(i); for (float f : {i.tint.x, i.tint.y, i.tint.z, i.glass}) { h = (h ^ (uint64_t)(int64_t)std::lround(f * 1000)) * 1099511628211ull; h ^= h >> 29; } return h; }
void Glow::settle() {
	mix.clear(); std::vector<Box> bx; std::vector<uint8_t> moved(inst.size(), 0); std::vector<std::pair<uint64_t, int>> now; for (size_t k = 0; k < inst.size(); k++) { const Inst &i = inst[k]; if (i.on && i.shown && i.mesh >= 0) now.push_back({look_key(i), (int)k}); } std::sort(now.begin(), now.end());
	for (size_t a = 0, b = 0; a < before.size() || b < now.size();) { if (b == now.size() || (a < before.size() && before[a].k < now[b].first)) bx.push_back(before[a++].b); else if (a == before.size() || now[b].first < before[a].k) { moved[now[b].second] = 1; bx.push_back(inst[now[b].second].box); b++; } else { a++; b++; } }
	auto portal_box = [&](const Portal &p) { Box b; for (int c = 0; c < 4; c++) b.add(p.c + p.u * (c & 1 ? 1.f : -1.f) + p.v * (c & 2 ? 1.f : -1.f)); return b; }; auto same_p = [](const Portal &a, const Portal &b) { return len(a.c - b.c) + len(a.u - b.u) + len(a.v - b.v) < .003f; };
	for (auto &p : portals) if (!std::any_of(portals0.begin(), portals0.end(), [&](const Portal &q) { return same_p(p, q); })) bx.push_back(portal_box(p)); for (auto &p : portals0) if (!std::any_of(portals.begin(), portals.end(), [&](const Portal &q) { return same_p(p, q); })) bx.push_back(portal_box(p));
	auto same_l = [](const Lamp &a, const Lamp &b) { return len(a.p - b.p) < .002f && len(a.c - b.c) <= .004f * len(b.c) && len(a.dir - b.dir) < .01f && std::fabs(a.cone - b.cone) < .001f && std::fabs(a.r - b.r) < .001f; }; std::vector<Lamp> odd;
	for (auto &l : lamps) if (!std::any_of(lamps0.begin(), lamps0.end(), [&](const Lamp &q) { return same_l(l, q); })) odd.push_back(l); for (auto &l : lamps0) if (!std::any_of(lamps.begin(), lamps.end(), [&](const Lamp &q) { return same_l(l, q); })) odd.push_back(l);
	if (bx.size() > 60 || pts.empty()) return; // too much is new to be choosy
	Box all; for (auto &b : bx) all.add(b); double mean[2] = {0, 0}; for (auto &q : pts) for (int k = 0; k < 2; k++) mean[k] += lum(cache[k][q.v]) / pts.size();
	Smp none{}; mix.assign(total, none); each((int)pts.size(), 256, [&](int a, int b) { for (int i = a; i < b; i++) { const Pt &q = pts[i]; const Inst &I = inst[q.inst]; if (!I.lit || moved[q.inst]) { mix[q.v].e = V3(1); continue; } double c[2] = {0, 0}; uint32_t hs = hash3(q.p); Rng r{hs ^ 77u}; r.f(); float in, out, e0, e1;
		auto near_ = [&](V3 d, float far_) { bool any = false; in = 1e30f; out = 0; if (bx.empty() || !crosses(all, q.p, d, far_, e0, e1)) return false; for (auto &x : bx) if (crosses(x, q.p, d, far_, e0, e1)) { any = true; in = std::min(in, e0); out = std::max(out, e1); } return any; };
		V3 t, bt; frame(q.n, t, bt); const int N = 40; float r1 = (hs & 0xffff) / 65536.f, r2 = (hs >> 16) / 65536.f;
		for (int j = 0; j < N; j++) { float u = r1 + j * .7548776662f, v = r2 + j * .5698402910f; u -= std::floor(u); v -= std::floor(v); float ra = std::sqrt(u), ph = 2 * PI * v; V3 d = t * (ra * std::cos(ph)) + bt * (ra * std::sin(ph)) + q.n * std::sqrt(std::max(0.f, 1 - u)); if (!near_(d, 1e4f)) continue;
			if (in > .02f && lum(vis(q.p, d, in - .01f)) <= 0) continue; V3 A[2], B[2]; look2(q.p, d, r, A[0], B[0]); look2(q.p + d * (out + .002f), d, r, A[1], B[1]); c[0] += std::max(lum(A[0]), lum(A[1])) / N; c[1] += std::max(lum(B[0]), lum(B[1])) / N; }
		auto shine = [&](const Lamp &l, bool is_odd) { V3 w = l.p - q.p; float ds = len(w); V3 d = w * (1 / std::max(ds, 1e-4f)); float co = dot(d, q.n); if (co <= 0) return; float k = co / (ds * ds + l.r * l.r * .5f) / PI; if (l.cone > -1) { float f = (-dot(d, l.dir) - l.cone) / (1 - l.cone) * 1.6f; if (f <= 0) return; f = std::min(1.f, f); k *= f * f * (3 - 2 * f); } if (lum(l.c) * k < .002f * mean[1]) return;
			float to = ds - std::max(1e-3f, std::min(l.clear, ds * .6f)); bool past = near_(d, to); if (!is_odd && !past) return; float s = lum(vis(q.p, d, to)); if (past && (in < .02f || lum(vis(q.p, d, in - .01f)) > 0)) s = std::max(s, out + .002f < to ? lum(vis(q.p + d * (out + .002f), d, to - out - .002f)) : 1.f); c[1] += lum(l.c) * k * s; };
		for (auto &l : lamps) shine(l, false); for (auto &l : odd) shine(l, true);
		if (lum(sunCol) > 0) { float s = dot(q.n, sunDir); if (s > 0 && near_(sunDir, 1e4f) && (in < .02f || lum(vis(q.p, sunDir, in - .01f, true)) > 0)) c[0] += lum(sunCol) * s / PI * std::max(lum(vis(q.p, sunDir, 1e4f, true)), lum(vis(q.p + sunDir * (out + .002f), sunDir, 1e4f, true))); }
		double most = 0; for (int k = 0; k < 2; k++) most = std::max(most, c[k] / std::max({(double)lum(cache[k][q.v]), .15 * mean[k], 1e-9})); float w = (float)std::max(0., std::min(1., (most - .03) / .07)); mix[q.v].e = V3(w * w * (3 - 2 * w)); } });
	if (halt) return; spread(mix); uncover(mix); std::vector<Smp> o(mix.size()); // softly from one to the other
	for (int turn = 0; turn < 4; turn++) { for (size_t k = 0; k < inst.size(); k++) { const Inst &i = inst[k]; if (!i.on || !i.bake || !i.shown || i.mesh < 0 || !act[k]) continue; const Mesh &m = *meshes[i.mesh]; each((int)m.p.size(), 2048, [&](int a, int b) { for (int v = a; v < b; v++) { float s = mix[i.at + v].e.x, n = 1; for (uint32_t e = m.nb0[v]; e < m.nb0[v + 1]; e++) if (dot(m.n[v], m.n[m.nb[e]]) > .85f) { s += mix[i.at + m.nb[e]].e.x; n++; } o[i.at + v].e = V3(s / n); } }); } mix.swap(o); }
	std::vector<float> top_(inst.size(), 0); for (size_t k = 0; k < inst.size(); k++) { const Inst &i = inst[k]; if (!i.on || !i.bake || !i.shown || i.mesh < 0 || !act[k]) continue; const Mesh &m = *meshes[i.mesh]; int n = (int)m.p.size(); for (int v = 0; v < n; v++) { float &w = mix[i.at + v].e.x; if (w < .02f) w = 0; if (!i.lit || moved[k]) w = 1; top_[k] = std::max(top_[k], w); } if (top_[k] <= 0) { act[k] = 0; continue; }
		if (!m.rep.empty()) for (int v = 0; v < n; v++) if (mix[i.at + v].e.x > 0) for (int j = 0; j < 4; j++) if (m.part[v * 4 + j] > 0) mix[i.at + m.from[v * 4 + j]].d.x = 1; } // corners that others are mixed from are needed as well
	pts.erase(std::remove_if(pts.begin(), pts.end(), [&](const Pt &q) { return !act[q.inst] || (mix[q.v].e.x <= 0 && mix[q.v].d.x <= 0); }), pts.end());
}
void Glow::gather(bool choosy) {
	act.assign(inst.size(), 1); if (foc) for (size_t k = 0; k < inst.size(); k++) { const Box &q = inst[k].box; auto in = [&](const Box &f) { bool t = q.a.x < f.b.x && q.b.x > f.a.x && q.a.y < f.b.y && q.b.y > f.a.y && q.a.z < f.b.z && q.b.z > f.a.z; float over = std::max(std::max(f.a.x - q.a.x, q.b.x - f.b.x), std::max(f.a.z - q.a.z, q.b.z - f.b.z)); return t && over < 1.5f; }; bool any = in(fbox) || (with_new && !inst[k].lit); for (auto &f : more_focus) any = any || in(f); act[k] = any; }
	pts.clear(); pts.reserve(total); for (size_t k = 0; k < inst.size(); k++) { const Inst &i = inst[k]; if (!i.on || !i.bake || !i.shown || i.mesh < 0 || !act[k]) continue; const Mesh &m = *meshes[i.mesh]; size_t c = m.rep.empty() ? m.p.size() : m.rep.size(); for (size_t j = 0; j < c; j++) { size_t v = m.rep.empty() ? j : m.rep[j]; Pt p; p.n = i.m.nrm(m.n[v]); V3 at = m.p[v]; if (m.rep.empty()) { V3 c; int near = 0; for (uint32_t e = m.nb0[v]; e < m.nb0[v + 1]; e++) if (dot(m.n[v], m.n[m.nb[e]]) > .85f) { c += m.p[m.nb[e]]; near++; } if (near > 1) { V3 to = c * (1.f / near) - at; float l = len(to); if (l > 1e-4f) at = at + to * (std::min(.012f, l * .35f) / l); } } /* a corner right on the edge of a wall would look over the top of it */ p.p = i.m.pt(at) + p.n * .004f; p.inst = (int)k; p.v = i.at + (int)v; pts.push_back(p); } }
	// corners pressed against something, such as a wall behind a picture, see only darkness; they are found here and take their light from beside it
	hid.resize(total, 0); for (auto &q : pts) hid[q.v] = 0; each((int)pts.size(), 512, [&](int a, int b) { for (int i = a; i < b; i++) { const Pt &q = pts[i]; V3 t, bt; frame(q.n, t, bt); int c = 0, bk = 0; for (int j = 0; j < 7; j++) { float an = j * 1.0472f, s = j == 6 ? 0 : .6f; V3 d = t * (s * std::cos(an)) + bt * (s * std::sin(an)) + q.n * (j == 6 ? 1 : .8f); Hit h; h.t = .4f; if (!closest(q.p, d, h)) continue; if (h.t < .045f) c++;
		const Inst &I = inst[h.inst]; const Mesh &M = *meshes[I.mesh]; const uint32_t *T = &M.idx[h.tri * 3]; V3 A = M.p[T[0]], gn = cross(M.p[T[1]] - A, M.p[T[2]] - A); if (dot(gn, M.n[T[0]] + M.n[T[1]] + M.n[T[2]]) < 0) gn = -gn; if (dot(I.m.nrm(gn), d) > 0) bk++; } // seeing the back of things means being inside one
		if (c >= 6 || bk >= 4) hid[q.v] = 1; } });
	// Large pieces are measured at some of their corners only (rep). The rest leave the hidden ones out of their mixture, and count as hidden when nothing else is left.
	bur = hid; each((int)inst.size(), 1, [&](int a, int b) { for (int k = a; k < b; k++) { const Inst &i = inst[k]; if (!i.on || !i.bake || !i.shown || i.mesh < 0 || !act[k]) continue; const Mesh &m = *meshes[i.mesh]; if (m.rep.empty()) continue; for (int v = 0; v < (int)m.p.size(); v++) { bool all = true; for (int j = 0; j < 4; j++) if (m.part[v * 4 + j] > 0 && !bur[i.at + m.from[v * 4 + j]]) all = false; hid[i.at + v] = all; } } });
	pts.erase(std::remove_if(pts.begin(), pts.end(), [&](const Pt &q) { return (bool)bur[q.v]; }), pts.end()); // nothing is worked out for a place nobody can see
	mix.clear(); if (choosy) settle(); std::vector<Smp> t0; if (!mix.empty()) t0 = tight;
	// A camera makes more of the shade where things stand close together than the sums alone do. Kept apart: it colours what is seen, not what is bounced on.
	{ Smp one{}; one.e = V3(1); tight.resize(total, one); } each((int)pts.size(), 512, [&](int a, int b) { const float R = .5f; const int N = 32; for (int i = a; i < b; i++) { const Pt &q = pts[i]; uint32_t hs = hash3(q.p); float r1 = (hs & 0xffff) / 65536.f, r2 = (hs >> 16) / 65536.f; V3 t, bt; frame(q.n, t, bt); float o = 0; for (int j = 0; j < N; j++) { float u = r1 + j * .7548776662f, v = r2 + j * .5698402910f; u -= std::floor(u); v -= std::floor(v); float ra = std::sqrt(u), ph = 2 * PI * v; Hit h; h.t = R; if (closest(q.p, t * (ra * std::cos(ph)) + bt * (ra * std::sin(ph)) + q.n * std::sqrt(1 - u), h)) o += (1 - h.t / R) * (meshes[inst[h.inst].mesh]->see ? .5f : 1.f); } tight[q.v].e = V3(std::exp(-1.25f * o / N)); } });
	spread(tight); uncover(tight); smooth(tight, 2, .25f); if (!mix.empty()) blend(tight, t0);
}
void Glow::blend(std::vector<Smp> &s, const std::vector<Smp> &old) { for (size_t k = 0; k < inst.size(); k++) { const Inst &i = inst[k]; if (!i.on || !i.bake || !i.shown || i.mesh < 0 || !act[k]) continue; for (int v = i.at, e = v + (int)meshes[i.mesh]->p.size(); v < e && v < (int)old.size(); v++) { float w = mix[v].e.x; s[v] = Smp{old[v].e * (1 - w) + s[v].e * w, old[v].d * (1 - w) + s[v].d * w}; } } }
void Glow::uncover(std::vector<Smp> &s) { for (size_t ik = 0; ik < inst.size(); ik++) { auto &i = inst[ik]; if (!i.on || !i.bake || !i.shown || i.mesh < 0 || !act[ik]) continue; const Mesh &m = *meshes[i.mesh]; std::vector<int> left; for (int v = 0; v < (int)m.p.size(); v++) if (hid[i.at + v]) left.push_back(v); std::vector<uint8_t> ok(m.p.size(), 1); for (int v : left) ok[v] = 0; for (int t = 0; t < 12 && !left.empty(); t++) { std::vector<int> nx, done; std::vector<Smp> val; for (int v : left) { Smp q{}; int c = 0; for (uint32_t e = m.nb0[v]; e < m.nb0[v + 1]; e++) { uint32_t u = m.nb[e]; if (!ok[u] || dot(m.n[u], m.n[v]) < .8f) continue; q.e += s[i.at + u].e; q.d += s[i.at + u].d; c++; } if (c) { done.push_back(v); val.push_back(Smp{q.e * (1.f / c), q.d * (1.f / c)}); } else nx.push_back(v); } if (done.empty()) break; for (size_t j = 0; j < done.size(); j++) { s[i.at + done[j]] = val[j]; ok[done[j]] = 1; } left.swap(nx); } } }

// Light is kept as "how bright a perfectly white surface would look here", so nothing needs dividing by pi later.
void Glow::pass(int no, int rays, bool first) {
	const int nh = rays, np = portals.empty() ? 0 : std::max(8, rays / 2);
	each((int)pts.size(), 256, [&](int a, int b) { std::vector<float> pw(portals.size());
		for (int i = a; i < b; i++) { const Pt &q = pts[i]; uint32_t hs = hash3(q.p); Rng r{hs ^ (uint32_t)no * 0x9e3779b9u}; r.f(); V3 t, bt; frame(q.n, t, bt); float r1 = (hs & 0xffff) / 65536.f, r2 = (hs >> 16) / 65536.f; Smp s[2];
			auto put = [&](V3 d, V3 L, float w, int k) { V3 c = L * w; s[k].e += c; s[k].d += d * lum(c); };
			for (int j = 0; j < nh; j++) { uint32_t n = (uint32_t)(no * nh + j); float u = r1 + n * .7548776662f, v = r2 + n * .5698402910f; u -= std::floor(u); v -= std::floor(v); float ra = std::sqrt(u), ph = 2 * PI * v, z = std::sqrt(std::max(0.f, 1 - u)); V3 d = t * (ra * std::cos(ph)) + bt * (ra * std::sin(ph)) + q.n * z; float ph_ = z / PI; if (ph_ < 1e-6f) continue;
				float pp = np ? portal_pdf(q.p, d) : 0, w = ph_ / (nh * ph_ + np * pp); // f = cos/pi over the density
				if (lamps.empty()) put(d, look(q.p, d, 0, r), w, 0); else { V3 A, B; look2(q.p, d, r, A, B); put(d, A, w, 0); put(d, B, 1.f / nh, 1); } }
			if (np) { float tot = 0; for (size_t k = 0; k < portals.size(); k++) tot += pw[k] = port_w(portals[k], q.p);
				for (int j = 0; j < np; j++) { uint32_t n = (uint32_t)(no * np + j); float s0 = (j + r.f()) / np * tot; size_t k = 0; while (k + 1 < portals.size() && s0 > pw[k]) s0 -= pw[k++]; const Portal &o = portals[k]; float u = r2 + n * .7548776662f, v = r1 + n * .5698402910f; u -= std::floor(u); v -= std::floor(v); V3 to = o.c + o.u * (2 * u - 1) + o.v * (2 * v - 1) - q.p; float l = len(to); if (l < 1e-3f) continue; V3 d = to * (1 / l); float c = dot(d, q.n); if (c <= 0) continue; float pp = portal_pdf(q.p, d); if (pp < 1e-8f) continue; float w = (c / PI) / (nh * c / PI + np * pp); put(d, look(q.p, d, 0, r), w, 0); } }
			// straight from the lamps, once per pass with different points on each
			V3 dl; for (auto &l : lamps) { V3 c = l.p - q.p; float d2 = dot(c, c), ds = std::sqrt(d2); if (dot(c, q.n) < -l.r * ds) continue; if (lum(l.c) / std::max(.01f, d2) < .0008f) continue; int m = first ? 4 : 6; V3 dn = c * (1 / ds), x, y; frame(dn, x, y); float ro = r.f();
				for (int j = 0; j < m; j++) { float rr = l.r * std::sqrt((j + r.f()) / m), an = 2 * PI * (ro + j * .618034f); V3 e = l.p + x * (rr * std::cos(an)) + y * (rr * std::sin(an)) - q.p; float le = len(e); V3 d = e * (1 / le); float co = dot(d, q.n); if (co <= 0) continue; float k = co / (le * le + l.r * l.r * .5f) / PI; if (l.cone > -1) { float ca = -dot(d, l.dir); float f = (ca - l.cone) / (1 - l.cone) * 1.6f; if (f <= 0) continue; f = std::min(1.f, f); k *= f * f * (3 - 2 * f); }
					V3 v = vis(q.p, d, le - std::max(1e-3f, std::min(l.clear, le * .6f))); if (v.x + v.y + v.z <= 0) continue; V3 L = l.c * v * (k / m); put(d, L, 1, 1); } }
			// sun: only for what it bounces. The sharp patches themselves are drawn by the graphics chip.
			V3 su; if (lum(sunCol) > 0) { float c = dot(q.n, sunDir); if (c > 0) { V3 x, y; frame(sunDir, x, y); int m = 2; for (int j = 0; j < m; j++) { float rr = sunR * std::sqrt(r.f()), an = 2 * PI * r.f(); V3 d = norm(sunDir + x * (rr * std::cos(an)) + y * (rr * std::sin(an))); su += sunCol * vis(q.p, d, 1e4f, true) * (c / PI / m); } } }
			for (int k = 0; k < 2; k++) { if (first) { acc[k][q.v] = s[k]; } else { acc[k][q.v].e += s[k].e; acc[k][q.v].d += s[k].d; } } if (first) direct[0][q.v] = su; else direct[0][q.v] += su; } });
}
void Glow::smooth(std::vector<Smp> &s, int turns, float sig) {
	std::vector<Smp> o(s.size()); for (int t = 0; t < turns && !halt; t++) { for (size_t k = 0; k < inst.size(); k++) { const Inst &i = inst[k]; if (!i.on || !i.bake || !i.shown || !act[k]) continue; const Mesh &m = *meshes[i.mesh]; each((int)m.p.size(), 2048, [&](int a, int b) { for (int v = a; v < b; v++) { Smp c = s[i.at + v]; float lc = lum(c.e), wt = 1;
				if (!t) { float lo = 1e30f, hi = 0; int near = 0; for (uint32_t e = m.nb0[v]; e < m.nb0[v + 1]; e++) { uint32_t u = m.nb[e]; if (dot(m.n[v], m.n[u]) < .85f) continue; float l = lum(s[i.at + u].e); lo = std::min(lo, l); hi = std::max(hi, l); near++; } if (near > 2 && lc > 1e-6f) { float to = std::max(lo, std::min(hi, lc)); if (to != lc) { c.e = c.e * (to / lc); c.d = c.d * (to / lc); lc = to; } } } // one point far brighter or darker than all round it is chance
				Smp q = c; for (uint32_t e = m.nb0[v]; e < m.nb0[v + 1]; e++) { uint32_t u = m.nb[e]; float nn = dot(m.n[v], m.n[u]); if (nn < .85f) continue; const Smp &x = s[i.at + u]; float dl = (lum(x.e) - lc) / (lc + 1e-4f) / sig, w = std::exp(-dl * dl) * .7f; q.e += x.e * w; q.d += x.d * w; wt += w; } o[i.at + v] = Smp{q.e * (1 / wt), q.d * (1 / wt)}; } }); } s.swap(o); }
}
void Glow::job(int passes, int rays, bool warm) {
	nice_down(); gather(warm && foc && !other && !before.empty() && (int)keep[0].size() == total && (int)keep[1].size() == total); int since = 0; std::vector<Smp> old[2]; std::vector<V3> sun0; if (!mix.empty()) { old[0] = keep[0]; old[1] = keep[1]; sun0.resize(total); for (int v = 0; v < total; v++) sun0[v] = cache[0][v] - keep[0][v].e; } size_t raw_ = 0; for (auto &z : pts) raw_ += !inst[z.inst].lit; const int build = warm && raw_ * 5 < pts.size() ? 1 : 3; if (warm && build == 3) passes += 2; std::vector<V3> step_[2][2]; /* passes that only spread the light round the room: more of them where most of it is still dark */
	for (int p = 0; p < passes && !halt; p++) { auto t0 = std::chrono::steady_clock::now(); bool fst = p <= build; int rr = p < build ? std::max(16, rays / 2) : rays; if (fst) since = 0; pass(p, rr, fst); if (halt) break; since++;
		std::vector<Smp> f[2]; for (int k = 0; k < 2; k++) { keep[k].resize(total); f[k] = keep[k]; float q = 1.f / since; for (auto &z : pts) f[k][z.v] = Smp{acc[k][z.v].e * q, acc[k][z.v].d * q}; spread(f[k]); uncover(f[k]); float sig = since == 1 ? .35f : since < 4 ? .2f : .12f; smooth(f[k], since < 4 ? 4 : 3, sig); if (halt) break; if (!mix.empty()) blend(f[k], old[k]); keep[k] = f[k]; auto live = [&](auto fn) { for (size_t ik = 0; ik < inst.size(); ik++) { const Inst &i = inst[ik]; if (i.on && i.bake && i.shown && i.mesh >= 0 && act[ik]) for (int v = i.at, e = i.at + (int)meshes[i.mesh]->p.size(); v < e; v++) fn(v); } };
			if (k) live([&](int v) { cache[1][v] = f[1][v].e; }); else { std::vector<V3> su(total); for (auto &z : pts) su[z.v] = direct[0][z.v] * q; spread(su); live([&](int v) { V3 s = su[v]; if (!mix.empty()) s = sun0[v] * (1 - mix[v].e.x) + s * mix[v].e.x; cache[0][v] = f[0][v].e + s; }); } }
		if (halt) break; if (build == 3 && p < build) for (int k = 0; k < 2; k++) { // three rounds of bouncing show how the rest of them will go: each adds a part of what the one before added
			if (p < 2) { step_[k][p] = cache[k]; continue; } double a = 0, b = 0; for (auto &z : pts) { float x = lum(step_[k][0][z.v]), y = lum(step_[k][1][z.v]), w = lum(cache[k][z.v]); a += y - x; b += w - y; } float r = a > 1e-9 ? (float)std::max(0., std::min(.7, b / a * .92)) : 0.f, g_ = r / (1 - r); for (auto &z : pts) if (inst[z.inst].bake) { V3 &c = cache[k][z.v], y = step_[k][1][z.v]; for (int q = 0; q < 3; q++) (&c.x)[q] = std::max(c[q] * .6f, std::min(c[q] + (c[q] - y[q]) * g_, c[q] * 2.f)); } spread(cache[k]); step_[k][0].clear(); step_[k][1].clear(); }
		msPass = std::chrono::duration<float, std::milli>(std::chrono::steady_clock::now() - t0).count();
		if (p >= build || (p == build - 1)) { for (int k = 0; k < 2; k++) for (int v = 0; v < total; v++) f[k][v].e = f[k][v].e * tight[v].e.x; 
			V3 mean[2]; float many = 0; for (auto &z : pts) { mean[0] += f[0][z.v].e; mean[1] += f[1][z.v].e; many++; } // places not worked out yet: as if half as bright as here
			V3 air; for (int q = 0; q < 64; q++) { float z = std::sqrt((q + .5f) / 64), a = q * 2.399963f, c = std::sqrt(1 - z * z); air += sky(V3(c * std::cos(a), z, c * std::sin(a))) * (1.f / 64); } for (size_t ik = 0; ik < inst.size(); ik++) { Inst &i = inst[ik]; if (!i.on || !i.bake || i.mesh < 0) continue; if (act[ik]) { i.lit = true; continue; } if (i.lit || many < 1) continue; int c = (int)meshes[i.mesh]->p.size(); for (int k = 0; k < 2; k++) for (int v = i.at; v < i.at + c; v++) { f[k][v] = Smp{i.open ? air * (k ? 0.f : .7f) : mean[k] * (.5f / many), V3(0, 0, 0)}; cache[k][v] = f[k][v].e; } }
			std::lock_guard<std::mutex> l(mu); pub[0].swap(f[0]); pub[1].swap(f[1]); fresh = true; } passNo = p + 1; }
	if (!halt) { remember(); if (!foc) other = false; } mix.clear();
	busy = false;
}
// Work only on what is in this part of the house; the rest keeps the light it has. lo above hi: everything
void Glow::set_focus(Vector3 lo, Vector3 hi) { stop(); foc = lo.x < hi.x; fbox.a = g(lo); fbox.b = g(hi); more_focus.clear(); with_new = false; }
void Glow::add_focus(Vector3 lo, Vector3 hi) { stop(); Box b; b.a = g(lo); b.b = g(hi); more_focus.push_back(b); }

// ---- Light that is worked out is kept: while a wall is moved, and with the saved house. A piece is known again by its shape and where it stands.
uint64_t Glow::key(const Inst &i) const {
	const Mesh &m = *meshes[i.mesh]; uint64_t h = 1469598103934665603ull; auto mix = [&](int64_t v) { h = (h ^ (uint64_t)v) * 1099511628211ull; h ^= h >> 29; }; int n = (int)m.p.size(); mix(n); mix((int64_t)m.idx.size());
	int step = std::max(1, n / 97); for (int v = 0; v < n; v += step) { V3 p = i.m.pt(m.p[v]); for (int k = 0; k < 3; k++) mix((int64_t)std::floor(p[k] * 200.f + .5f)); } return h;
}
void Glow::stash() {
	stop(); store.clear(); for (auto &i : inst) { if (!i.on || !i.bake || !i.lit || i.mesh < 0 || i.at < 0) continue; int n = (int)meshes[i.mesh]->p.size(); if ((int)keep[0].size() < i.at + n || (int)keep[1].size() < i.at + n) continue; Kept k;
		for (int q = 0; q < 2; q++) { k.e[q].resize(n); k.d[q].resize(n * 3); for (int v = 0; v < n; v++) { const Smp &s = keep[q][i.at + v]; float l = lum(s.e); k.e[q][v] = s.e; for (int c = 0; c < 3; c++) k.d[q][v * 3 + c] = l > 1e-9f ? (int8_t)std::lround(std::max(-1.f, std::min(1.f, s.d[c] / l)) * 127) : 0; } }
		k.sun.resize(n); k.tight.resize(n); for (int v = 0; v < n; v++) { k.sun[v] = cache[0][i.at + v] - keep[0][i.at + v].e; k.tight[v] = (int)tight.size() > i.at + v ? tight[i.at + v].e.x : 1.f; } store.emplace(key(i), std::move(k)); }
}
int Glow::unstash(bool empty) { // returns how many pieces are still without light
	stop(); { std::lock_guard<std::mutex> l(mu); fresh = false; } Smp one{}; one.e = V3(1); tight.resize(total, one); for (int q = 0; q < 2; q++) keep[q].resize(total); int left = 0;
	for (auto &i : inst) { if (!i.on || !i.bake || i.mesh < 0 || i.at < 0 || i.lit) continue; int n = (int)meshes[i.mesh]->p.size(); auto f = store.find(key(i)); if (f == store.end() || (int)f->second.sun.size() != n) { if (n) left++; continue; } const Kept &k = f->second;
		for (int v = 0; v < n; v++) { int a = i.at + v; tight[a].e = V3(k.tight[v]); for (int q = 0; q < 2; q++) { Smp s; s.e = k.e[q][v]; float l = lum(s.e) / 127.f; s.d = V3(k.d[q][v * 3] * l, k.d[q][v * 3 + 1] * l, k.d[q][v * 3 + 2] * l); keep[q][a] = s; cache[q][a] = q ? s.e : s.e + k.sun[v]; s.e = s.e * k.tight[v]; out[q][a] = s; } }
		i.lit = true; store.erase(f); }
	if (left) { // until they are worked out: much as the rest of the house, never black
		V3 m[2]; double n = 0; for (auto &i : inst) if (i.on && i.bake && i.lit && !i.open && i.mesh >= 0) for (int v = i.at, e = v + (int)meshes[i.mesh]->p.size(); v < e; v += 7) { m[0] += out[0][v].e; m[1] += out[1][v].e; n++; }
		if (n > 0) for (auto &i : inst) if (i.on && i.bake && !i.lit && i.mesh >= 0) for (int v = i.at, e = v + (int)meshes[i.mesh]->p.size(); v < e; v++) for (int q = 0; q < 2; q++) { V3 c = m[q] * (float)(.7 / n); out[q][v] = Smp{c, V3(0)}; cache[q][v] = c; } }
	if (empty) store.clear(); return left;
}
PackedInt32Array Glow::unlit() const { PackedInt32Array o; for (size_t k = 0; k < inst.size(); k++) { const Inst &i = inst[k]; if (i.on && i.bake && !i.lit && i.shown && i.mesh >= 0 && meshes[i.mesh]->p.size()) o.push_back((int)k); } return o; }
static inline uint16_t half(float f); static inline float whole(uint16_t h) { int e = h >> 10 & 31, m = h & 1023; return e ? std::ldexp(1.f + m / 1024.f, e - 15) : m / 16777216.f; }
PackedByteArray Glow::save_light() { // for each piece: its key, how many corners, then 24 bytes a corner
	stash(); size_t z = 8; for (auto &e : store) z += 12 + e.second.sun.size() * 26; PackedByteArray b; b.resize((int64_t)z); uint8_t *w = b.ptrw(); auto put = [&](const void *p, size_t n) { memcpy(w, p, n); w += n; }; uint32_t head[2] = {0x31474c48u, (uint32_t)store.size()}; put(head, 8);
	for (auto &e : store) { const Kept &k = e.second; uint32_t n = (uint32_t)k.sun.size(); put(&e.first, 8); put(&n, 4); // one kind of number after another packs better
		for (int q = 0; q < 2; q++) for (int c = 0; c < 3; c++) for (uint32_t v = 0; v < n; v++) { uint16_t h = half(k.e[q][v][c]); put(&h, 2); } for (int c = 0; c < 3; c++) for (uint32_t v = 0; v < n; v++) { uint16_t h = half(k.sun[v][c]); put(&h, 2); }
		for (int q = 0; q < 2; q++) put(k.d[q].data(), n * 3); for (uint32_t v = 0; v < n; v++) { uint16_t h = half(k.tight[v]); put(&h, 2); } }
	store.clear(); return b;
}
int Glow::load_light(PackedByteArray b) { // -1: not to be used
	stop(); store.clear(); const uint8_t *r = b.ptr(), *end = r + b.size(); uint32_t head[2]; if (b.size() < 8) return -1; memcpy(head, r, 8); r += 8; if (head[0] != 0x31474c48u) return -1;
	for (uint32_t j = 0; j < head[1]; j++) { uint64_t id; uint32_t n; if (end - r < 12) { store.clear(); return -1; } memcpy(&id, r, 8); memcpy(&n, r + 8, 4); r += 12; if (n > 4000000u || (size_t)(end - r) < (size_t)n * 26) { store.clear(); return -1; } Kept k; auto num = [&]() { uint16_t h; memcpy(&h, r, 2); r += 2; return whole(h & 0x7fff); };
		for (int q = 0; q < 2; q++) { k.e[q].resize(n); for (int c = 0; c < 3; c++) for (uint32_t v = 0; v < n; v++) (&k.e[q][v].x)[c] = num(); } k.sun.resize(n); for (int c = 0; c < 3; c++) for (uint32_t v = 0; v < n; v++) (&k.sun[v].x)[c] = num();
		for (int q = 0; q < 2; q++) { k.d[q].resize(n * 3); if (n) memcpy(k.d[q].data(), r, n * 3); r += n * 3; } k.tight.resize(n); for (uint32_t v = 0; v < n; v++) k.tight[v] = num(); store.emplace(id, std::move(k)); }
	int left = unstash(true); if (!left) { top_build(); remember(); other = false; } return left;
}
void Glow::bake(int passes, int rays, bool warm) { stop(); { std::lock_guard<std::mutex> l(mu); fresh = false; } if (!warm) for (auto &i : inst) i.lit = false; top_build(); passNo = 0; busy = true; boss = std::thread([=, this]() { job(passes, rays, warm); }); }
bool Glow::take() { if (!fresh) return false; std::lock_guard<std::mutex> l(mu); fresh = false; for (int k = 0; k < 2; k++) if (pub[k].size() == (size_t)total) out[k] = pub[k]; return true; }

static inline uint16_t half(float f) { uint32_t x; memcpy(&x, &f, 4); int e = (int)(x >> 23 & 255) - 112; uint32_t m = x >> 13 & 1023; if (e <= 0) return (uint16_t)std::lround(std::max(0.f, f) * 16777216.f); /* very dim, still a colour */ if (e > 30) return 0x7bff; return (uint16_t)(e << 10 | m); }
PackedByteArray Glow::light_bytes(float day, float lamp) { PackedByteArray b; int n = std::max(1, rows()) * width; b.resize(n * 8); uint16_t *w = (uint16_t *)b.ptrw(); memset(w, 0, n * 8); for (int i = 0; i < total; i++) { V3 e = out[0][i].e * day + out[1][i].e * lamp; w[i * 4] = half(e.x); w[i * 4 + 1] = half(e.y); w[i * 4 + 2] = half(e.z); w[i * 4 + 3] = half(out[1].size() ? lum(out[1][i].e) * lamp : 0); }
	for (auto &i : inst) { if (!i.on || i.at < 0 || i.mesh < 0 || i.lift == 1.f) continue; int c = std::min(total, i.at + (int)meshes[i.mesh]->p.size()); for (int v = i.at; v < c; v++) { V3 e = out[0][v].e * day + out[1][v].e * lamp; float up = more(i.lift, lum(e), plenty); e = e * up; w[v * 4] = half(e.x); w[v * 4 + 1] = half(e.y); w[v * 4 + 2] = half(e.z); w[v * 4 + 3] = half(lum(out[1][v].e) * lamp * up); } }
	return b; }
PackedByteArray Glow::dir_bytes(float day, float lamp) { PackedByteArray b; int n = std::max(1, rows()) * width; b.resize(n * 4); uint8_t *w = b.ptrw(); memset(w, 128, n * 4); for (int i = 0; i < total; i++) { float l = lum(out[0][i].e) * day + lum(out[1][i].e) * lamp; V3 d = l > 1e-7f ? (out[0][i].d * day + out[1][i].d * lamp) * (1 / l) : V3(0); for (int k = 0; k < 3; k++) w[i * 4 + k] = (uint8_t)std::lround(std::max(0.f, std::min(1.f, d[k] * .5f + .5f)) * 255); } return b; }

Dictionary Glow::ray(Vector3 o, Vector3 d, float far, int skip) { // main thread only; the tree is rebuilt if things have moved
	Dictionary r; if (dirty) { stop(); top_build(); } V3 a = g(o), dd = norm(g(d)); Hit h; h.t = far; bool any = false; top.walk(a, dd, h.t, [&](int s, int n) { for (int k = s; k < s + n; k++) { int id = topOf[top.prim[k]]; if (id == skip) continue; const Inst &i = inst[id]; if (meshes[i.mesh]->ray(i.inv.pt(a), i.inv.dir(dd), h)) { h.inst = id; any = true; } } return false; });
	if (!any) return r; const Inst &i = inst[h.inst]; const Mesh &m = *meshes[i.mesh]; const uint32_t *t = &m.idx[h.tri * 3]; V3 n = norm(cross(i.m.pt(m.p[t[1]]) - i.m.pt(m.p[t[0]]), i.m.pt(m.p[t[2]]) - i.m.pt(m.p[t[0]]))); if (dot(n, dd) > 0) n = -n; V3 p = a + dd * h.t; r["inst"] = h.inst; r["t"] = h.t; r["pos"] = Vector3(p.x, p.y, p.z); r["normal"] = Vector3(n.x, n.y, n.z); r["tri"] = h.tri; return r;
}
PackedFloat32Array Glow::probe(Vector3 p, float day, float lamp, int rays) { // light around a point as four numbers per colour, for people and doors
	PackedFloat32Array a; a.resize(12); a.fill(0); if (dirty) { if (busy) return a; top_build(); } if (cache[0].empty()) return a; V3 o = g(p); Rng r{hash3(o)}; V3 s[4]; for (int i = 0; i < rays; i++) { float z = 1 - 2 * (i + .5f) / rays, q = std::sqrt(1 - z * z), f = i * 2.399963f; V3 d(q * std::cos(f), z, q * std::sin(f)); V3 L = look(o, d, 0, r) * day; if (lamp > 0) L += look(o, d, 1, r) * lamp; s[0] += L; s[1] += L * d.x; s[2] += L * d.y; s[3] += L * d.z; }
	if (lamp > 0) for (auto &l : lamps) { V3 e = l.p - o; float le = len(e); V3 d = e * (1 / le); if (l.cone > -1 && -dot(d, l.dir) < l.cone) continue; V3 v = vis(o, d, le - .002f) * l.c * (lamp / (le * le + .02f) / (4 * PI) * rays); s[0] += v; s[1] += v * d.x; s[2] += v * d.y; s[3] += v * d.z; }
	for (int k = 0; k < 4; k++) for (int c = 0; c < 3; c++) a[k * 3 + c] = s[k][c] / rays; return a;
}
float Glow::view_light(Transform3D cam, float fov, float aspect, float day, float lamp, int rays) { // the middling brightness of what the camera sees indoors, to set the exposure
	if (dirty) { if (busy) return -1; top_build(); } if (cache[0].empty()) return -1; Xf c = g(cam); float h = std::tan(fov * .5f); Rng r{7}; std::vector<float> all, near; for (int i = 0; i < rays; i++) { float u = i * .7548776662f, v = i * .5698402910f; u = (u - std::floor(u)) * 2 - 1; v = (v - std::floor(v)) * 2 - 1; V3 d = norm(c.x * (u * h * aspect * .9f) + c.y * (v * h * .9f) - c.z); Hit q; if (!closest(c.o, d, q)) continue; V3 L = look(c.o, d, 0, r) * day + look(c.o, d, 1, r) * lamp; (q.t < .7f ? near : all).push_back(std::log(std::max(1e-5f, lum(L) * more(inst[q.inst].lift, lum(L) * 2, plenty)))); }
	if ((int)all.size() <= rays / 12) all.insert(all.end(), near.begin(), near.end()); // close to a wall or a car there is nothing else to go by
	int n = (int)all.size(); if (n <= rays / 12) return -1; std::sort(all.begin(), all.end()); double s = 0; int k = 0; for (int i = n * 3 / 10; i < n * 95 / 100; i++, k++) s += all[i]; return k ? (float)std::exp(s / k) : -1; // black things and lamps do not set it
}
// The middling brightness all round one place. lifted: with what dim rooms were given on top
float Glow::meter(Vector3 p, float day, float lamp, int rays, bool lifted) {
	if (dirty) { if (busy) return -1; top_build(); } if (cache[0].empty()) return -1; V3 o = g(p); Rng r{7}; std::vector<float> all;
	for (int i = 0; i < rays; i++) { float z = 1 - 2 * (i + .5f) / rays, q = std::sqrt(1 - z * z), f = i * 2.399963f; V3 d(q * std::cos(f), z, q * std::sin(f)); Hit h; if (!closest(o, d, h) || inst[h.inst].open) continue; V3 L = look(o, d, 0, r) * day + look(o, d, 1, r) * lamp; all.push_back(std::log(std::max(1e-6f, lum(L) * (lifted ? more(inst[h.inst].lift, lum(L) * 2, plenty) : 1.f)))); }
	int n = (int)all.size(); if (n < rays / 6) return -1; std::sort(all.begin(), all.end()); double s = 0; int k = 0; for (int i = n * 3 / 10; i < n * 95 / 100; i++, k++) s += all[i]; return k ? (float)std::exp(s / k) : -1;
}
Color Glow::view_tint(Transform3D cam, float fov, float aspect, float day, float lamp, int rays) { // the colour of the light itself in view, brightness one, for the white balance
	if (dirty) { if (busy) return Color(1, 1, 1); top_build(); } if (cache[0].empty()) return Color(1, 1, 1); Xf c = g(cam); float h = std::tan(fov * .5f); V3 s; for (int i = 0; i < rays; i++) { float u = i * .7548776662f, v = i * .5698402910f; u = (u - std::floor(u)) * 2 - 1; v = (v - std::floor(v)) * 2 - 1; V3 d = norm(c.x * (u * h * aspect) + c.y * (v * h) - c.z); Hit q; if (!closest(c.o, d, q) || inst[q.inst].at < 0) continue; V3 n, a; int b[3]; float w[3]; surface(q, d, n, a, b, w); V3 e; for (int k = 0; k < 3; k++) e += (cache[0][b[k]] * day + cache[1][b[k]] * lamp) * w[k]; float l = lum(e); if (l > 1e-6f) s += e * (1 / l); }
	float l = lum(s); return l > 0 ? Color(s.x / l, s.y / l, s.z / l) : Color(1, 1, 1);
}
void Glow::_bind_methods() {
#define B(n, ...) ClassDB::bind_method(D_METHOD(#n, ##__VA_ARGS__), &Glow::n)
	B(read_model, "b", "surf", "start"); B(read_land, "b", "surf", "start", "side"); B(stop); B(clear); B(add_mesh, "p", "n", "uv", "idx", "col"); B(set_focus, "lo", "hi"); B(set_open, "id"); B(set_mesh, "id", "p", "n", "uv", "idx", "col"); B(free_mesh, "id"); B(add_inst, "mesh", "xf", "bake"); B(free_inst, "id"); B(move_inst, "id", "xf"); B(look_inst, "id", "tint", "glass", "shown", "mat"); B(inst_at, "id");
	B(sleep, "yes"); B(set_env, "rgb", "w", "h", "k"); B(set_sun, "dir", "c", "k", "r"); B(set_lamps, "a"); B(set_portals, "a"); B(add_tex, "im"); B(set_mat, "id", "d"); B(bake, "passes", "rays", "warm"); B(is_busy); B(take); B(pass_count); B(pass_ms); B(light_bytes, "day", "lamp"); B(dir_bytes, "day", "lamp"); B(rows); B(count);
	B(stash); B(unstash, "empty"); B(unlit); B(save_light); B(load_light, "b"); B(add_focus, "lo", "hi"); B(focus_new);
	B(ray, "o", "d", "far", "skip"); B(probe, "p", "day", "lamp", "rays"); B(set_lift, "id", "k"); B(set_plenty, "e"); B(meter, "p", "day", "lamp", "rays", "lifted"); B(view_light, "cam", "fov", "aspect", "day", "lamp", "rays"); B(photo, "cam", "fov", "w", "h", "spp", "day", "lamp"); B(view_tint, "cam", "fov", "aspect", "day", "lamp", "rays"); B(photo_busy); B(photo_done); B(photo_image, "exposure", "outside"); B(set_threads, "n"); ClassDB::bind_static_method("Glow", D_METHOD("grab", "im"), &Glow::grab); ClassDB::bind_static_method("Glow", D_METHOD("pack", "im", "colour", "threads"), &Glow::pack);
}

// The land outside lies all round the house. In one piece all of it would be drawn, also what is behind the camera, so it is cut into squares: [[positions, normals, uvs, triangles] for each square with something in it]
Array Glow::read_land(PackedByteArray b, Dictionary s, int at0, int side) {
	const uint8_t *d = b.ptr() + at0; int n = s["n"], nt = s["tris"]; Array pl = s["pl"], ph = s["ph"], ul = s["ul"], uh = s["uh"]; const uint16_t *q = (const uint16_t *)(d + (int)s["q"]), *v = (const uint16_t *)(d + (int)s["v"]); const int8_t *t = (const int8_t *)(d + (int)s["nt"]); const int32_t *ix = (const int32_t *)(d + (int)s["idx"]);
	float lo[3], sc[3], uo[2], us[2]; for (int i = 0; i < 3; i++) { lo[i] = pl[i]; sc[i] = ((float)ph[i] - lo[i]) / 65535.f; } for (int i = 0; i < 2; i++) { uo[i] = ul[i]; us[i] = ((float)uh[i] - uo[i]) / 65535.f; }
	std::vector<std::vector<int>> cell(side * side); for (int k = 0; k < nt; k++) { int x = 0, z = 0; for (int c = 0; c < 3; c++) { x += q[ix[k * 3 + c] * 4]; z += q[ix[k * 3 + c] * 4 + 2]; } x = std::min(side - 1, x / 3 * side / 65536); z = std::min(side - 1, z / 3 * side / 65536); cell[z * side + x].push_back(k); }
	Array out; std::vector<int> at(n, -1); for (auto &l : cell) { if (l.empty()) continue; std::vector<int> use; PackedInt32Array I; I.resize((int64_t)l.size() * 3); int32_t *wi = I.ptrw(); for (size_t j = 0; j < l.size(); j++) for (int c = 0; c < 3; c++) { int o = ix[l[j] * 3 + (c ? 3 - c : 0)]; /* the front clockwise, as the engine wants it */ if (at[o] < 0) { at[o] = (int)use.size(); use.push_back(o); } wi[j * 3 + c] = at[o]; }
		PackedVector3Array P, N; PackedVector2Array U; P.resize(use.size()); N.resize(use.size()); U.resize(use.size()); Vector3 *wp = P.ptrw(), *wn = N.ptrw(); Vector2 *wu = U.ptrw(); for (size_t j = 0; j < use.size(); j++) { int i = use[j]; wp[j] = Vector3(lo[0] + q[i * 4] * sc[0], lo[1] + q[i * 4 + 1] * sc[1], lo[2] + q[i * 4 + 2] * sc[2]); wn[j] = Vector3(t[i * 7], t[i * 7 + 1], t[i * 7 + 2]).normalized(); wu[j] = Vector2(uo[0] + q[i * 4 + 3] * us[0], uo[1] + v[i] * us[1]); at[i] = -1; }
		Array o; o.push_back(P); o.push_back(N); o.push_back(U); o.push_back(I); out.push_back(o); }
	return out;
}
// Unpacks a furniture file made by tools/furniture.py: [positions, normals, tangents, uvs, colours for bounced light, extras, triangles] for each surface.
Array Glow::read_model(PackedByteArray b, Array surf, int at0) {
	Array out; const uint8_t *d = b.ptr() + at0; for (int k = 0; k < surf.size(); k++) { Dictionary s = surf[k]; int n = s["n"], nt = s["tris"]; Array pl = s["pl"], ph = s["ph"], ul = s["ul"], uh = s["uh"]; const uint16_t *q = (const uint16_t *)(d + (int)s["q"]), *v = (const uint16_t *)(d + (int)s["v"]); const int8_t *t = (const int8_t *)(d + (int)s["nt"]); const uint8_t *a = d + (int)s["att"];
		PackedVector3Array P, N; PackedFloat32Array T; PackedVector2Array U; PackedByteArray C; PackedColorArray X; PackedInt32Array I; P.resize(n); N.resize(n); T.resize(n * 4); U.resize(n); C.resize(n * 4); X.resize(n); I.resize(nt * 3); Vector3 *wp = P.ptrw(), *wn = N.ptrw(); Vector2 *wu = U.ptrw(); float *wt = T.ptrw(); Color *wx = X.ptrw(); float lo[3], sc[3], uo[2], us[2]; for (int i = 0; i < 3; i++) { lo[i] = pl[i]; sc[i] = ((float)ph[i] - lo[i]) / 65535.f; } for (int i = 0; i < 2; i++) { uo[i] = ul[i]; us[i] = ((float)uh[i] - uo[i]) / 65535.f; }
		for (int i = 0; i < n; i++) { wp[i] = Vector3(lo[0] + q[i * 4] * sc[0], lo[1] + q[i * 4 + 1] * sc[1], lo[2] + q[i * 4 + 2] * sc[2]); wu[i] = Vector2(uo[0] + q[i * 4 + 3] * us[0], uo[1] + v[i] * us[1]); wn[i] = Vector3(t[i * 7], t[i * 7 + 1], t[i * 7 + 2]).normalized(); Vector3 g(t[i * 7 + 3], t[i * 7 + 4], t[i * 7 + 5]); g = g.normalized(); wt[i * 4] = g.x; wt[i * 4 + 1] = g.y; wt[i * 4 + 2] = g.z; wt[i * 4 + 3] = t[i * 7 + 6] < 0 ? -1 : 1; wx[i] = Color(a[i * 4] / 255.f, a[i * 4 + 1] / 255.f, a[i * 4 + 2] / 255.f, a[i * 4 + 3] / 255.f); }
		memcpy(C.ptrw(), d + (int)s["col"], n * 4); memcpy(I.ptrw(), d + (int)s["idx"], nt * 12); Array o; o.push_back(P); o.push_back(N); o.push_back(T); o.push_back(U); o.push_back(C); o.push_back(X); o.push_back(I); Array L = s["lods"]; for (int i = 0; i < L.size(); i++) { Dictionary l = L[i]; int c = l["tris"]; PackedInt32Array J; J.resize(c * 3); memcpy(J.ptrw(), d + (int)l["idx"], c * 12); o.push_back(J); } out.push_back(o); }
	return out;
}
