// The shape of the numbers in Data.h. See src/audio/engine.ts for what they mean.
#pragma once
namespace tine {
constexpr int MODES = 8, BAR = 5, BLOCK = 256, FRAMES = 17, AIR = 14, KNOBS = 11, MOST_KEYS = 73;
struct Key { double f0, f[MODES], mass[MODES], hit[MODES], push[MODES], loss[MODES]; int zone; double reach, touch, hears, hard, drag, offset[2], gap[2], least, drift, level, sway, trim, bend, way; };
/** kind 0 high-pass, 1 low-pass, 2 peak. */
struct Speaker { int kind; double hz, q, db; };
struct FxSpec { const Speaker* cab; int cabs; double lean, blink, flat[KNOBS]; };
struct Spec {
    bool reed; int low, keys; const Key* key; const double* weight;
    double stiff[5], power[5], hammer, soft, longest, corner[2], rails, shy, past, felt, heard, speed[3], microphony, grips, slips, pickup[6], coil[15], frame[FRAMES][4], damp[MODES];
    FxSpec fx;
};
}
