# FLYSMARTGLOBAL Step 5.2 — AI Translator & Visual Travel Assistant

## Implemented foundation

- Dedicated `/ai-translator/` page linked from global traveler navigation.
- Online text translation uses the same-origin `POST /api/translate` endpoint and the existing Cloudflare Workers AI binding. Primary model: `@cf/meta/m2m100-1.2b`; the Worker has a server-side multilingual fallback. Model selection and API calls remain on the server.
- The Worker exposes its supported M2M100 language catalogue locally. It currently contains 102 language codes, including Simplified and Traditional Chinese aliases. The browser receives language names only.
- Per-IP translation throttling, input-size limits and explicit error handling are enforced by the Worker.
- Browser speech recognition and speech playback are available where supported. The Android companion has native ML Kit translation, on-device language identification, downloadable offline translation packs, speech, speaker selection and OCR integrations.
- Android offline model cleanup now checks and deletes both source and target language models for a selected translation pair.
- The online visual assistant uses the existing Cloudflare Workers AI endpoint; image processing is explicitly online. Browser OCR remains experimental and capability-dependent.
- Web document import is limited to plain-text `.txt` files. PDF/DOCX extraction and layout reconstruction are not claimed as delivered.
- A local phrasebook and on-device history/favorites are available. Browser phrasebook storage is local to the device.

## Offline boundary

- Browser JavaScript does not contain Google ML Kit on-device Translation. ML Kit translation is integrated in the native Android companion.
- Android users must download the source/target language models while online before using that language pair offline. The app checks model availability and does not claim offline translation when a required model is missing.
- On-device ML Kit speech recognition depends on Android version, device and language availability. The app reports when the offline speech model is unavailable and distinguishes the platform speech-service fallback.
- Camera/OCR and online visual understanding have different capability boundaries; the app must not label an online model call as offline processing.

## Not yet verified for release

- Physical-device acceptance for Android language-pack download/delete, airplane-mode translation, microphone permission denial, offline speech model availability, camera/OCR and TTS voice availability.
- Cross-device compatibility for the native ML Kit speech and OCR features.
- Play Store signing, release packaging and distribution.
- PDF/DOCX translation and layout reconstruction.
- Account-synced history and an admin usage/operations dashboard.

## Provider and cost controls

- **No Google Cloud Translation API is used or required by this implementation.** Do not add a Google Translation API key or another paid translation provider.
- Online website translation uses the existing Cloudflare Workers AI binding and the M2M100 model. Workers AI availability, account allowance, rate limits and any usage charges are governed by the connected Cloudflare account; do not represent it as unlimited or guaranteed free.
- Native Android ML Kit translation runs on-device after language models have been downloaded. This is distinct from calling the metered Google Cloud Translation API.
- Any proposal to add a different paid provider/API must first state the exact provider, cost, limits and reason, and requires the user's explicit approval.

## Release checks

- The Android workflow runs the Step 5.2 acceptance smoke, `gradle assembleDebug` and `testDebugUnitTest`, then uploads a debug APK for device acceptance.
- Browser smoke checks the supported language catalogue, turn-based speech translation, speaker behavior, camera lifecycle, online image assistant, oversized-image rejection and honest offline-state messaging.
- CI success and APK generation do not replace physical-device acceptance.
