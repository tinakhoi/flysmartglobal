# FLYSMARTGLOBAL AI Translator & Visual Travel Assistant — Acceptance Matrix

Design/product source: the FLYSMARTGLOBAL AI Translator & Visual Travel Assistant specification image supplied by the owner. The product scope follows its ten modules: Text Translator, Offline Translator, Voice Translator, Live Conversation, Camera Translator, Image & Photo Translator, Document Translator, AI Travel Assistant, Travel Phrasebook and Translation History.

| Module | Online path | Offline path | Current implementation / acceptance boundary |
|---|---|---|---|
| Text Translator | Cloudflare Workers AI M2M100 through `/api/translate` | Native Android ML Kit Translation | Online and native offline paths are implemented. Offline requires downloaded source/target models. |
| Offline Translator | Model download only | ML Kit Translation runs locally | Native Android module checks downloaded models before translating; it does not silently send offline text to the server. ML Kit supports 50+ languages, not every language in the website catalogue. |
| Voice Translator | Browser speech service or Android platform recognition fallback | ML Kit GenAI Basic Speech Recognition on Android 12+ for supported locales | Native Android requests on-device speech recognition and offers a model-download action. Android 8–11 fallback may require a device speech service/network. |
| Speaker / Text-to-Speech | Android system TTS voice | Installed local Android TTS voice | The app prefers a local voice and labels network voices. Use Android TTS voice-data settings to install local voice data. |
| Live Conversation | Online speech-to-text + Cloudflare translation + speaker | On-device ML Kit speech recognition + ML Kit translation + local speaker | Turn-taking two-way conversation reverses source/target after each spoken response. It is not simultaneous full-duplex interpretation. |
| Camera Translator | Browser camera capture and online visual assistant | Android camera capture + on-device multilingual OCR + ML Kit translation | Camera/photo OCR covers Latin, Chinese, Devanagari, Japanese and Korean models in the Android app. The browser's experimental TextDetector is not guaranteed on every browser. |
| Image & Photo Translator | Cloudflare Workers AI Moondream 3.1 visual query and sign/menu explanation | On-device OCR + downloaded ML Kit translation | Offline mode translates recognized text; semantic image understanding is online-only. |
| Document Translator | Online translation of extracted text where available | Local PDF OCR (up to 10 pages) and TXT reading, then ML Kit translation | PDF layout/tables are not reconstructed. DOCX/PPTX/XLSX parsing and layout-preserving translation are not yet implemented. |
| AI Travel Assistant | Online Moondream visual analysis; answer in selected FSG language | No offline image reasoning | Offline OCR/translation remains available. The visual model can be wrong; legal, visa, health and safety advice must be verified with official sources. |
| Travel Phrasebook | Web phrasebook | Locally available phrasebook after page assets load | Phrasebook is a fixed phrase set, not general-purpose offline translation. |
| Translation History | Browser history storage | Browser-local history on the same browser/device | History is local to the browser; it is not a cross-device synced account history. |

## Platform and release status

- Android native source lives under `android/`; CI builds an unsigned debug APK artifact for internal device acceptance.
- This repository does not yet include an iOS native project.
- A signed production APK/AAB, signing-key custody, Play Store distribution and privacy review are still required before public Android release.
- Physical-device acceptance is required: download language models on Wi-Fi, enable airplane mode, verify offline text translation, supported offline speech recognition, local TTS, camera OCR and PDF OCR.
- Browser and Android are separate execution environments. Browser APIs cannot execute the native Android ML Kit SDK.
- The Google Cloud Translation API is not used. Online text translation and visual analysis use Cloudflare Workers AI; ML Kit models run on the Android device after download.
- Cloudflare Workers AI usage is subject to the account's included allocation and current model pricing. It should not be advertised as unlimited/free.

## Privacy and safety

- Offline translation and on-device OCR do not send the text/image to the FSG Worker for inference.
- Online visual analysis sends the selected, compressed image to the FSG Worker for a single request. The endpoint applies a size limit and per-IP rate limit and does not store the image payload.
- Avoid uploading passports, payment cards, private documents or other sensitive personal information unless the user intentionally chooses to process them.
- AI output is informational and may be inaccurate. Do not treat image interpretation as official travel, visa, legal, medical or safety guidance.
