# Step 5.1 — EN / ES / VI language and external-translation audit

**Audit date:** 2026-12-26  
**Scope:** Step 5.1 Global Visa & Immigration, pre-booking readiness, global country-law search, legal update monitor, source administration, and related search/explanation flows.  
**Implementation branch:** `feat/official-source-website-translation`  
**Pull request:** https://github.com/tinakhoi/flysmartglobal/pull/169

## 1. Required language behavior

The selected FLYSMARTGLOBAL language (English `en`, Spanish `es`, Vietnamese `vi`) must apply to:
- Search labels, placeholders, selectors, filters, helper text and validation.
- Loading, empty, partial, unavailable, error and retry states.
- Search explanations, AI assistant answers, result descriptions and trust/disclaimer text.
- Legal-monitor coverage and status labels.
- Source discovery and admin review UI.
- External informational websites opened from search results, official-source cards and partner handoffs.

Original official names, legal titles, form names, source quotations, amounts, dates, legal article numbers and source URLs must remain identifiable. Machine translation is never represented as official legal wording.

## 2. Dictionary parity audit

A source-level key audit was run against the EN/ES/VI dictionaries in the current implementation:

| Module | EN keys | ES keys | VI keys | Result |
|---|---:|---:|---:|---|
| `visa-immigration.js` | 265 | 266 | 265 | No EN keys missing in ES or VI |
| `pre-booking-visa-check.js` | 138 | 138 | 138 | Complete after adding 8 missing outcome labels |
| `global-country-law-search.js` | 42 | 42 | 42 | No EN keys missing |
| `admin-source-manager.js` | 99 | 99 | 99 | No EN keys missing |
| `legal-monitor-ui.js` | 19 | 19 | 19 | No EN keys missing |
| `flight-search.js` | 18 | 18 | 18 | No EN keys missing |

The eight previously missing pre-booking labels now have Spanish and Vietnamese equivalents: verified entry classification, visa required, visa-free, eVisa, electronic travel authorization, visa on arrival, conditional entry and transit-only.

This is a dictionary-key audit, not proof that every screen has passed visual/browser review. Automated checks now include `tests/step-5-1-language-smoke.mjs` for dictionary parity/API contracts and `tests/translation-handoff-smoke.mjs` for Google website URL handoff, EN/ES/VI target switching, original fallback, dynamic text translation and partner affiliate URL preservation.

## 3. Implemented in this change set

- `external-link-translation.js`: detects external HTTP(S) links created initially or dynamically, offers Google Translate website handoff in the currently selected EN/ES/VI language, and adds an explicit original-website link. It excludes internal links, downloads, non-HTTP schemes, `translate="no"` content and sponsored links handled by the partner dialog.
- `partner-language.js`: adds a separate translated-page action while retaining the original partner handoff and its exact affiliate URL/tracking parameters.
- `fsg-text-translation.js`: client for the server-side Google Cloud Translation endpoint; keeps original text, labels translated text visibly as machine translated, and visibly marks original text when the API is unavailable.
- `worker/src/index.js`: adds `POST /api/translate`, with server-side API-key use, EN/ES/VI target allow-list, input-size limits, request-count rate limit, no-store responses and no logging of submitted text. Health reports whether the Google key is configured.
- `visa-immigration.js`: passes the selected language to the immigration AI endpoint and sends dynamic web-search titles/descriptions through the translation client.
- `pre-booking-visa-check.js`: passes selected language to the immigration AI endpoint and completes the missing EN/ES/VI entry-outcome labels.
- `worker/src/visa-engine.js`: uses the requested language for Brave search language preference and instructs the AI to answer in the selected language; fallback, no-evidence and unavailable messages are localized. Original official names, quotations, dates, amounts and URLs are to remain as recorded.
- `global-country-law-search.js`: sends dynamic source titles through the translation client.
- `legal-monitor-ui.js`: when a reviewed update has no title/summary in the selected locale, it can translate the English fallback through the Google Cloud Translation client; original text remains stored and available as the element title.
- `index.html`: loads the shared translation clients.

## 4. Two different Google translation capabilities

### External website handoff
The external-link helper opens the Google Translate **Websites** interface with source language detection and the selected target language. This is a website-translation handoff, not a Cloud Translation API request. Google documents website translation as a feature that may not be available in all regions. A third-party site may block translation, require login, use scripts that do not translate, or fail in the Google proxy. The original website link remains available.

### In-platform search text translation
`POST /api/translate` uses the Google Cloud Translation API to translate bounded text snippets supplied by FLYSMARTGLOBAL. It does **not** fetch an arbitrary third-party URL and translate the entire website. The API key must remain a Cloudflare Worker secret; it must never be placed in browser JavaScript or committed to Git.

## 5. Configuration still required

The Google Cloud Translation integration is coded but not active until the deployment secret is configured:

1. Create/select a Google Cloud project.
2. Enable Cloud Translation API and configure billing/quota controls.
3. Create an API key restricted to the Cloud Translation API.
4. Add it as a GitHub Actions repository secret named `GOOGLE_TRANSLATE_API_KEY`; the production/staging deploy workflows sync it to the Worker secret of the same name (never as a public Pages variable or committed file).
5. Deploy the Worker and confirm `GET /api/health` reports `googleCloudTranslation: true`.
6. Test `POST /api/translate` with EN→ES, EN→VI and auto-detected source-language examples; verify 400/413/429/503 handling and that the key is not returned.

Google currently documents a monthly no-charge character allowance for Cloud Translation, but actual availability, billing setup, quotas and any overage depend on the Google Cloud account and current pricing. Do not describe the integration as active until the health check and real translation test pass.

## 6. Legal and immigration safeguards

- Original official government pages remain the authority. A machine-translated copy is only a reading aid.
- Never change a legal verification status because a translation succeeded.
- Never translate a missing/unverified rule into an affirmative visa-free result.
- Preserve the source language, source URL, jurisdiction, effective date, publication date, verification date and original legal names.
- The structured route data now accepts form language/version and per-document accepted language codes, certified-translation, notarization, legalization and apostille requirements, conditions and source URLs. Country-specific values still need human-verified population; missing fields must display NOT VERIFIED. UI localization does not prove those country-specific requirements are populated.
- Fees, appointment waits, processing estimates, forms and consular jurisdiction must have their own evidence and source; no translation process can fill missing legal evidence.

## 7. Remaining release gates

- Configure the Google Cloud secret and confirm live API health; currently this cannot be verified from source code alone.
- Run the latest GitHub Actions workflow and the matching Cloudflare Pages Preview for the latest commit.
- On Android/mobile and desktop, test dynamic external links, Google Translate website prefill, original fallback, affiliate tracking preservation, EN/ES/VI switching, search-result snippets and legal update summaries.
- Test that browser pop-up restrictions do not silently lose the translated-page action; retain the original fallback.
- Verify every Step 5.1 screen and AI explanation end-to-end. Dictionary parity alone is not acceptance.
- Complete the wider Step 5.1 data/source acceptance gates separately: global verified visa rules, application routes, consular/VAC records, accepted document-language and translation requirements, forms, fees, appointment waits, processing times and source freshness.

**Status:** language code improvements implemented on PR #169; Google Cloud API activation and full browser/production verification remain pending. Step 5.1 as a whole is not declared complete by this audit.
