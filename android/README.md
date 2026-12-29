# FLYSMARTGLOBAL AI Translator — Android offline engine

This is the native Android companion module for the FLYSMARTGLOBAL web translator. It is deliberately separate from the Cloudflare Pages static website: a browser page cannot bundle and execute the Android ML Kit SDK.

## Implemented in this module

- Online text translation through the existing FLYSMARTGLOBAL Cloudflare Worker endpoint `/api/translate` (Cloudflare Workers AI; no Google Cloud Translation API key).
- Online visual travel assistance through the protected, rate-limited `/api/vision/assistant` Worker endpoint using Cloudflare Workers AI Moondream 3.1 for image questions, signs and travel context. Image data is size-limited and is not stored by this endpoint.
- On-device language identification for text input using ML Kit Language ID.
- On-device translation using ML Kit Translation. The user explicitly downloads the language model before offline use. The offline Translate action checks that source and target language models are already present and refuses to silently call a server when a model is missing.
- Explicit model download and deletion controls.
- Offline speech recognition on Android 12+ uses ML Kit GenAI Basic Speech Recognition for supported locales. Users download the on-device speech model and microphone audio is not sent to a server. Android 8–11 offline mode uses the platform speech service with offline preference; actual offline availability depends on the installed service and language pack.
- Online speech mode uses Android SpeechRecognizer with EXTRA_PREFER_OFFLINE=false, then sends only recognized text to FLYSMARTGLOBAL Cloudflare AI for translation. The actual speech provider, network use and locale coverage are controlled by the Android device and may vary; this is not a guaranteed Cloudflare-hosted audio transcription service.
- Android Text-to-Speech with selection of installed voices. The app prefers a voice marked as local/offline and reports when only a network voice is available.
- Turn-taking two-way voice conversation in both modes: offline ML Kit translation or online Cloudflare Workers AI translation. Each turn listens, translates, speaks, then reverses language direction.
- On-device offline image analysis combines the bundled ML Kit image-labeling model (400+ general labels) with OCR for Latin, Chinese, Devanagari, Japanese and Korean text. It returns basic object/scene labels and detected text, not full natural-language visual reasoning. Camera and gallery photos can be processed without sending the image to a server; detected text can then be translated with downloaded ML Kit language packs.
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

- Offline speech recognition uses on-device ML Kit on Android 12+ for supported locales. On Android 8–11 it asks the Android speech provider to prefer offline mode, but the provider may ignore that preference.
- Online speech mode asks Android SpeechRecognizer to prefer online recognition with EXTRA_PREFER_OFFLINE=false. The Android provider, connection requirements and locale coverage vary by device; FLYSMARTGLOBAL does not host raw-audio transcription in this mode.
- The speaker selector prioritizes local TTS voices. Users can open Android TTS voice-data settings to install offline voices. If no local voice exists for the chosen language, Android may require a network voice; the status message discloses this.
- Live conversation is turn-based, not simultaneous duplex interpretation. Use headphones to prevent the speaker output from being re-captured by the microphone.

## Current limitations before public release

- This repository does not yet contain an iOS project.
- DOCX layout-preserving translation, PDF layout reconstruction and live video OCR are not implemented in this Android module. Semantic image-scene explanation is online-only through the Cloudflare visual assistant; offline mode provides basic ML Kit object/scene labels, OCR and downloaded ML Kit text translation, not full offline visual reasoning.
- The APK produced by CI is an unsigned debug build for internal device acceptance. A signed release APK/AAB, package-signing keys, Play Store listing, privacy review and real-device offline acceptance are still required before public distribution.
- Browser voice and browser speech playback are separate convenience features and are not a substitute for the native offline engine.

## Release acceptance checklist

The automated Android job is expected to compile the debug application and run JVM unit tests when this directory changes. A green build is a compile gate only; it does not prove offline models are available on a particular device.

Before Step 5.2 can be called production-ready, record device-level results for each item:

- [ ] Install the debug APK on a supported Android 8+ device and confirm launch, language selectors and permissions.
- [ ] Download source and target ML Kit translation models while online; verify the UI reports successful model installation.
- [ ] Disable Wi-Fi and mobile data; translate both directions and verify no request reaches `/api/translate`.
- [ ] Test offline speech recognition on Android 12+ for a supported locale; record unsupported locale/device behavior without claiming coverage.
- [ ] Test local TTS voice selection and confirm the UI discloses when Android only offers a network voice.
- [ ] Test camera and gallery OCR offline, including Latin and at least one installed non-Latin OCR model; verify images are not uploaded in offline mode.
- [ ] Test PDF extraction on a multi-page file and verify the documented 10-page limit and non-layout-preserving output.
- [ ] Re-enable network and test online translation and the protected visual-assistant endpoint; verify image-size limits and graceful quota/provider errors.
- [ ] Confirm model deletion removes the selected target pack and that offline translation then refuses to silently fall back online.

Do not mark device acceptance complete from source-code assertions or a successful APK build alone. Attach device model, Android version, tested language pairs and observed results to the release record.

## Build

From this directory, with JDK 17, Android SDK and Gradle 8.9 installed:

```bash
gradle assembleDebug testDebugUnitTest
```

The CI workflow uploads the debug APK as an artifact for 14 days. Test on a physical Android device with Wi-Fi used only for model download, then disable both Wi-Fi and mobile data to verify offline translation, OCR and installed local speaker voice.
