// Triangles, boxes and rays. Four boxes or four triangles are tested at a time.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
#include <memory>

typedef float f4 __attribute__((vector_size(16)));
typedef int32_t i4 __attribute__((vector_size(16)));
static inline f4 f4s(float a) { return f4{a, a, a, a}; }
static inline f4 vmin(f4 a, f4 b) { return a < b ? a : b; }
static inline f4 vmax(f4 a, f4 b) { return a > b ? a : b; }

struct V3 {
	float x = 0, y = 0, z = 0;
	V3() {} V3(float a) : x(a), y(a), z(a) {} V3(float a, float b, float c) : x(a), y(b), z(c) {}
	V3 operator+(V3 o) const { return {x + o.x, y + o.y, z + o.z}; } V3 operator-(V3 o) const { return {x - o.x, y - o.y, z - o.z}; }
	V3 operator*(V3 o) const { return {x * o.x, y * o.y, z * o.z}; } V3 operator*(float s) const { return {x * s, y * s, z * s}; }
	V3 operator-() const { return {-x, -y, -z}; } V3 &operator+=(V3 o) { x += o.x; y += o.y; z += o.z; return *this; }
	V3 &operator*=(V3 o) { x *= o.x; y *= o.y; z *= o.z; return *this; }
	float operator[](int i) const { return (&x)[i]; }
};
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V3 a) { return std::sqrt(dot(a, a)); }
static inline V3 norm(V3 a) { float l = len(a); return l > 1e-20f ? a * (1 / l) : V3(0, 1, 0); }
static inline float lum(V3 c) { return c.x * .2126f + c.y * .7152f + c.z * .0722f; }
static inline V3 lo3(V3 a, V3 b) { return {std::min(a.x, b.x), std::min(a.y, b.y), std::min(a.z, b.z)}; }
static inline V3 hi3(V3 a, V3 b) { return {std::max(a.x, b.x), std::max(a.y, b.y), std::max(a.z, b.z)}; }
struct Box { V3 a{1e30f}, b{-1e30f}; void add(V3 p) { a = lo3(a, p); b = hi3(b, p); } void add(const Box &o) { a = lo3(a, o.a); b = hi3(b, o.b); }
	float area() const { V3 d = b - a; return d.x < 0 ? 0 : 2 * (d.x * d.y + d.y * d.z + d.z * d.x); } };
struct Xf { V3 x{1, 0, 0}, y{0, 1, 0}, z{0, 0, 1}, o; // columns
	V3 dir(V3 v) const { return x * v.x + y * v.y + z * v.z; } V3 pt(V3 v) const { return dir(v) + o; }
	Xf inverse() const { V3 c0 = cross(y, z), c1 = cross(z, x), c2 = cross(x, y); float d = 1 / dot(x, c0); Xf r; r.x = V3(c0.x, c1.x, c2.x) * d; r.y = V3(c0.y, c1.y, c2.y) * d; r.z = V3(c0.z, c1.z, c2.z) * d; r.o = -r.dir(o); return r; }
	V3 nrm(V3 n) const { return norm(cross(y, z) * n.x + cross(z, x) * n.y + cross(x, y) * n.z); } };

struct Hit { float t = 1e30f, u = 0, v = 0; int tri = -1, inst = -1; };

// A tree of boxes, four children to a node. Child >= 0: node. Child < 0: leaf, ~child is first<<3|count-1. EMPTY: nothing.
struct Bvh {
	static constexpr int EMPTY = INT32_MIN;
	struct alignas(16) Node { f4 ax, ay, az, bx, by, bz; int32_t c[4]; };
	std::vector<Node> nodes; std::vector<uint32_t> prim; int root = EMPTY; Box all;

	void build(const std::vector<Box> &bx, int leaf) {
		nodes.clear(); prim.resize(bx.size()); all = Box(); if (bx.empty()) { root = EMPTY; return; }
		std::vector<V3> c(bx.size()); for (size_t i = 0; i < bx.size(); i++) { prim[i] = (uint32_t)i; c[i] = (bx[i].a + bx[i].b) * .5f; all.add(bx[i]); }
		nodes.reserve(bx.size() / 2 + 8); root = make(bx, c, 0, (int)bx.size(), leaf, 0);
	}
	struct R { int a, b; };
	bool split(const std::vector<Box> &bx, const std::vector<V3> &c, int a, int b, int &mid) {
		Box cb; for (int i = a; i < b; i++) cb.add(c[prim[i]]);
		V3 d = cb.b - cb.a; int best = -1, bs = 0; float bc = 1e30f; const int N = 12;
		for (int ax = 0; ax < 3; ax++) { if (d[ax] < 1e-6f) continue; Box q[N]; int n[N] = {}; float k = N * .9999f / d[ax];
			for (int i = a; i < b; i++) { int j = (int)((c[prim[i]][ax] - cb.a[ax]) * k); q[j].add(bx[prim[i]]); n[j]++; }
			float r[N]; Box w; int m = 0; for (int j = N - 1; j > 0; j--) { w.add(q[j]); m += n[j]; r[j] = w.area() * m; }
			Box l; m = 0; for (int j = 0; j < N - 1; j++) { l.add(q[j]); m += n[j]; float s = l.area() * m + r[j + 1]; if (m && m < b - a && s < bc) { bc = s; best = ax; bs = j; } } }
		if (best < 0) { mid = (a + b) / 2; return b - a > 1; }
		float k = N * .9999f / d[best]; mid = (int)(std::partition(prim.begin() + a, prim.begin() + b, [&](uint32_t p) { return (int)((c[p][best] - cb.a[best]) * k) <= bs; }) - prim.begin());
		if (mid == a || mid == b) mid = (a + b) / 2; return true;
	}
	int make(const std::vector<Box> &bx, const std::vector<V3> &c, int a, int b, int leaf, int depth) {
		if (b - a <= leaf) return ~(a << 3 | (b - a - 1));
		R ch[4]; int n = 1; ch[0] = {a, b};
		while (n < 4) { int w = -1, sz = leaf; for (int i = 0; i < n; i++) if (ch[i].b - ch[i].a > sz) { sz = ch[i].b - ch[i].a; w = i; } if (w < 0) break; int m; if (!split(bx, c, ch[w].a, ch[w].b, m)) break; ch[n++] = {m, ch[w].b}; ch[w].b = m; }
		int id = (int)nodes.size(); nodes.emplace_back(); int32_t kids[4]; Box kb[4];
		for (int i = 0; i < 4; i++) { if (i < n) { for (int j = ch[i].a; j < ch[i].b; j++) kb[i].add(bx[prim[j]]); kids[i] = make(bx, c, ch[i].a, ch[i].b, leaf, depth + 1); } else kids[i] = EMPTY; }
		Node &d = nodes[id]; for (int i = 0; i < 4; i++) { d.ax[i] = kb[i].a.x; d.ay[i] = kb[i].a.y; d.az[i] = kb[i].a.z; d.bx[i] = kb[i].b.x; d.by[i] = kb[i].b.y; d.bz[i] = kb[i].b.z; d.c[i] = kids[i]; }
		return id;
	}
	// f(first, count, tmax&) looks at a leaf and returns true to stop
	template <class F> bool walk(V3 o, V3 d, float &t, F f) const {
		if (root == EMPTY) return false; if (root < 0) { int l = ~root; return f(l >> 3, (l & 7) + 1); }
		auto sf = [](float v) { return std::fabs(v) < 1e-12f ? (v < 0 ? -1e12f : 1e12f) : 1 / v; };
		V3 i(sf(d.x), sf(d.y), sf(d.z)); f4 ox = f4s(o.x), oy = f4s(o.y), oz = f4s(o.z), ix = f4s(i.x), iy = f4s(i.y), iz = f4s(i.z); struct E { int32_t n; float t; } st[96]; int sp = 0; st[sp++] = {root, 0};
		while (sp) { E e = st[--sp]; if (e.t > t) continue;
			if (e.n < 0) { int l = ~e.n; if (f(l >> 3, (l & 7) + 1)) return true; continue; }
			const Node &n = nodes[e.n];
			f4 x0 = (n.ax - ox) * ix, x1 = (n.bx - ox) * ix, y0 = (n.ay - oy) * iy, y1 = (n.by - oy) * iy, z0 = (n.az - oz) * iz, z1 = (n.bz - oz) * iz;
			f4 a = vmax(vmax(vmin(x0, x1), vmin(y0, y1)), vmax(vmin(z0, z1), f4s(0))), b = vmin(vmin(vmax(x0, x1), vmax(y0, y1)), vmin(vmax(z0, z1), f4s(t)));
			i4 h = a <= b; int s0 = sp;
			for (int k = 0; k < 4; k++) if (h[k] && n.c[k] != EMPTY) { E w{n.c[k], a[k]}; int j = sp++; while (j > s0 && st[j - 1].t < w.t) { st[j] = st[j - 1]; j--; } st[j] = w; } }
		return false;
	}
};

struct Mesh {
	std::vector<V3> p, n; std::vector<float> uv; std::vector<uint32_t> idx; std::vector<uint8_t> col; // rgb: average colour near the corner; a: how much light goes through
	std::vector<uint32_t> nb0, nb; // neighbours of each corner, for smoothing
	struct alignas(16) Tri4 { f4 ax, ay, az, ux, uy, uz, vx, vy, vz; int32_t id[4]; };
	std::vector<Tri4> t4; Bvh bvh; bool see = false; // see: some light goes through it somewhere
	std::vector<uint32_t> rep, from; std::vector<float> part; // corners that are traced, and for every corner the four it borrows from (empty: all are traced)
	void finish() {
		size_t nt = idx.size() / 3; std::vector<Box> bx(nt); for (size_t i = 0; i < nt; i++) for (int k = 0; k < 3; k++) bx[i].add(p[idx[i * 3 + k]]);
		bvh.build(bx, 4); t4.clear(); pack();
		nb0.assign(p.size() + 1, 0); std::vector<std::pair<uint32_t, uint32_t>> e; e.reserve(idx.size() * 2);
		for (size_t i = 0; i < nt; i++) for (int k = 0; k < 3; k++) { uint32_t a = idx[i * 3 + k], b = idx[i * 3 + (k + 1) % 3]; e.push_back({a, b}); e.push_back({b, a}); }
		std::sort(e.begin(), e.end()); e.erase(std::unique(e.begin(), e.end()), e.end()); nb.resize(e.size()); for (size_t i = 0; i < e.size(); i++) { nb0[e[i].first + 1]++; nb[i] = e[i].second; } for (size_t i = 0; i < p.size(); i++) nb0[i + 1] += nb0[i];
		for (size_t i = 3; i < col.size(); i += 4) if (col[i]) { see = true; break; }
		thin();
	}
	// Furniture has far finer corners than light needs. One corner per small patch facing one way is traced; the others blend the nearest ones.
	void thin() { for (float c : {.034f, .044f, .056f, .07f}) { thin(c); if (rep.size() < 4500) break; } }
	void thin(float cell) {
		size_t N = p.size(); rep.clear(); from.clear(); part.clear(); if (N < 400) return; struct K { int64_t k; uint32_t v; }; std::vector<K> ks(N); auto key = [](int x, int y, int z) { return ((int64_t)(x + 40000) << 40) | ((int64_t)(y + 40000) << 20) | (int64_t)(z + 40000); };
		auto side = [&](V3 q) { V3 a(std::fabs(q.x), std::fabs(q.y), std::fabs(q.z)); return a.x > a.y && a.x > a.z ? (q.x > 0 ? 0 : 1) : a.y > a.z ? (q.y > 0 ? 2 : 3) : (q.z > 0 ? 4 : 5); }; auto ce = [&](float f) { return (int)std::floor(f / cell); };
		for (size_t i = 0; i < N; i++) ks[i] = {key(ce(p[i].x), ce(p[i].y), ce(p[i].z)), (uint32_t)i}; std::sort(ks.begin(), ks.end(), [](const K &a, const K &b) { return a.k < b.k || (a.k == b.k && a.v < b.v); });
		std::vector<K> rs; for (size_t i = 0; i < N;) { size_t j = i; while (j < N && ks[j].k == ks[i].k) j++; for (int s = 0; s < 6; s++) { V3 m; int c = 0; for (size_t q = i; q < j; q++) if (side(n[ks[q].v]) == s) { m += p[ks[q].v]; c++; } if (!c) continue; m = m * (1.f / c); float bd = 1e9; uint32_t b = 0; for (size_t q = i; q < j; q++) if (side(n[ks[q].v]) == s) { V3 d = p[ks[q].v] - m; float l = dot(d, d); if (l < bd) { bd = l; b = ks[q].v; } } rs.push_back({ks[i].k, b}); } i = j; }
		if (rs.size() > N * .7f) return; rep.resize(rs.size()); for (size_t i = 0; i < rs.size(); i++) rep[i] = rs[i].v; from.assign(N * 4, 0); part.assign(N * 4, 0);
		for (size_t i = 0; i < N; i++) { float best[4] = {0, 0, 0, 0}; uint32_t id[4] = {0, 0, 0, 0}; int cx = ce(p[i].x), cy = ce(p[i].y), cz = ce(p[i].z); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { int64_t k = key(cx + x, cy + y, cz + z); auto it = std::lower_bound(rs.begin(), rs.end(), k, [](const K &a, int64_t b) { return a.k < b; }); for (; it != rs.end() && it->k == k; ++it) { uint32_t r = it->v; float nn = dot(n[i], n[r]); if (nn < .25f) continue; V3 d = p[i] - p[r]; float off = std::fabs(dot(d, n[r])); float w = nn * nn * nn / (dot(d, d) + off * off * 8 + 6e-5f); for (int q = 0; q < 4; q++) if (w > best[q]) { for (int e = 3; e > q; e--) { best[e] = best[e - 1]; id[e] = id[e - 1]; } best[q] = w; id[q] = r; break; } } }
			float t = best[0] + best[1] + best[2] + best[3]; if (t <= 0) { float bd = 1e9; int64_t k = key(cx, cy, cz); auto it = std::lower_bound(rs.begin(), rs.end(), k, [](const K &a, int64_t b) { return a.k < b; }); for (; it != rs.end() && it->k == k; ++it) { float l = 2 - dot(n[i], n[it->v]); if (l < bd) { bd = l; id[0] = it->v; } } best[0] = t = 1; } for (int q = 0; q < 4; q++) { from[i * 4 + q] = id[q]; part[i * 4 + q] = best[q] / t; } }
	}
	void leaf(int32_t &c) { int l = ~c, a = l >> 3, n = (l & 7) + 1, id = (int)t4.size(); t4.emplace_back(); Tri4 &t = t4.back(); memset(&t, 0, sizeof t);
		for (int k = 0; k < 4; k++) { t.id[k] = -1; if (k >= n) continue; uint32_t q = bvh.prim[a + k]; V3 A = p[idx[q * 3]], u = p[idx[q * 3 + 1]] - A, v = p[idx[q * 3 + 2]] - A; t.id[k] = (int)q; t.ax[k] = A.x; t.ay[k] = A.y; t.az[k] = A.z; t.ux[k] = u.x; t.uy[k] = u.y; t.uz[k] = u.z; t.vx[k] = v.x; t.vy[k] = v.y; t.vz[k] = v.z; }
		c = ~(id << 3); }
	void pack() { if (bvh.root == Bvh::EMPTY) return; if (bvh.root < 0) { leaf(bvh.root); return; } for (auto &n : bvh.nodes) for (int k = 0; k < 4; k++) if (n.c[k] < 0 && n.c[k] != Bvh::EMPTY) leaf(n.c[k]); }
	bool ray(V3 o, V3 d, Hit &h) const {
		bool any = false; f4 dx = f4s(d.x), dy = f4s(d.y), dz = f4s(d.z), ox = f4s(o.x), oy = f4s(o.y), oz = f4s(o.z);
		bvh.walk(o, d, h.t, [&](int a, int) { const Tri4 &t = t4[a];
			f4 px = dy * t.vz - dz * t.vy, py = dz * t.vx - dx * t.vz, pz = dx * t.vy - dy * t.vx, det = t.ux * px + t.uy * py + t.uz * pz; f4 inv = f4s(1) / det;
			f4 sx = ox - t.ax, sy = oy - t.ay, sz = oz - t.az, u = (sx * px + sy * py + sz * pz) * inv, qx = sy * t.uz - sz * t.uy, qy = sz * t.ux - sx * t.uz, qz = sx * t.uy - sy * t.ux, v = (dx * qx + dy * qy + dz * qz) * inv, tt = (t.vx * qx + t.vy * qy + t.vz * qz) * inv;
			i4 ok = (u >= f4s(0)) & (v >= f4s(0)) & (u + v <= f4s(1)) & (tt > f4s(1e-5f)) & (tt < f4s(h.t));
			for (int k = 0; k < 4; k++) if (ok[k] && t.id[k] >= 0 && tt[k] < h.t) { h.t = tt[k]; h.u = u[k]; h.v = v[k]; h.tri = t.id[k]; any = true; }
			return false; });
		return any;
	}
};
