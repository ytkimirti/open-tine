#pragma once
#include "Engine.h"
#include <atomic>
#include <juce_audio_utils/juce_audio_utils.h>

class Processor : public juce::AudioProcessor, private juce::AudioProcessorValueTreeState::Listener {
public:
    /** The first eleven are the effect knobs in tine::Knob order. */
    enum Param { Offset = tine::KNOBS, Gap, Hardness, Age, Noise, Knock, Instrument, Params };
    /** What the page can ask the sound to do. Everything else it changes is a parameter. */
    struct Ask { enum What { Down, Up, Pedal, Seek, Play, Rate, Tap, Hush, Hello } what; double a = 0, b = 0; };

    Processor();
    ~Processor() override;
    void prepareToPlay (double, int) override;
    void releaseResources() override {}
    bool isBusesLayoutSupported (const BusesLayout& b) const override { return b.getMainOutputChannelSet() == juce::AudioChannelSet::stereo(); }
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }
    const juce::String getName() const override { return "Open Tine"; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    double getTailLengthSeconds() const override { return 4; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override;
    void setStateInformation (const void*, int) override;

    // From the page, on the message thread.
    void message (const juce::var&);
    /** One frame for the page: the engine's state, then the parameters. */
    std::vector<std::byte> frame();
    bool reed() const { return value (Instrument) > 0.5; }

    juce::AudioProcessorValueTreeState params;
    std::atomic<int> width { 1180 }, height { 760 };

private:
    static constexpr int HEAD = 6, EXTRA = 3;
    void parameterChanged (const juce::String&, float) override;
    double value (int p) const { return raw[(size_t) p]->load (std::memory_order_relaxed); }
    void put (int p, double v);
    void ask (Ask);
    void obey (tine::Engine&, const Ask&);
    void knobs (tine::Engine&, bool all);
    void midi (tine::Engine&, const juce::MidiMessage&);
    void snapshot();

    std::array<std::atomic<float>*, Params> raw {};
    std::array<double, Params> seen {};
    std::unique_ptr<tine::Engine> pianos[2];
    int playing = 0, since = 0, serial = 0;
    juce::AbstractFifo fifo { 1024 };
    std::array<Ask, 1024> asks;
    // A performance on its way in, and the old one on its way out to be freed off the audio thread.
    juce::SpinLock loadLock, frameLock;
    std::vector<tine::Event> loading; bool loaded = false;
    std::array<float, HEAD + tine::STATE + tine::MOST_KEYS + 1> live {};
    std::atomic<int> version { 0 };
    bool fromPage = false;
};
