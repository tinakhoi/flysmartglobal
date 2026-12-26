# FLYSMARTGLOBAL AI Translator — Android offline engine

This is the native Android companion module for the FLYSMARTGLOBAL web translator. It is deliberately separate from the Cloudflare Pages static website: a browser page cannot bundle and execute the Android ML Kit SDK.

## Implemented in this module

- Online text translation through the existing FLYSMARTGLOBAL Cloudflare Worker endpoint `/api/translate` (Cloudflare Workers AI; no Google Cloud Translation API key).
- Online visual travel assistance through the protected, rate-limited `/api/vision/assistant` Worker endpoint using Cloudflare Workers AI Moondream 3.1 for image questions, signs and travel context. Image data is size-limited and is not stored by this endpoint.
- On-device language identification for text input using ML Kit Language ID.
- On-device translation using ML Kit Translation. The user explicitly downloads the language model before offline use. The offline Translate action checks that source and target language models are already present and refuses to silently call a server when a model is missing.
- Explicit model download and deletion controls.
- ML Kit GenAI Basic Speech Recognition on Android 12+ for supported locales. Users can download the on-device speech model and then transcribe microphone input without sending audio to a server. Basic mode is available on Android 12+ for the documented locale set (including English, Spanish, Vietnamese, French, German, Italian, Japanese, Korean, Portuguese-Brazil, Russian, Thai, Turkish, Hindi, Arabic, Indonesian, Dutch, Polish and Chinese variants where supported). Unsupported device/language combinations are reported rather than silently sent to a cloud recognizer. Android 8–11 fallback uses the platform speech service with offline preference; actual offline availability depends on the device.
- Android Text-to-Speech with selection of installed voices. The app prefers a voice marked as local/offline and reports when only a network voice is available.
- Turn-taking two-way voice conversation in both modes: offline ML Kit translation or online Cloudflare Workers AI translation. Each turn listens, translates, speaks, then reverses language direction.
- On-device ML Kit OCR for Latin, Chinese, Devanagari, Japanese and Korean photos and PDF pages. The Android app can capture a photo with the device camera or select an existing image. Extracted image text can be translated with downloaded ML Kit models without Internet.
- PDF text extraction by rendering up to 10 pages locally and running on-device OCR; extracted text is not layout-preserving.
- Local TXT file reading.

## Offline model behavior

1. Connect to the Internet.
2. Choose source and target languages (or enter sample text and choose on-device detection).
3. Tap **Download offline language pack** and wait for ML Kit to confirm success.
4. Turn off Internet and tap **Translate offline**. The app checks the downloaded models and uses ML Kit locally. The translation request does not call the FSG Worker.
5. To remove a target language model, use **Delete target language pack**.

ML Kit Translation supports 50+ languages. The ML Kit Basic Speech Recognition mode supports a smaller locale list; the app reports when the selected language or device is not supported and does not claim offline voice recognition in that case. Model availability and translation quality vary by language. Models are downloaded on demand and require storage. The first download is not offline.

## Voice behavior

- Android speech recognition requests offline mode, but the platform may ignore the offline preference. Availability must be checked on each device.
- The speaker selector prioritizes local TTS voices. Users can open Android TTS voice-data settings to install offline voices. If no local voice exists for the chosen language, Android may require a network voice; the status message discloses this.
- Live conversation is turn-based, not simultaneous duplex interpretation. Use headphones to prevent the speaker output from being re-captured by the microphone.

## Current limitations before public release

- This repository does not yet contain an iOS project.
- DOCX layout-preserving translation, PDF layout reconstruction and live video OCR are not implemented in this Android module. Semantic image-scene explanation is online-only through the Cloudflare visual assistant; offline mode provides OCR plus ML Kit text translation, not offline visual reasoning.
- The APK produced by CI is an unsigned debug build for internal device acceptance. A signed release APK/AAB, package-signing keys, Play Store listing, privacy review and real-device offline acceptance are still required before public distribution.
- Browser voice and browser speech playback are separate convenience features and are not a substitute for the native offline engine.

## Build

From this directory, with JDK 17, Android SDK and Gradle 8.9 installed:

```bash
gradle assembleDebug testDebugUnitTest
```

The CI workflow uploads the debug APK as an artifact for 14 days. Test on a physical Android device with Wi-Fi used only for model download, then disable both Wi-Fi and mobile data to verify offline translation, OCR and installed local speaker voice.
