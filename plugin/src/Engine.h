// The whole instrument as one sample-accurate object: src/audio/engine.ts in C++, for either piano.
// tests/plugin.test.ts renders the same notes through both and compares them.
#pragma once
#include "Data.h"
#include "Fx.h"
#include <cstdint>
#include <cstring>
namespace tine {
struct Event { double t; int kind, key; double v; };
struct Voicing { double offset = 0, gap = 1, hardness = 0, age = 0.3; };
constexpr int STATE = MOST_KEYS * (MODES * 2 + 1);

class Engine {
public:
    const Spec& spec; const double sr; FX fx; double time = 0, noise = 0.35, knock = 1; int focus = 40; bool playing = false;
    Engine(double rate, bool reed) : spec(reed ? reedSpec : tineSpec), sr(rate), fx(rate, spec), over(rate * 2), N(spec.keys) {
        k1 = 1 - std::exp(-2 * PI * spec.corner[0] / over); k2 = 1 - std::exp(-2 * PI * spec.corner[1] / over); wind();
        for (int k = 0; k < FRAMES; k++) { const double a = 2 * PI * spec.frame[k][0] / sr, e = std::exp(-spec.frame[k][1] / sr); fc[k] = e * std::cos(a); fs[k] = e * std::sin(a); }
        double s = 0; for (int i = 0; i < 47; i++) { const double x = i - 23, w = 0.42 + 0.5 * std::cos(PI * x / 24) + 0.08 * std::cos(2 * PI * x / 24); dec[i] = (x != 0 ? std::sin(PI * x * 0.46) / (PI * x) : 0.46) * w; s += dec[i]; } for (auto& h : dec) h /= s;
        std::fill(std::begin(struck), std::end(struck), -1e3);
        for (int i = 0; i < N; i++) fit(i);
        worn = voicing.age; settle();
    }
    const Voicing& voice() const { return voicing; }
    void setVoicing(const Voicing& v) {
        voicing = v;
        if (voicing.age != worn) { worn = voicing.age; for (int i = 0; i < N; i++) if (live[i]) due[i] = 1; else fit(i); gliding = true; }
        if (quiet()) settle();
    }
    int tap() const { return wantTap; }
    void setTap(int v) { wantTap = v; if (quiet()) listen = v; }
    double pedal() const { return pedalAt; }
    void setPedal(double v) { const double d = v - pedalAt; pedalAt = v; if (d < 0) for (int i = 0; i < N; i++) if (live[i] && !held[i]) grip[i] = swing(i);
        const bool down = v > 0.6; if (down == freed) return; freed = down; const Action& a = spec.action; const double* w = down ? a.down : a.up;
        thud(clock + (int64_t) jsRound(sr * w[4]), jsRound(sr * w[0]), w[1], 34);
        { const double* t = a.brush[down ? 0 : 1]; hear(t[0], t[1], t[2], 3, t[3]); }
        for (int j = 0; j < 3; j++) { const double* t = a.tread[down ? 0 : 1][j]; hear(t[0], t[1], t[2] * (1 + 0.2 * wobble(presses, 13 + j)), j == 2 ? 2 : 1, t[3]); }
        for (int i = 0; i < N; i++) if (!held[i]) { tug[i] = clock + 1 + (int64_t) jsRound(sr * (w[2] + w[3] * (0.5 + 0.5 * wobble(i + 97.0 * presses, 12)))); tugs = true; }
        presses++;
    }
    void setKnob(int k, double v) { fx.set(k, v); if (clock == 0) fx.jump(); }

    /** Load a performance, swapping it for the old one so that nothing is freed here. */
    void load(std::vector<Event>& e) { events.swap(e); seek(0); }
    void seek(double t) { base = t; ran = 0; allOff(); size_t i = 0; double p = 0; setPedal(0); while (i < events.size() && events[i].t < t) { if (events[i].kind == 2) p = events[i].v; i++; } setPedal(playing ? p : 0); next = i; }
    double position() const { return base + (double) ran * rate / sr; }
    void setRate(double r) { base = position(); ran = 0; rate = r; }
    void play(bool on) { playing = on; if (!on) allOff(); }
    void allOff() { std::fill(std::begin(held), std::end(held), (uint8_t) 0); setPedal(0); }
    void hush() { allOff(); zero(q); zero(p); zero(hq); zero(hp); zero(frame); thuds.clear(); rattle = 0; zero(live); zero(shaking); zero(contact); zero(tug); tugs = false; }

    void down(int key, double v) {
        const int i = key - spec.low; if (i < 0 || i >= N) return; const Key& t = spec.key[i]; const int o = i * MODES;
        if (!live[i]) { q[o] = hq[i]; p[o] = hp[i]; hq[i] = hp[i] = 0; last[i] = flux(off[i] + now[0] + q[o], 0, gap[i] * now[1], i); }
        held[i] = 1; live[i] = 1; grip[i] = lift[i] = 0; strikes[i]++; struck[i] = time; velocity[i] = v;
        const double again = i * 131 + (double) strikes[i]; hv[i] = std::pow(pace(v), t.touch) * t.reach * (1 + 0.025 * wobble(again, 9)); kick[o + 4] = side[i] * (t.sway + 0.04 * wobble(again, 10));
        double y = 0; for (int m = 0; m < MODES; m++) if (m != 4) y += t.hit[m] * q[o + m];
        hx[i] = std::min(0.0, y); contact[i] = 1; shaking[i] = 1; focus = i;
        thud(clock + (int64_t) jsRound(sr * (0.003 + 0.012 * (1 - v))), jsRound(sr * (0.0035 + 0.0035 * (1 - v))), 5 + 38 * v * v, i);
        const double* a = spec.action.press; hear(a[0] * (1.5 - v), a[1], a[2] * std::pow(v, a[3]) * std::exp(-2 * a[4] * i / ends), 1);
    }
    void up(int key) {
        const int i = key - spec.low; if (i < 0 || i >= N || !held[i]) return;
        held[i] = 0; if (pedalAt < 0.5) grip[i] = swing(i); const double* f = spec.action.felt; if (pedalAt <= 0.6) { thud(clock + (int64_t) jsRound(sr * f[0]), jsRound(sr * f[1]), f[2], 34); if (f[3] != 0) { tug[i] = clock + 1 + (int64_t) jsRound(sr * f[4]); tugs = true; } }
        const double* a = spec.action.lift; const double F = a[1] * (a[2] + (1 - a[2]) * std::pow(velocity[i], a[3])) * std::exp(-2 * a[6] * i / ends); hear(0.0005, a[0], F, 1); hear(a[4], a[0] * 1.6, F * a[5], 1);
    }

    void render(float* L, float* R, int n) {
        for (int at = 0; at < n;) {
            int m = std::min(BLOCK, n - at);
            if (playing) {
                for (; next < events.size() && events[next].t <= position() + 1e-9; next++) { const auto& e = events[next]; if (e.kind == 1) down(e.key, e.v); else if (e.kind == 0) up(e.key); else setPedal(e.v); }
                if (next < events.size()) m = std::max(1, (int) std::min((double) m, std::ceil((events[next].t - position()) * sr / rate - 1e-6)));
                ran += m;
            }
            chunk(L + at, R + at, m); at += m;
        }
    }
    /** Every mode's position and velocity and the time since each strike, laid out as the page expects it. */
    void state(float* out) const {
        const int M = N * MODES; for (int j = 0; j < M; j++) { out[j] = (float) q[j]; out[M + j] = (float) p[j]; }
        for (int i = 0; i < N; i++) { if (!live[i]) { out[i * MODES] = (float) hq[i]; out[M + i * MODES] = (float) hp[i]; } out[M * 2 + i] = (float) (time - struck[i]); }
    }
    bool isHeld(int i) const { return held[i] != 0; }
    bool silent() const { return quiet() && !stirred; }

private:
    struct Thud { int64_t at; int n; double peak; int key, way; double soft, was; };
    static constexpr int A = MOST_KEYS * MODES; const double ends = std::max(1, spec.keys - 1);
    template <typename T, size_t S> static void zero(T (&a)[S]) { std::fill(std::begin(a), std::end(a), T {}); }
    static double wobble(double k, double s) { const double x = std::sin(k * 12.9898 + s * 78.233) * 43758.5453; return (x - std::floor(x)) * 2 - 1; }
    double pace(double v) const {
        static constexpr int HOW[] = {0, 12, 25, 38, 50, 62, 74, 86, 98, 110, 120, 127}; const double x = std::clamp(v * 127, 0.0, 127.0); int k = 1; while (k < 11 && HOW[k] < x) k++;
        return spec.speed[k - 1] + (spec.speed[k] - spec.speed[k - 1]) * (x - HOW[k - 1]) / (HOW[k] - HOW[k - 1]);
    }
    /** The reed's edges passing the edges of its slot one after another, each corner rounded by the gap, and a slow slant. */
    double edges(double u, double gg, const double* P) const {
        const double y = u - P[0], z = y - P[1], v = z - P[2], h = gg * P[4] * P[4];
        return 0.5 * ((std::sqrt(u * u + gg) - std::sqrt(y * y + gg)) / P[0] - P[3] * (std::sqrt(z * z + h) - std::sqrt(v * v + h)) / P[2]) + P[5] * u / std::sqrt(u * u + spec.slant * spec.slant);
    }
    double flux(double u, double w, double g, int i) const {
        if (spec.reed) return edges(u, g * g, spec.key[i].plate);
        const double* A = spec.pickup; const double r = g / std::sqrt(g * g + u * u + 0.35 * w * w); return A[5] / g * r * (A[0] + r * (A[1] + r * (A[2] + r * (A[3] + r * r * A[4]))));
    }
    /** The coil's resonance with its cable, and the preamp's tone, as analogue sections brought to the engine's rate. */
    void wind() {
        const double* t = spec.coil; if (t[0] == 0) return;
        auto two = [&] (Biquad& b, double f, double q, double hp, double bp, double lp) { const double k = std::tan(PI * f / over); b.put(hp + bp * k / q + lp * k * k, 2 * (lp * k * k - hp), hp - bp * k / q + lp * k * k, 1 + k / q + k * k, 2 * (k * k - 1), 1 - k / q + k * k); };
        two(tone[0], t[0], t[1], 1, 0, 0); two(tone[1], t[4], t[5], 1, t[6], 1); two(tone[2], t[7], t[8], 0, 0, 1); two(tone[3], t[9], t[10], 0, 0, 1);
        const double k = std::tan(PI * t[2] / over); tone[4].put(t[11] * (1 + k * t[3]), t[11] * (k * t[3] - 1), 0, 1 + k, k - 1, 0); two(tone[5], t[12], t[13], 1, t[14], 1);
    }
    double amp(int i) const { const int o = i * MODES; return std::hypot(q[o], p[o]) + std::hypot(q[o + 1], p[o + 1]); }
    double swing(int i) const { return std::hypot(q[i * MODES], p[i * MODES]); }
    void thud(int64_t at, double n, double peak, int key, int way = 0, double hz = 0) { if (thuds.size() < thuds.capacity()) thuds.push_back({at, (int) n, peak, key, way, hz > 0 ? 1 - std::exp(-2 * PI * hz / sr) : 1, 0}); }
    void hear(double at, double n, double peak, int way, double hz = 0) { thud(clock + (int64_t) jsRound(sr * at), std::max(2.0, jsRound(sr * n)), way > 1 ? peak * std::sqrt(sr / 44100) : peak, 34, way, hz); }

    double through(double f) const { const double q = f * spec.shy; return 1 / (1 + q * q * q); }
    void fit(int i) {
        const Key& t = spec.key[i]; const double age = voicing.age, cents = std::pow(2.0, t.drift * age / 1200);
        for (int m = 0; m < MODES; m++) {
            const int o = i * MODES + m; const double f = t.f[m] * cents, on = f > sr * 0.45 ? 0 : 1, w = 2 * PI * f, a = w / over, r = std::exp(-t.loss[m] / over), a4 = a / 4, r4 = std::exp(-t.loss[m] / (over * 4));
            c[o] = r * std::cos(a); s[o] = r * std::sin(a); c4[o] = r4 * std::cos(a4); s4[o] = r4 * std::sin(a4); turn[o] = w;
            kick[o] = on * t.hit[m] / (t.mass[m] * w); give[o] = m == 4 ? 0 : -on * (m > 4 ? spec.past : 1) * t.push[m] / (spec.rails * w * w) * through(t.f[m]);
        }
        const double w = turn[i * MODES], e = std::exp(-(t.loss[0] + spec.idle) / sr); hc[i] = e * std::cos(w / sr); hs[i] = e * std::sin(w / sr); hk[i] = t.push[0] / (t.mass[0] * w * sr) * through(t.f[0]); hw[i] = w; side[i] = kick[i * MODES + 4];
        drag[i] = t.drag / over; bend[i] = t.bend * w / over; off[i] = t.offset[0] + t.offset[1] * age; gap[i] = std::max(t.least, t.gap[0] + t.gap[1] * age); gain[i] = t.way * t.trim * std::pow(10.0, age * t.level / 20); due[i] = 0;
    }
    bool quiet() const { for (int i = 0; i < N; i++) if (live[i]) return false; return true; }
    void settle() { now[0] = voicing.offset * 1e-3; now[1] = voicing.gap; now[2] = knock; zero(by); gliding = false; slope = rest(now); slopeBy = 0; }
    double rest(const double* w) const { double x = spec.microphony; const double d = 2e-5; for (int i = 0; i < N; i++) x += (flux(off[i] + w[0] + d, 0, gap[i] * w[1], i) - flux(off[i] + w[0] - d, 0, gap[i] * w[1], i)) / (2 * d) * gain[i]; return x; }
    void glide(int n) {
        const double to[3] = {voicing.offset * 1e-3, voicing.gap, knock}, tiny[3] = {1e-8, 1e-5, 1e-4};
        if (!gliding && now[0] == to[0] && now[1] == to[1] && now[2] == to[2]) return;
        const double k = 1 - std::exp(-n / (over * 0.03)); gliding = false; double w[3];
        for (int j = 0; j < 3; j++) { const double d = to[j] - now[j], m = std::abs(d) < tiny[j] ? d : d * k; by[j] = m / n; if (m != 0) gliding = true; w[j] = now[j] + by[j] * n; }
        if (gliding) slopeBy = (rest(w) - slope) / n; else slopeBy = 0;
    }

    void strike(int i, int n) {
        const int o = i * MODES; const Key& t = spec.key[i]; const double P = spec.power[t.zone], K = spec.stiff[t.zone] * t.hard * std::pow(2.0, voicing.hardness * 1.6), dt = 1 / (over * 4);
        int x = 0, end = 0;
        for (; x < n && contact[i]; x++) {
            double push = 0;
            for (int k = 0; k < 4; k++) {
                double y = 0, u = 0;
                for (int m = 0; m < MODES; m++) { const double a = q[o + m], b = p[o + m]; q[o + m] = a * c4[o + m] + b * s4[o + m]; p[o + m] = b * c4[o + m] - a * s4[o + m]; if (m != 4) { y += t.hit[m] * q[o + m]; u += t.hit[m] * turn[o + m] * p[o + m]; } }
                hx[i] += hv[i] * dt; const double d = hx[i] - y;
                if (d > 0) { const double F = K * std::pow(d, P) * std::max(0.0, 1 + spec.soft * (hv[i] - u)); push += F * dt; hv[i] -= F / spec.hammer * dt; for (int m = 0; m < MODES; m++) p[o + m] += kick[o + m] * F * dt; }
            }
            if (push != 0) { blow[x >> 1] += push; end = (x >> 1) + 1; }
            if (++contact[i] > over * spec.longest || (hv[i] < 0 && hx[i] < -0.004)) contact[i] = 0;
            ring(i, x, x + 1, false);
        }
        if (end) { rattle = 1; for (int k = 0; k < FRAMES; k++) { const double w = spec.weight[k * N + i]; for (int y = 0; y < end; y++) into[k][y] += blow[y] * w; } std::fill(blow, blow + end, 0.0); }
        if (x < n) ring(i, x, n, true);
    }
    void ring(int i, int from, int to, bool move) {
        const int o = i * MODES; const Key& t = spec.key[i]; double Q[MODES], V[MODES], C[MODES], S[MODES]; for (int m = 0; m < MODES; m++) { Q[m] = q[o + m]; V[m] = p[o + m]; C[m] = c[o + m]; S[m] = s[o + m]; }
        const bool high = std::abs(Q[2]) + std::abs(V[2]) + std::abs(Q[3]) + std::abs(V[3]) > 1e-9, shake = shaking[i] == 1, reed = spec.reed; const double g0 = give[o], g5 = give[o + 5], g6 = give[o + 6], g7 = give[o + 7];
        const double target = held[i] ? 0 : std::max(0.0, 1 - pedalAt * 1.6), k = 1 / over; const double* F = spec.damp;
        double of = off[i] + now[0] + by[0] * from, g1 = gap[i] * (now[1] + by[1] * from), gg = g1 * g1, kn = (now[2] + by[2] * from) * t.hears;
        if (move && bend[i] != 0) { const double z = bend[i] * std::hypot(Q[0], V[0]), a = C[0], b = S[0]; C[0] = a + b * z; S[0] = b - a * z; }
        const double gn = gain[i], out = gn * over * 2.4e-4; const bool bare = listen == 0; const double v0 = t.f0 * 0.05 * std::sqrt(std::abs(gn)), v1 = v0 * t.f[1] / t.f0, v2 = v0 * t.f[2] / t.f0;
        const double* A = spec.pickup; const double level = reed || gliding ? 0 : slopeAt(i, from), D = drag[i], G = grip[i];
        double li = lift[i], la = last[i];
        for (int x = from; x < to; x++) {
            if (gliding) { of += by[0]; g1 = gap[i] * (now[1] + by[1] * (x + 1)); gg = g1 * g1; kn += by[2] * t.hears; la = flux(Q[0] + Q[1] + Q[2] + Q[3] + (Q[5] + Q[6] + Q[7]) * kn + of, Q[4], std::sqrt(gg), i); }
            if (move) for (int m = 0; m < MODES; m++) { if ((m == 2 || m == 3) && !high) continue; if (m >= BAR && !shake) break; const double z = Q[m] * C[m] + V[m] * S[m]; V[m] = V[m] * C[m] - Q[m] * S[m]; Q[m] = z; if (m == 0) V[0] -= D * std::abs(V[0]) * V[0]; }
            li += (target - li) * 0.0016;
            if (li > 1e-4) { const double a = std::abs(Q[0]) + std::abs(V[0]), d = li * k * (G != 0 ? spec.grips + (1 - spec.grips) * a / (a + spec.slips * G) : 1); for (int m = 0; m < MODES; m++) { if ((m == 2 || m == 3) && !high) continue; if (m >= BAR && !shake) break; const double z = 1 - d * F[m]; Q[m] *= z; V[m] *= z; } }
            if (open && (x & 1)) rail[x >> 1] += g0 * Q[0] + g5 * Q[5] + g6 * Q[6] + g7 * Q[7];
            const double u = Q[0] + Q[1] + Q[2] + Q[3] + (Q[5] + Q[6] + Q[7]) * kn + of; double f;
            if (reed) f = edges(u, gg, t.plate);
            else { const double d = 1 / (gg + u * u + 0.35 * Q[4] * Q[4]), r = g1 * std::sqrt(d), r2 = r * r, e = A[5] / g1 * r; f = e * (A[0] + r * (A[1] + r * (A[2] + r * (A[3] + r2 * A[4])))); steep[x] -= gn * (e * u * d * (A[0] + r * (2 * A[1] + r * (3 * A[2] + r * (4 * A[3] + 6 * r2 * A[4])))) + (gliding ? slopeAt(i, x + 1) : level)); }
            const double e = (f - la) * out; la = f; bus[x] += bare ? V[0] * v0 + V[1] * v1 + V[2] * v2 : e;
        }
        lift[i] = li; last[i] = la; for (int m = 0; m < MODES; m++) { q[o + m] = Q[m]; p[o + m] = V[m]; }
    }
    double slopeAt(int i, int end) const { const double o = off[i] + now[0] + by[0] * end, g = gap[i] * (now[1] + by[1] * end), d = 2e-5; return (flux(o + d, 0, g, i) - flux(o - d, 0, g, i)) / (2 * d); }
    void sympathy(int n) {
        const bool bare = listen == 0; stirred = false; bool later = false; const double* moves = freed ? spec.leave : spec.land;
        for (int i = 0; i < N; i++) {
            int64_t nudge = -1; const double shift = moves[i] * (1 + 0.15 * wobble(i + 97.0 * presses, 11));
            if (tug[i]) { if (tug[i] < clock + n) { nudge = std::max<int64_t>(0, tug[i] - clock); tug[i] = 0; } else later = true; }
            if (live[i]) { if (nudge >= 0) p[i * MODES] += shift * (freed ? 1 : spec.action.felt[3]); continue; }
            const bool free = held[i] == 1 || pedalAt > 0.6; double u = hq[i], v = hp[i];
            if (nudge < 0 && !(free && open) && std::abs(u) + std::abs(v) < 1e-10) { hq[i] = hp[i] = 0; continue; }
            const double felt = free ? 1 : 1 - (spec.action.settle[0] + (spec.action.settle[1] - spec.action.settle[0]) * i / ends) / sr, C = hc[i] * felt, S = hs[i] * felt, k = hk[i], g = std::sqrt(std::abs(gain[i])), a = bare ? spec.key[i].f0 * 0.05 * g : slopeAt(i, 0) * hw[i] * gain[i] * 2.4e-4, b = bare || !gliding ? 0 : (slopeAt(i, n * 2) * hw[i] * gain[i] * 2.4e-4 - a) / n;
            for (int x = 0; x < n; x++) { if (x == nudge) u += shift; const double z = u * C + v * S; v = v * C - u * S + rail[x] * k; u = z; const double e = v * (a + b * x); bus[x * 2] += e; bus[x * 2 + 1] += e; }
            hq[i] = u; hp[i] = v; stirred = true;
        }
        tugs = later; std::fill(rail, rail + n, 0.0);
    }
    void chunk(float* L, float* R, int n) {
        const bool stages = listen >= 2;
        std::fill(bus, bus + n * 2, 0.0); std::fill(steep, steep + n * 2, 0.0); glide(n * 2); open = pedalAt > 0.6; for (int i = 0; i < N && !open; i++) if (held[i] && !live[i]) open = true;
        for (int i = 0; i < N; i++) if (live[i]) { if (contact[i]) strike(i, n * 2); else ring(i, 0, n * 2, true); }
        if (open || stirred || tugs) sympathy(n);
        if (!thuds.empty()) {
            for (auto& t : thuds) for (int64_t x = std::max<int64_t>(0, t.at - clock), e = std::min<int64_t>(n, t.at + t.n - clock); x < e; x++) {
                double f = t.peak * std::sin(PI * ((double) (clock + x - t.at) + 0.5) / t.n) / sr; rattle = 1;
                if (t.way > 1) { seed = seed * 1664525u + 1013904223u; f *= t.was += (seed / 2147483648.0 - 1 - t.was) * t.soft; }
                if (t.way % 3) for (int k = AIR; k < FRAMES; k++) into[k][x] += f; else for (int k = 0; k < AIR; k++) into[k][x] += f * spec.weight[k * N + std::min(t.key, N - 1)] * (k ? 1 : 2.5);
            }
            thuds.erase(std::remove_if(thuds.begin(), thuds.end(), [&] (const Thud& t) { return t.at + t.n <= clock + n; }), thuds.end());
        }
        double loud = 0; for (double x : frame) loud += std::abs(x);
        std::fill(air, air + n, 0.0); std::fill(shove, shove + n, 0.0); std::fill(place, place + n, 0.0);
        if (loud > 1e-9 || rattle != 0) {
            for (int k = 0; k < FRAMES; k++) {
                const double C = fc[k], S = fs[k], pick = spec.frame[k][2] * 0.02 * 2.4e-4, room = spec.frame[k][3], still = pick * sr / (PI * spec.frame[k][0]); double u = frame[k * 2], v = frame[k * 2 + 1];
                for (int x = 0; x < n; x++) { const double z = u * C + v * S; v = v * C - u * S + into[k][x]; u = z; air[x] += v * room; if (pick != 0) { shove[x] += v * pick; place[x] += u * still; } }
                frame[k * 2] = u; frame[k * 2 + 1] = v; std::fill(into[k], into[k] + n, 0.0);
            }
            for (int x = 0; x < n; x++) {
                const double kn = (now[2] + by[2] * x * 2) * spec.felt, still = slope + slopeBy * x * 2;
                for (int j = x * 2; j < x * 2 + 2; j++) { bus[j] += kn * (shove[x] * (still + steep[j]) + place[x] * (steep[j] - steepWas)); steepWas = steep[j]; }
            }
            rattle = 0;
        } else steepWas = steep[n * 2 - 1];
        const bool swap = wantTap != listen; const double fade = 1 / (sr * 0.008);
        for (int x = 0; x < n; x++) {
            for (int k = 0; k < 2; k++) { if (spec.reed) { lp[0] += (bus[x * 2 + k] - lp[0]) * k1; lp[1] += (lp[0] - lp[1]) * k2; } else { double z = bus[x * 2 + k]; for (auto& b : tone) z = b.run(z); lp[1] = z; } hist[hi] = hist[hi + 47] = stages ? fx.drive(lp[1]) : lp[1]; hi = (hi + 1) % 47; }
            double y = 0; const double* h = hist + hi; for (int j = 0; j < 23; j++) y += dec[j] * (h[j] + h[46 - j]); y += dec[23] * h[23];
            duck = swap ? std::max(0.0, duck - fade) : std::min(1.0, duck + fade);
            quietly += (noise - quietly) * 0.0008; const double room = air[x] * quietly;
            if (listen >= 3) fx.run(y, room, L[x], R[x]); else { fx.step(); L[x] = R[x] = (float) std::tanh((y + room * 0.4) * 2.4 * fx.volume()); }
            if (duck < 1) { const double d = duck * duck * (3 - 2 * duck); L[x] = (float) (L[x] * d); R[x] = (float) (R[x] * d); }
        }
        if (swap && duck == 0) listen = wantTap;
        for (int j = 0; j < 3; j++) { now[j] += by[j] * n * 2; by[j] = 0; } slope += slopeBy * n * 2; slopeBy = 0; clock += n; time = (double) clock / sr;
        for (int i = 0; i < N; i++) if (live[i] && !contact[i]) {
            const int o = i * MODES; if (shaking[i]) { double e = 0; for (int m = o + BAR; m < o + MODES; m++) e += std::abs(q[m]) + std::abs(p[m]); if (e < 2e-9) { shaking[i] = 0; for (int m = o + BAR; m < o + MODES; m++) q[m] = p[m] = 0; } }
            if (amp(i) < std::max(2e-8 * (1 + 40.0 * i / (N - 1)), held[i] || pedalAt > 0.6 ? 0.0 : 2e-4 * grip[i]) && !shaking[i]) { live[i] = 0; for (int m = o; m < o + MODES; m++) q[m] = p[m] = 0; if (due[i]) fit(i); }
        }
    }

    double over; int N; Voicing voicing; double worn = 0.3, k1, k2;
    double q[A] {}, p[A] {}, c[A] {}, s[A] {}, c4[A] {}, s4[A] {}, kick[A] {}, turn[A] {}, give[A] {};
    double last[MOST_KEYS] {}, drag[MOST_KEYS] {}, bend[MOST_KEYS] {}, grip[MOST_KEYS] {}, lift[MOST_KEYS] {}, hx[MOST_KEYS] {}, hv[MOST_KEYS] {}, side[MOST_KEYS] {}, off[MOST_KEYS] {}, gap[MOST_KEYS] {}, gain[MOST_KEYS] {}, struck[MOST_KEYS], hq[MOST_KEYS] {}, hp[MOST_KEYS] {}, hc[MOST_KEYS] {}, hs[MOST_KEYS] {}, hk[MOST_KEYS] {}, hw[MOST_KEYS] {};
    uint8_t held[MOST_KEYS] {}, live[MOST_KEYS] {}, shaking[MOST_KEYS] {}, due[MOST_KEYS] {}; uint32_t strikes[MOST_KEYS] {}; int contact[MOST_KEYS] {};
    double now[3] {0, 1, 1}, by[3] {}, slope = 0, slopeBy = 0; bool gliding = false, open = false, stirred = false, freed = false, tugs = false; int64_t tug[MOST_KEYS] {}; double velocity[MOST_KEYS] {}; int presses = 0;
    double frame[FRAMES * 2] {}, fc[FRAMES] {}, fs[FRAMES] {}, into[FRAMES][BLOCK] {}, blow[BLOCK + 1] {}, air[BLOCK] {}, shove[BLOCK] {}, place[BLOCK] {}, steep[BLOCK * 2] {}, steepWas = 0, rail[BLOCK] {}, bus[BLOCK * 2] {}, hist[47 * 2] {}, dec[47] {}, lp[2] {}; Biquad tone[6];
    std::vector<Thud> thuds = [] { std::vector<Thud> v; v.reserve(512); return v; }();
    double rattle = 0, duck = 1, pedalAt = 0, quietly = 0.35, base = 0, rate = 1; int listen = 3, wantTap = 3, hi = 0; int64_t clock = 0, ran = 0; uint32_t seed = 1;
    std::vector<Event> events; size_t next = 0;
};
}
