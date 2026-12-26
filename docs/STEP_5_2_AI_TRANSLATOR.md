# FLYSMARTGLOBAL Step 5.2 — AI Translator & Visual Travel Assistant

## Foundation delivered in this branch
- Dedicated /ai-translator/ page linked from global traveler navigation.
- Online text translation uses same-origin POST /api/translate. API credentials remain server-side. Current Worker allow-list is EN, ES and VI.
- Browser speech playback, browser speech recognition where supported, local history/favorites.
- Camera/photo OCR attempts experimental TextDetector only where implemented; no universal OCR or Vision API claim.
- Plain-text .txt translation only, maximum 3,000 characters per request. PDF/DOCX extraction and layout preservation are not implemented.
- Bundled local phrasebook; not general-purpose offline translation.
- No identity-document upload flow.

## Offline boundary
The website does not contain Google ML Kit on-device Translation models. ML Kit Translation is a native Android/iOS SDK, not a browser JavaScript library. Real offline translation requires native app integration, language-model download/delete lifecycle, storage checks and airplane-mode tests. The UI explicitly states that this is unavailable in this web release. Speech recognition may use a browser/cloud service and is not offline.

## Not yet delivered
- More languages/provider enablement beyond EN/ES/VI.
- Native Android/iOS ML Kit and downloaded offline models.
- Reliable cross-browser OCR or Cloud Vision.
- Full speech provider integration and two-way conversation UX.
- PDF/DOCX translation and layout reconstruction.
- AI scene/sign explanation and account-synced history.
- Admin usage/cost dashboard.

## Release requirements
Keep GOOGLE_TRANSLATE_API_KEY in Worker secrets only. Test success, missing-key/503, quota/429, offline failure, limits and origin controls. Test camera/microphone permission denial and unsupported browsers. Review Google pricing, quotas, data terms and commercial rights before enabling paid services. Do not imply an official Google product or partnership.
Last code validation: the phrasebook favorite-save handler is covered by the Step 5.2 JavaScript syntax check in pull-request CI.
