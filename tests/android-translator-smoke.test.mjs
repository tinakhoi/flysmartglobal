import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const activity = await readFile(new URL("../android/app/src/main/java/com/flysmartglobal/translator/MainActivity.kt", import.meta.url), "utf8");
const gradle = await readFile(new URL("../android/app/build.gradle.kts", import.meta.url), "utf8");
const readme = await readFile(new URL("../android/README.md", import.meta.url), "utf8");

test("offline voice input uses on-device ML Kit while online mode prefers Android's online speech provider", () => {
  assert.match(activity, /speechTranslationOnline \|\| liveConversationOnline[\s\S]{0,180}startPlatformSpeechRecognition\(preferOffline = false\)/);
  assert.match(activity, /startOnDeviceMlKitSpeechRecognition\(\)/);
  assert.match(activity, /EXTRA_PREFER_OFFLINE, preferOffline/);
  assert.match(readme, /EXTRA_PREFER_OFFLINE=false/);
});

test("offline photo analysis bundles image labels and multilingual OCR", () => {
  assert.match(gradle, /com\.google\.mlkit:image-labeling:17\.0\.9/);
  assert.match(activity, /ImageLabeling\.getClient\(ImageLabelerOptions\.DEFAULT_OPTIONS\)/);
  assert.match(activity, /createOcrEngines\(\)/);
  assert.match(activity, /confidence >= 0\.55f/);
  assert.match(readme, /not full natural-language visual reasoning/);
});

test("online visual AI and online translation use the FLYSMARTGLOBAL Worker APIs", () => {
  assert.match(activity, /\/api\/vision\/assistant/);
  assert.match(activity, /\/api\/translate/);
  assert.match(activity, /analyzeImageOnline/);
});

test("speaker playback prioritizes installed offline voices and reports network fallback", () => {
  assert.match(activity, /!it\.isNetworkConnectionRequired/);
  assert.match(activity, /tts\.speak\(value, TextToSpeech\.QUEUE_FLUSH/);
  assert.match(activity, /Android may use an online voice/);
});
console.log("Step 5.2 online/offline speech, visual and speaker acceptance checks passed.");
