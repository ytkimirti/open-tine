// Preamp, stompboxes, cabinet and room: src/audio/fx.ts, line for line.
#pragma once
#include "Spec.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <vector>
namespace tine {
constexpr double PI = 3.14159265358979323846;
enum Knob { Volume, Bass, Treble, Drive, Vibrato, Rate, Phaser, Chorus, Echo, Room, Cabinet };
inline double jsRound(double x) { return std::floor(x + 0.5); }

struct Biquad {
    double sr = 48000, b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    void put(double p0, double p1, double p2, double q0, double q1, double q2) { b0 = p0 / q0; b1 = p1 / q0; b2 = p2 / q0; a1 = q1 / q0; a2 = q2 / q0; }
    void shelf(double f, double db, bool high) {
        const double A = std::pow(10.0, db / 40), w = 2 * PI * f / sr, c = std::cos(w) * (high ? -1 : 1), s = std::sin(w) / 1.4142135623730951 * 2 * std::sqrt(A), k = high ? -1 : 1;
        put(A * (A + 1 - (A - 1) * c + s), 2 * k * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - s), A + 1 + (A - 1) * c + s, -2 * k * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - s);
    }
    void pass(double f, double q, bool high) { const double w = 2 * PI * f / sr, c = std::cos(w), al = std::sin(w) / (2 * q), b = high ? (1 + c) / 2 : (1 - c) / 2; put(b, high ? -2 * b : 2 * b, b, 1 + al, -2 * c, 1 - al); }
    void peak(double f, double q, double db) { const double A = std::pow(10.0, db / 40), w = 2 * PI * f / sr, c = std::cos(w), al = std::sin(w) / (2 * q); put(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A); }
    double run(double x) { const double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y + 1e-24; return y; }
};

struct Line {
    std::vector<float> b; int i = 0, m = 0;
    void size(double n) { m = (1 << (int) std::ceil(std::log2(n + 2))) - 1; b.assign((size_t) m + 1, 0.0f); i = 0; }
    void push(double x) { b[(size_t) i] = (float) x; i = (i + 1) & m; }
    double at(double d) const { const double p = i + m - d, k = std::floor(p), f = p - k; const int n = (int) k; return b[(size_t) (n & m)] * (1 - f) + b[(size_t) ((n + 1) & m)] * f; }
    double whole(int d) const { return b[(size_t) ((i + m - d) & m)]; }
};

class FX {
public:
    std::array<double, KNOBS> rig {}, now {};
    double panL = 1, panR = 1, level = 0;
    FX(double rate, const Spec& s) : sr(rate), spec(s) {
        for (int k = 0; k < KNOBS; k++) rig[(size_t) k] = now[(size_t) k] = s.fx.flat[k];
        lo.sr = hi.sr = sr; lo.shelf(180, 0, false); hi.shelf(2100, 0, true); capK = 1 - std::exp(-2 * PI * 22 / (sr * 2));
        for (int ear = 0; ear < 2; ear++) for (int k = 0; k < s.fx.cabs; k++) {
            const auto& c = s.fx.cab[k]; const double at = c.hz * (ear && c.hz > 300 ? (k & 1 ? 1.045 : 0.965) : 1); Biquad f; f.sr = sr;
            if (c.kind == 2) f.peak(at, c.q, c.db); else f.pass(at, c.q, c.kind == 0); cab[ear].push_back(f);
        }
        chorus.size(std::ceil(sr * 0.05)); echoL.size(std::ceil(sr * 0.8)); echoR.size(std::ceil(sr * 0.8)); pre.size(std::ceil(sr * 0.1)); wait = (int) jsRound(sr * 0.012);
        constexpr double W[2][4][2] = {{{7.1, 0.46}, {13.7, 0.36}, {22.9, 0.27}, {31.3, 0.2}}, {{9.3, 0.44}, {16.1, 0.34}, {25.7, 0.26}, {36.7, 0.19}}}, T[8] = {23.3, 29.7, 34.1, 40.3, 46.9, 54.7, 63.1, 73.9}, B[4] = {1.9, 3.1, 5.3, 8.3};
        for (int e = 0; e < 2; e++) for (int k = 0; k < 4; k++) { wallAt[e][k] = (int) jsRound(W[e][k][0] * sr / 1000); wallG[e][k] = W[e][k][1]; }
        for (int k = 0; k < 4; k++) { blurAt[k] = (int) jsRound(B[k] * sr / 1000); blur[k].size(blurAt[k] + 2); }
        for (int k = 0; k < 8; k++) { len[k] = (int) jsRound(T[k] * sr / 1000); fdn[k].size(len[k] + 64); }
        size();
    }
    void set(int k, double v) { rig[(size_t) k] = v; moving = true; }
    double volume() const { return now[Volume]; }
    /** Put every control on its setting at once, before anything sounds. */
    void jump() { now = rig; moving = false; size(); lo.shelf(180, rig[Bass] * 12, false); hi.shelf(2100, rig[Treble] * 12, true); }
    /** Glide every control toward its setting, a little each sample, so nothing clicks when a knob is turned. */
    void step() {
        if (!moving) return;
        if ((tick = (tick + 1) & 15) == 0) {
            bool on = false; for (size_t i = 0; i < KNOBS; i++) { const double d = rig[i] - now[i]; if (std::abs(d) < 1e-6) { now[i] = rig[i]; by[i] = 0; } else { by[i] = d * 0.0007; on = true; } }
            size(); lo.shelf(180, now[Bass] * 12, false); hi.shelf(2100, now[Treble] * 12, true); if (!on) { moving = false; return; }
        }
        for (size_t i = 0; i < KNOBS; i++) now[i] += by[i];
    }
    double drive(double x) {
        const double dr = now[Drive], g = 1 + dr * dr * 14, z = x * g * 0.8; double y = z > 0 ? std::tanh(z) : std::tanh(z * spec.fx.lean) / spec.fx.lean;
        cap += (y - cap) * capK; y -= cap; const double h = 1 + dr * 0.8; return std::tanh(y * h) / (h * 0.8 * std::pow(g, 0.72));
    }
    void run(double x, double knock, float& L, float& R) {
        step(); const auto& n = now;
        dc += (x - dc) * 0.0008; x -= dc; x = hi.run(lo.run(x));
        double cl = x, cr = x; for (auto& f : cab[0]) cl = f.run(cl); for (auto& f : cab[1]) cr = f.run(cr);
        const double xl = x + (cl * 1.1 - x) * n[Cabinet], xr = x + (cr * 1.1 - x) * n[Cabinet];
        phase += 0.42 / sr; if (phase >= 1) phase--;
        double l = xl, r = xr;
        if (n[Phaser] > 0) for (int ch = 0; ch < 2; ch++) {
            const double p = std::fmod(phase + ch * 0.17, 1.0), tri = std::abs(p * 2 - 1), f = 260 * std::pow(9.0, tri), t = std::tan(PI * f / sr), a = (t - 1) / (t + 1), in = ch ? xr : xl;
            double s = in + fb[ch] * 0.45 * n[Phaser]; for (auto& z : ph[ch]) { const double y = a * s + z; z = s - a * y; s = y; }
            fb[ch] = s; const double m = in + (in * 0.6 + s * 0.75 - in) * n[Phaser]; (ch ? r : l) = m;
        }
        chorus.push((l + r) * 0.5); cp += 0.62 / sr; if (cp >= 1) cp--;
        if (n[Chorus] > 0) {
            const double a = std::sin(2 * PI * cp), d = sr * 0.0078, w = sr * 0.0021, u = chorus.at(d + w * a), v = chorus.at(d * 1.13 - w * a), k = n[Chorus];
            l = l * (1 - 0.3 * k) + (u - 0.35 * v) * 0.7 * k; r = r * (1 - 0.3 * k) + (v - 0.35 * u) * 0.7 * k;
        }
        lfo += n[Rate] / sr; if (lfo >= 1) lfo--;
        const double s = std::tanh(spec.fx.blink * std::sin(2 * PI * lfo)) / std::tanh(spec.fx.blink), gl = 1 - n[Vibrato] * (0.5 + 0.5 * s) * 0.86, gr = spec.reed ? gl : 1 - n[Vibrato] * (0.5 - 0.5 * s) * 0.86;
        panL = gl; panR = gr; l *= gl; r *= gr;
        {
            wow += 0.7 / sr; if (wow >= 1) wow--;
            const double d = sr * 0.375 + std::sin(2 * PI * wow) * sr * 0.0005, a = echoL.at(d), b = echoR.at(d);
            tone[0] += (a - tone[0]) * 0.28; tone[1] += (b - tone[1]) * 0.28;
            echoL.push((l + r) * 0.35 + tone[1] * 0.42); echoR.push(tone[0] * 0.8); l += a * n[Echo] * 0.75; r += b * n[Echo] * 0.75;
        }
        pre.push((l + r) * 0.5 + knock);
        for (int ch = 0; ch < 2; ch++) { double e = 0; for (int k = 0; k < 4; k++) e += pre.whole(wallAt[ch][k]) * wallG[ch][k]; wall[ch] += (e - wall[ch]) * 0.5; }
        double w = pre.whole(wait); low += (w - low) * 0.012; w = (w - low) * 0.34;
        for (int k = 0; k < 4; k++) { const double a = blur[k].whole(blurAt[k] - 1), v = w - a * 0.62; blur[k].push(v); w = a + v * 0.62; }
        for (int k = 0; k < 8; k++) {
            double y; if (k & 1) { drift[k] += (0.31 + 0.11 * k) / sr; if (drift[k] >= 1) drift[k]--; y = fdn[k].at(len[k] - 1 + 9 * std::sin(2 * PI * drift[k])); } else y = fdn[k].whole(len[k] - 1);
            damp[k] += (y * fade[k] - damp[k]) * 0.5;
        }
        for (int h = 1; h < 8; h *= 2) for (int i = 0; i < 8; i += h * 2) for (int j = i; j < i + h; j++) { const double a = damp[j], b = damp[j + h]; damp[j] = a + b; damp[j + h] = a - b; }
        double rl = 0, rr = 0;
        for (int k = 0; k < 8; k++) { const double v = damp[k] * 0.35355; damp[k] = v; fdn[k].push(v + (k & 1 ? -w : w)); if (k & 1) rl += k & 2 ? -v : v; else rr += k & 2 ? -v : v; }
        l += (wall[0] * 0.8 + rl * 0.95) * n[Room] + knock; r += (wall[1] * 0.8 + rr * 0.95) * n[Room] + knock;
        const double g = n[Volume] * n[Volume] * 3.1; l *= g; r *= g;
        const double m = std::max(std::abs(l), std::abs(r)); env += (m - env) * (m > env ? 0.012 : 0.00012); const double want = env > 0.7 ? 0.7 / env : 1; ride += (want - ride) * 0.02;
        L = (float) soft(l * ride); R = (float) soft(r * ride); level += ((l * l + r * r) * 0.5 - level) * 0.002;
    }
private:
    static double soft(double x) { const double a = std::abs(x); return a < 0.72 ? x : std::copysign(0.72 + 0.26 * std::tanh((a - 0.72) / 0.26), x); }
    void size() { const double t = 0.4 + 2.6 * now[Room] * now[Room]; for (int k = 0; k < 8; k++) fade[k] = std::pow(10.0, -3.0 * len[k] / (t * sr)); }
    double sr; const Spec& spec; int tick = 0, wait = 0; bool moving = true; std::array<double, KNOBS> by {};
    Biquad lo, hi; std::vector<Biquad> cab[2]; Line chorus, echoL, echoR, pre, blur[4], fdn[8]; int wallAt[2][4] {}, blurAt[4] {}, len[8] {}; double wallG[2][4] {};
    double lfo = 0, ride = 1, dc = 0, cap = 0, capK = 0, ph[2][6] {}, phase = 0, fb[2] {}, cp = 0, tone[2] {}, wow = 0, fade[8] {}, drift[8] {}, damp[8] {}, wall[2] {}, low = 0, env = 0;
};
}
