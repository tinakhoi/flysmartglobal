# FLYSMARTGLOBAL Step 5.2 — AI Translator & Visual Travel Assistant

## Foundation delivered in this branch
- Dedicated /ai-translator/ page linked from global traveler navigation.
- Online text translation uses same-origin POST /api/translate. API credentials remain server-side. The Worker loads and caches the current Google Cloud Translation language catalogue for one hour, exposes it through GET /api/translate/languages, and validates requested source/target codes against that catalogue. If the Google key is not configured or the catalogue is unavailable, the UI falls back to EN/ES/VI and clearly reports the limitation.
- Browser speech playback, browser speech recognition where supported, local history/favorites.
- Camera/photo OCR attempts experimental TextDetector only where implemented; no universal OCR or Vision API claim.
- Plain-text .txt translation only, maximum 3,000 characters per request. PDF/DOCX extraction and layout preservation are not implemented.
- Bundled local phrasebook; not general-purpose offline translation.
- No identity-document upload flow.

## Offline boundary
The website does not contain Google ML Kit on-device Translation models. ML Kit Translation is a native Android/iOS SDK, not a browser JavaScript library. Real offline translation requires native app integration, language-model download/delete lifecycle, storage checks and airplane-mode tests. The UI explicitly states that this is unavailable in this web release. Speech recognition may use a browser/cloud service and is not offline.

## Not yet delivered
- Google Cloud Translation dynamic language catalogue is now wired; actual availability depends on the configured server API key and the current Google language catalogue.
- Native Android/iOS ML Kit and downloaded offline models.
- Reliable cross-browser OCR or Cloud Vision.
- Full speech provider integration and two-way conversation UX.
- PDF/DOCX translation and layout reconstruction.
- AI scene/sign explanation and account-synced history.
- Admin usage/cost dashboard.

## Language catalogue and cost controls
Google Cloud Translation Basic v2 language names are fetched server-side; the API key never reaches the browser. The Worker caches the language list in memory for one hour per isolate, applies the existing per-IP request throttle, and checks every translation request against the supported code list. The browser receives language names only. Google Cloud pricing is metered by characters; check the current Google pricing page and billing account before enabling production usage.

## Release requirements
Keep GOOGLE_TRANSLATE_API_KEY in Worker secrets only. Test success, missing-key/503, quota/429, offline failure, limits and origin controls. Test camera/microphone permission denial and unsupported browsers. Review Google pricing, quotas, data terms and commercial rights before enabling paid services. Do not imply an official Google product or partnership.
Last code validation: the phrasebook favorite-save handler is covered by the Step 5.2 JavaScript syntax check in pull-request CI.


## Google Cloud Translation pricing reference
The online NMT API is billed by characters processed. Google's current public pricing page lists the first 500,000 characters/month as covered by a monthly $10 credit and $20 per million characters above that tier for standard NMT usage; verify the current billing SKU, region, and edition before launch. See [Google Cloud Translation pricing](https://cloud.google.com/products/translate/pricing) and [supported languages](https://docs.cloud.google.com/translate/docs/languages).
