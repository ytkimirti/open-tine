cmake_minimum_required(VERSION 3.22)
project(OpenTine VERSION 1.0.0 LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_OSX_DEPLOYMENT_TARGET "11.0" CACHE STRING "")
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")

# JUCE is fetched unless JUCE_DIR points at a copy of it.
if(JUCE_DIR)
  add_subdirectory(${JUCE_DIR} juce)
else()
  include(FetchContent)
  FetchContent_Declare(juce URL https://github.com/juce-framework/JUCE/archive/refs/tags/9.0.7.tar.gz)
  FetchContent_MakeAvailable(juce)
endif()

# The page is the web version, bundled by `bun tools/build.ts` and carried inside the plugin as one zip.
set(DIST ${CMAKE_CURRENT_SOURCE_DIR}/../dist)
if(NOT EXISTS ${DIST}/reed/index.html)
  message(FATAL_ERROR "Run `bun install && bun run build` first, the plugin carries the web page in dist/.")
endif()
execute_process(COMMAND ${CMAKE_COMMAND} -E tar cf ${CMAKE_CURRENT_BINARY_DIR}/page.zip --format=zip -- . WORKING_DIRECTORY ${DIST} COMMAND_ERROR_IS_FATAL ANY)

set(FORMATS VST3 Standalone)
if(APPLE)
  list(APPEND FORMATS AU)
endif()
juce_add_plugin(OpenTine
  PRODUCT_NAME "Open Tine" COMPANY_NAME "Open Tine" COMPANY_WEBSITE "https://open-tine.vercel.app" BUNDLE_ID "app.opentine.plugin"
  PLUGIN_MANUFACTURER_CODE Otin PLUGIN_CODE Tine DESCRIPTION "Tine and reed electric pianos, modelled part by part"
  FORMATS ${FORMATS} IS_SYNTH TRUE NEEDS_MIDI_INPUT TRUE NEEDS_MIDI_OUTPUT FALSE EDITOR_WANTS_KEYBOARD_FOCUS TRUE
  VST3_CATEGORIES Instrument Piano AU_MAIN_TYPE kAudioUnitType_MusicDevice NEEDS_WEBVIEW2 TRUE COPY_PLUGIN_AFTER_BUILD FALSE)
juce_add_binary_data(Page SOURCES ${CMAKE_CURRENT_BINARY_DIR}/page.zip)
target_sources(OpenTine PRIVATE src/Processor.cpp src/Editor.cpp)
target_compile_definitions(OpenTine PUBLIC JUCE_WEB_BROWSER=1 JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0)
target_link_libraries(OpenTine PRIVATE Page juce::juce_audio_utils juce::juce_gui_extra PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_lto_flags juce::juce_recommended_warning_flags)
