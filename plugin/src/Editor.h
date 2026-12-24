#pragma once
#include "Processor.h"
#include <juce_gui_extra/juce_gui_extra.h>

/** The web page, running inside the plugin. It draws, and passes on what you do; the sound is made by the Processor. */
class Editor : public juce::AudioProcessorEditor {
public:
    explicit Editor (Processor&);
    void resized() override;
    void paint (juce::Graphics&) override;
private:
    struct Page : juce::WebBrowserComponent {
        using WebBrowserComponent::WebBrowserComponent;
        bool pageAboutToLoad (const juce::String& url) override { if (url.startsWith (getResourceProviderRoot()) || url.startsWith ("about:")) return true; juce::URL (url).launchInDefaultBrowser(); return false; }
        void newWindowAttemptingToLoad (const juce::String& url) override { juce::URL (url).launchInDefaultBrowser(); }
    };
    std::optional<juce::WebBrowserComponent::Resource> resource (const juce::String& path);
    juce::WebBrowserComponent::Options options();
    Processor& p;
    juce::MemoryInputStream zipped; juce::ZipFile zip;
    std::unique_ptr<Page> page;
};
