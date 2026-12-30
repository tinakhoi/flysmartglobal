# FLYSMARTGLOBAL Step 5.2 — AI Translator & Visual Travel Assistant

This document describes the current implementation. The detailed release gate is
[AI_TRANSLATOR_ACCEPTANCE.md](./AI_TRANSLATOR_ACCEPTANCE.md); a green build or mocked
browser test is not a substitute for physical-device offline acceptance.

## Web translator

- The `/ai-translator/` page uses the same-origin `POST /api/translate` endpoint.
- The Cloudflare Worker uses Cloudflare Workers AI M2M100 for online text translation
  and exposes the language catalogue through `GET /api/translate/languages`.
- The current catalogue endpoint is expected to return 102 language codes. Website
  locale routing (15 site locales) and the translator's model language catalogue are
  separate capabilities.
- The browser speech recognition and speech synthesis APIs are device/browser services.
  They may require Internet, installed voices or microphone permission; they are not
  represented as guaranteed offline capabilities.
- Browser live conversation is online and turn-based. Camera/image questions use the
  protected `POST /api/vision/assistant` endpoint; online visual reasoning requires
  Internet and is subject to Worker quota and rate limits.
- Browser photo capture and text recognition are capability-dependent. The browser
  does not bundle native Android ML Kit models.

## Native Android companion

The `android/` project contains the on-device implementation:

- ML Kit text translation after explicit source/target model downloads. Offline
  translation checks both models and does not silently fall back to the Worker.
- On-device language identification.
- Offline speech recognition using ML Kit GenAI Basic Speech Recognition on Android
  12+ for supported locales after model availability. Older Android versions rely on
  the platform speech provider's offline preference and cannot guarantee it.
- Android Text-to-Speech with local-voice preference and disclosure when a network
  voice is used.
- Turn-based two-way voice conversation; this is not simultaneous full-duplex
  interpretation.
- On-device image labels and multilingual OCR for Latin, Chinese, Devanagari,
  Japanese and Korean. Offline image understanding is limited to labels and detected
  text; free-form visual reasoning is online-only.
- Local PDF OCR up to 10 pages and TXT reading. PDF layout reconstruction and
  DOCX/PPTX/XLSX parsing are not implemented.

## Security, privacy and cost boundaries

- Translation credentials stay in Worker secrets; no Google Cloud Translation API is
  used by the current implementation.
- Offline ML Kit translation and OCR execute on-device after model downloads.
- Online translation and visual inference require Internet and remain subject to the
  Cloudflare Workers AI account allocation, model availability and rate limits. Do
  not describe the service as unlimited or guaranteed free.
- Online visual analysis sends the selected compressed image to the Worker. Avoid
  uploading passports, payment cards or private documents unless the traveler
  intentionally chooses to process them.
- AI output is informational and may be inaccurate. It is not legal, visa, medical or
  safety approval.

## CI and release status

- CI builds an unsigned Android debug APK and runs source/build checks.
- The web Playwright smoke uses mocked browser speech, translation and visual-AI
  responses. It validates UI integration and error handling, not provider quality or
  offline execution.
- A successful APK build proves compilation only. It does not prove ML Kit models
  download or run on a particular phone.
- Physical Android acceptance remains mandatory: install the APK, download models
  while online, enable airplane mode, then test offline text translation, supported
  speech recognition, local TTS, camera/gallery OCR and PDF OCR. Record device model,
  Android version, language pairs and results.
- A signed release APK/AAB, signing-key custody, privacy review and store release
  process are still outstanding. No iOS native project is included.

Do not mark Step 5.2 production-ready until the physical-device checklist in
[AI_TRANSLATOR_ACCEPTANCE.md](./AI_TRANSLATOR_ACCEPTANCE.md) is completed and recorded.
