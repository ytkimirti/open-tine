#include "Processor.h"
#include "Editor.h"
using namespace tine;

namespace {
struct Range { const char *id, *name; float lo, hi, start; };
const Range RANGES[] = {
    { "volume", "Volume", 0, 1, 0 }, { "bass", "Bass", -1, 1, 0 }, { "treble", "Treble", -1, 1, 0 }, { "drive", "Drive", 0, 1, 0 }, { "vibrato", "Vibrato", 0, 1, 0 }, { "rate", "Vibrato speed", 0.6f, 9, 0 },
    { "phaser", "Phaser", 0, 1, 0 }, { "chorus", "Chorus", 0, 1, 0 }, { "echo", "Echo", 0, 1, 0 }, { "room", "Room", 0, 1, 0 }, { "cabinet", "Cabinet", 0, 1, 0 },
    { "offset", "Tine height", -2, 2.5f, 0 }, { "gap", "Pickup gap", 0.55f, 2.2f, 1 }, { "hardness", "Hammer tips", -1, 1, 0 }, { "age", "Age", 0, 1, 0.3f }, { "noise", "Key noise", 0, 1, 0.35f }, { "knock", "Hammer knock", 0, 3, 1 },
};
juce::AudioProcessorValueTreeState::ParameterLayout layout() {
    juce::AudioProcessorValueTreeState::ParameterLayout l; int k = 0;
    for (auto& r : RANGES) { l.add (std::make_unique<juce::AudioParameterFloat> (juce::ParameterID { r.id, 1 }, r.name, juce::NormalisableRange<float> (r.lo, r.hi), k < KNOBS ? (float) tineSpec.fx.flat[k] : r.start)); k++; }
    l.add (std::make_unique<juce::AudioParameterChoice> (juce::ParameterID { "instrument", 1 }, "Piano", juce::StringArray { "Tine", "Reed" }, 0));
    return l;
}
juce::String id (int p) { return p == Processor::Instrument ? "instrument" : RANGES[p].id; }
}

Processor::Processor() : AudioProcessor (BusesProperties().withOutput ("Output", juce::AudioChannelSet::stereo(), true)), params (*this, nullptr, "OpenTine", layout()) {
    for (int p = 0; p < Params; p++) { raw[(size_t) p] = params.getRawParameterValue (id (p)); params.addParameterListener (id (p), this); }
}
Processor::~Processor() { for (int p = 0; p < Params; p++) params.removeParameterListener (id (p), this); }

void Processor::parameterChanged (const juce::String&, float) { if (! fromPage) version++; }
void Processor::put (int p, double v) { auto* q = params.getParameter (id (p)); q->beginChangeGesture(); q->setValueNotifyingHost (q->convertTo0to1 ((float) v)); q->endChangeGesture(); }

void Processor::prepareToPlay (double sampleRate, int) {
    for (int k = 0; k < 2; k++) if (! pianos[k] || pianos[k]->sr != sampleRate) pianos[k] = std::make_unique<Engine> (sampleRate, k == 1);
    for (auto& e : pianos) { e->hush(); knobs (*e, true); }
    playing = reed() ? 1 : 0;
}

/** Pass on whatever parameter has moved. The engine glides to it. */
void Processor::knobs (Engine& e, bool all) {
    bool voice = all; for (int p = 0; p < Instrument; p++) { const double v = value (p); if (! all && v == seen[(size_t) p]) continue; seen[(size_t) p] = v; if (p < KNOBS) e.setKnob (p, v); else if (p < Noise) voice = true; else if (p == Noise) e.noise = v; else e.knock = v; }
    if (voice) e.setVoicing ({ value (Offset), value (Gap), value (Hardness), value (Age) });
}

void Processor::midi (Engine& e, const juce::MidiMessage& m) {
    if (m.isNoteOn()) e.down (m.getNoteNumber(), m.getFloatVelocity());
    else if (m.isNoteOff()) e.up (m.getNoteNumber());
    else if (m.isSustainPedalOn() || m.isSustainPedalOff()) e.setPedal (m.getControllerValue() / 127.0);
    else if (m.isAllSoundOff()) e.hush();
    else if (m.isAllNotesOff() || m.isResetAllControllers()) e.allOff();
}

void Processor::obey (Engine& e, const Ask& a) {
    switch (a.what) {
        case Ask::Down: e.down ((int) a.a, a.b); break;
        case Ask::Up: e.up ((int) a.a); break;
        case Ask::Pedal: e.setPedal (a.a); break;
        case Ask::Seek: e.seek (a.a); serial++; break;
        case Ask::Play: e.play (a.a > 0.5); break;
        case Ask::Rate: e.setRate (a.a); break;
        case Ask::Tap: e.setTap ((int) a.a); break;
        case Ask::Hush: e.hush(); break;
        case Ask::Hello: e.play (false); serial = 0; break;
    }
}

void Processor::processBlock (juce::AudioBuffer<float>& audio, juce::MidiBuffer& notes) {
    juce::ScopedNoDenormals flush; const int n = audio.getNumSamples(); auto* L = audio.getWritePointer (0); auto* R = audio.getWritePointer (1);
    if (! pianos[0]) { audio.clear(); return; }
    const int want = reed() ? 1 : 0;
    if (want != playing) { // fade the old piano out over this block, start the other on the next
        auto& e = *pianos[playing]; e.render (L, R, n); audio.applyGainRamp (0, n, 1, 0); e.play (false); e.hush(); playing = want; knobs (*pianos[want], true);
        for (const auto m : notes) midi (*pianos[want], m.getMessage());
        return;
    }
    auto& e = *pianos[playing]; knobs (e, false);
    if (const juce::SpinLock::ScopedTryLockType l (loadLock); l.isLocked() && loaded) { e.load (loading); loaded = false; serial++; }
    if (! loaded) { const auto r = fifo.read (fifo.getNumReady()); r.forEach ([&] (int k) { obey (e, asks[(size_t) k]); }); }
    int at = 0;
    for (const auto m : notes) { const int to = juce::jlimit (at, n, m.samplePosition); if (to > at) e.render (L + at, R + at, to - at); at = to; midi (e, m.getMessage()); }
    if (n > at) e.render (L + at, R + at, n - at);
    if ((since += n) >= 512) { since = 0; snapshot(); }
}

void Processor::snapshot() {
    const juce::SpinLock::ScopedTryLockType l (frameLock); if (! l.isLocked()) return;
    const auto& e = *pianos[playing]; const int N = e.spec.keys;
    live[0] = (float) e.position(); live[1] = (float) e.fx.panL; live[2] = (float) e.fx.panR; live[3] = (float) e.fx.level; live[4] = (float) e.focus; live[5] = (float) serial;
    e.state (live.data() + HEAD); float* more = live.data() + HEAD + N * (MODES * 2 + 1); for (int i = 0; i < N; i++) more[i] = e.isHeld (i) ? 1.0f : 0.0f; more[N] = (float) e.pedal();
}

std::vector<std::byte> Processor::frame() {
    const int N = reed() ? reedSpec.keys : tineSpec.keys, size = HEAD + N * (MODES * 2 + 1) + N + 1; std::vector<float> f ((size_t) (size + 2 + Params));
    { const juce::SpinLock::ScopedLockType l (frameLock); std::copy_n (live.begin(), size, f.begin()); }
    f[(size_t) size] = (float) version.load(); f[(size_t) size + 1] = reed() ? 1.0f : 0.0f; for (int p = 0; p < Params; p++) f[(size_t) (size + 2 + p)] = (float) value (p);
    std::vector<std::byte> out (f.size() * 4); std::memcpy (out.data(), f.data(), out.size()); return out;
}

void Processor::ask (Ask a) { const auto w = fifo.write (1); w.forEach ([&] (int k) { asks[(size_t) k] = a; }); }

void Processor::message (const juce::var& m) {
    const auto k = m["k"].toString(); const double v = m["v"]; const juce::ScopedValueSetter<bool> mine (fromPage, true);
    if (k == "down") ask ({ Ask::Down, m["key"], v }); else if (k == "up") ask ({ Ask::Up, m["key"] }); else if (k == "pedal") ask ({ Ask::Pedal, v });
    else if (k == "seek") ask ({ Ask::Seek, m["t"] }); else if (k == "play") ask ({ Ask::Play, (bool) m["on"] ? 1.0 : 0.0 }); else if (k == "rate") ask ({ Ask::Rate, juce::jlimit (0.1, 4.0, v) }); else if (k == "tap") ask ({ Ask::Tap, juce::jlimit (0.0, 3.0, v) }); else if (k == "hush") ask ({ Ask::Hush });
    else if (k == "noise") put (Noise, v); else if (k == "knock") put (Knock, v);
    else if (k == "rig" || k == "voicing") { if (auto* o = m["r"].getDynamicObject() != nullptr ? m["r"].getDynamicObject() : m["v"].getDynamicObject()) for (auto& q : o->getProperties()) for (int p = 0; p < Noise; p++) if (q.name.toString() == RANGES[p].id && value (p) != (float) (double) q.value) put (p, q.value); }
    else if (k == "load") {
        std::vector<Event> e; if (auto* a = m["ev"].getArray()) { e.reserve ((size_t) a->size()); for (auto& q : *a) e.push_back ({ q["t"], q["kind"], q["key"], q["v"] }); }
        const juce::SpinLock::ScopedLockType l (loadLock); loading.swap (e); loaded = true;
    }
    else if (k == "hello") { // a page has opened, for one piano or the other
        const bool r = m["reed"]; if (r != reed()) { put (Instrument, r ? 1 : 0); const auto& s = r ? reedSpec : tineSpec; for (int p = 0; p < KNOBS; p++) put (p, s.fx.flat[p]); }
        ask ({ Ask::Hello });
    }
}

void Processor::getStateInformation (juce::MemoryBlock& out) { auto s = params.copyState(); s.setProperty ("width", width.load(), nullptr); s.setProperty ("height", height.load(), nullptr); if (auto x = s.createXml()) copyXmlToBinary (*x, out); }
void Processor::setStateInformation (const void* data, int size) {
    if (auto x = getXmlFromBinary (data, size); x && x->hasTagName (params.state.getType())) { auto s = juce::ValueTree::fromXml (*x); width = juce::jlimit (640, 3000, (int) s.getProperty ("width", 1180)); height = juce::jlimit (420, 2000, (int) s.getProperty ("height", 760)); params.replaceState (s); version++; }
}
juce::AudioProcessorEditor* Processor::createEditor() { return new Editor (*this); }
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new Processor(); }
