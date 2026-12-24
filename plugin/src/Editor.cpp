#include "Editor.h"
#include <BinaryData.h>

#if JUCE_WINDOWS
static const char* const WHY = "The picture needs Microsoft's WebView2 runtime, which is missing on this computer.\nInstall it from developer.microsoft.com/microsoft-edge/webview2 and open the plugin again.\nThe sound works without it.";
#else
static const char* const WHY = "The picture needs WebKitGTK 4.1, which is missing on this computer.\nThe sound works without it.";
#endif

Editor::Editor (Processor& q) : AudioProcessorEditor (q), p (q), zipped (BinaryData::page_zip, (size_t) BinaryData::page_zipSize, false), zip (zipped) {
    if (juce::WebBrowserComponent::areOptionsSupported (options())) { page = std::make_unique<Page> (options()); addAndMakeVisible (*page); page->goToURL (juce::WebBrowserComponent::getResourceProviderRoot() + (p.reed() ? "reed/index.html" : "index.html")); }
    const int w = p.width, h = p.height; setResizable (true, true); setResizeLimits (640, 420, 3000, 2000); setSize (w, h);
}

juce::WebBrowserComponent::Options Editor::options() {
    using O = juce::WebBrowserComponent::Options; const juce::Colour night (0xff120c10);
    return O {}
       #if JUCE_WINDOWS
        .withBackend (O::Backend::webview2)
       #endif
        .withWinWebView2Options (O::WinWebView2 {}.withUserDataFolder (juce::File::getSpecialLocation (juce::File::tempDirectory).getChildFile ("OpenTine")).withBackgroundColour (night))
        .withKeepPageLoadedWhenBrowserIsHidden().withNativeIntegrationEnabled()
        .withEventListener ("msg", [this] (juce::var m) { p.message (m); })
        .withResourceProvider ([this] (const juce::String& path) { return resource (path); });
}

std::optional<juce::WebBrowserComponent::Resource> Editor::resource (const juce::String& path) {
    auto name = path.upToFirstOccurrenceOf ("?", false, false).trimCharactersAtStart ("/"); if (name.isEmpty() || name.endsWithChar ('/')) name << "index.html";
    if (name.endsWith ("live.bin")) return juce::WebBrowserComponent::Resource { p.frame(), "application/octet-stream" };
    auto k = zip.getIndexOfFileName (name); if (k < 0) k = zip.getIndexOfFileName ("./" + name); if (k < 0) return std::nullopt;
    const std::unique_ptr<juce::InputStream> in (zip.createStreamForEntry (k)); if (! in) return std::nullopt;
    juce::MemoryBlock b; in->readIntoMemoryBlock (b); std::vector<std::byte> data (b.getSize()); std::memcpy (data.data(), b.getData(), b.getSize());
    static const std::pair<const char*, const char*> TYPES[] = { { ".html", "text/html" }, { ".js", "text/javascript" }, { ".css", "text/css" }, { ".svg", "image/svg+xml" }, { ".woff2", "font/woff2" }, { ".jpg", "image/jpeg" } };
    for (auto& [end, type] : TYPES) if (name.endsWith (end)) return juce::WebBrowserComponent::Resource { std::move (data), type };
    return juce::WebBrowserComponent::Resource { std::move (data), "application/octet-stream" };
}

void Editor::resized() { if (page) page->setBounds (getLocalBounds()); p.width = getWidth(); p.height = getHeight(); }
void Editor::paint (juce::Graphics& g) {
    g.fillAll (juce::Colour (0xff120c10)); if (page) return;
    g.setColour (juce::Colours::white); g.setFont (juce::FontOptions (16.0f)); g.drawFittedText (WHY, getLocalBounds().reduced (40), juce::Justification::centred, 5);
}
