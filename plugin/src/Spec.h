// The shape of the numbers in Data.h. See src/audio/engine.ts for what they mean.
#pragma once
namespace tine {
constexpr int MODES = 8, BAR = 5, BLOCK = 256, FRAMES = 32, AIR = 20, KNOBS = 11, MOST_KEYS = 73;
struct Key { double f0, f[MODES], mass[MODES], hit[MODES], push[MODES], loss[MODES]; int zone; double reach, touch, hears, hard, drag, offset[2], gap[2], least, drift, level, sway, trim, bend, way, plate[6]; };
/** kind 0 high-pass, 1 low-pass, 2 peak. */
struct Speaker { int kind; double hz, q, db; };
struct FxSpec { const Speaker* cab; int cabs; double lean, blink, flat[KNOBS]; };
/** What the key, its damper and the pedal do besides moving the tine. */
struct Action { double press[5], lift[7], felt[5], tread[2][3][4], down[5], up[5], settle[2], brush[2][4]; };
struct Spec {
    bool reed; double slant; int low, keys; const Key* key; const double *weight, *leave, *land;
    double stiff[5], power[5], hammer, soft, longest, corner[2], rails, shy, past, idle, felt, speed[12], microphony, grips, slips, pickup[6], coil[15], frame[FRAMES][4], damp[MODES];
    Action action;
    FxSpec fx;
};
}
