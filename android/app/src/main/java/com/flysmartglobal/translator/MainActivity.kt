package com.flysmartglobal.translator

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import android.view.View
import android.view.ViewGroup
import android.widget.*
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.common.audio.AudioSource
import com.google.mlkit.genai.speechrecognition.SpeechRecognition
import com.google.mlkit.genai.speechrecognition.SpeechRecognizer as MlKitSpeechRecognizer
import com.google.mlkit.genai.speechrecognition.SpeechRecognizerOptions
import com.google.mlkit.genai.speechrecognition.SpeechRecognizerResponse
import com.google.mlkit.genai.speechrecognition.speechRecognizerOptions
import com.google.mlkit.genai.speechrecognition.speechRecognizerRequest
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.launch
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.TranslateRemoteModel
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import com.google.mlkit.nl.languageid.LanguageIdentification
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import com.google.mlkit.vision.text.devanagari.DevanagariTextRecognizerOptions
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import com.google.mlkit.vision.label.ImageLabeling
import com.google.mlkit.vision.label.ImageLabeler
import com.google.mlkit.vision.label.defaults.ImageLabelerOptions
import org.json.JSONObject
import android.util.Base64
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors

class MainActivity : Activity(), TextToSpeech.OnInitListener {
    private val workerUrl = "https://flysmartglobal-api.tinakhoi0303.workers.dev/api/translate"
    private val executor = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private lateinit var source: Spinner
    private lateinit var target: Spinner
    private lateinit var input: EditText
    private lateinit var output: TextView
    private lateinit var status: TextView
    private lateinit var translateButton: Button
    private lateinit var listenButton: Button
    private lateinit var speakButton: Button
    private lateinit var downloadButton: Button
    private lateinit var deleteButton: Button
    private lateinit var tts: TextToSpeech
    private var ttsReady = false
    private var recognizer: SpeechRecognizer? = null
    private var liveConversation = false
    private var liveConversationOnline = false
    private var speechTranslationOnline = false
    private var selectedImageUri: Uri? = null
    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var mlKitSpeechRecognizer: MlKitSpeechRecognizer? = null
    private var mlKitSpeechJob: Job? = null
    private lateinit var speakerVoice: Spinner
    private val languages by lazy {
        TranslateLanguage.getAllLanguages().sorted().map { code ->
            Language(code, Locale(code).getDisplayName(Locale.ENGLISH).replaceFirstChar { it.uppercase() })
        }
    }
    private data class Language(val code: String, val label: String)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        tts = TextToSpeech(this, this)
        buildUi()
        target.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onNothingSelected(parent: android.widget.AdapterView<*>?) {}
            override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, position: Int, id: Long) { refreshSpeakerVoices() }
        }
    }

    private fun buildUi() {
        val scroll = ScrollView(this)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(18), dp(18), dp(28))
            setBackgroundColor(Color.rgb(244, 248, 253))
        }
        scroll.addView(root)
        setContentView(scroll)

        val hero = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(20), dp(18), dp(20))
            background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.rgb(7, 35, 79), Color.rgb(21, 112, 221))).apply { cornerRadius = dp(22).toFloat() }
        }
        hero.addView(text("✈ FLYSMARTGLOBAL", 23, Color.WHITE, true))
        hero.addView(text("AI Translator & Visual Travel Assistant", 17, Color.WHITE, true))
        hero.addView(text("Your world. Every language. One travel assistant.", 13, Color.rgb(225, 239, 255), false))
        root.addView(hero, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(12) })
        root.addView(text("ONLINE + ON-DEVICE TRANSLATION", 12, Color.rgb(23, 105, 224), true))

        source = spinner()
        target = spinner()
        val sourceItems = listOf(Language("auto", "Detect language (on device)")) + languages
        setSpinner(source, sourceItems, "en")
        setSpinner(target, languages, "es")
        root.addView(label("Translate from"))
        root.addView(source)
        root.addView(label("Translate to"))
        root.addView(target)

        input = EditText(this).apply {
            hint = "Enter or speak text…"
            minLines = 4
            gravity = android.view.Gravity.TOP
            setPadding(dp(12), dp(12), dp(12), dp(12))
            background = roundedSurface(Color.WHITE, Color.rgb(218, 229, 243))
        }
        root.addView(input, matchWrap())
        output = text("Your translation appears here.", 16, Color.rgb(23, 36, 58), false)
        output.setPadding(dp(12), dp(12), dp(12), dp(12))
        output.background = roundedSurface(Color.WHITE, Color.rgb(218, 229, 243))
        root.addView(label("Translation"))
        root.addView(output, matchWrap())

        status = text("Ready. Download language packs once to translate offline.", 13, Color.rgb(65, 81, 105), false)
        status.setPadding(dp(12), dp(12), dp(12), dp(12))
        status.background = roundedSurface(Color.rgb(231, 241, 253), Color.rgb(203, 222, 245))
        root.addView(status)

        translateButton = button("Translate online") { translateOnline() }
        root.addView(translateButton)
        root.addView(button("Translate offline") { translateOffline() })
        downloadButton = button("Download offline language pack") { downloadOfflinePack() }
        root.addView(downloadButton)
        deleteButton = button("Delete target language pack") { deleteOfflinePack() }
        root.addView(deleteButton)

        root.addView(label("Voice translator"))
        root.addView(button("Download offline speech model (Android 12+)") { downloadOfflineSpeechModel() })
        root.addView(button("🎙 Listen / translate offline") { liveConversation = false; liveConversationOnline = false; speechTranslationOnline = false; startListening() }.also { listenButton = it })
        root.addView(button("Listen & translate online (Android speech service)") { liveConversation = false; liveConversationOnline = false; speechTranslationOnline = true; startListening() })
        root.addView(button("Start live two-way offline conversation") { liveConversation = true; liveConversationOnline = false; speechTranslationOnline = false; startListening() })
        root.addView(button("Start live two-way online conversation") { liveConversation = true; liveConversationOnline = true; speechTranslationOnline = false; startListening() })
        root.addView(label("Speaker voice"))
        speakerVoice = spinner()
        root.addView(speakerVoice)
        root.addView(button("Install / manage offline speaker voices") { startActivity(Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)) })
        root.addView(button("🔊 Speak translation") { speakTranslation() }.also { speakButton = it })
        root.addView(button("Stop speaker / listening") { liveConversation = false; stopAudio() })

        root.addView(label("Camera / image translator"))
        root.addView(button("Take photo with camera") { captureImage() })
        root.addView(button("Choose photo and analyze offline (labels + OCR)") { chooseImage() })
        root.addView(button("Explain photo with AI (online)") { analyzeImageOnline() })
        root.addView(button("Choose text file (.txt)") { chooseTextFile() })
        root.addView(button("Clear") {
            input.setText("")
            output.text = ""
            updateStatus("Cleared.")
        })
        root.addView(text(
            "Offline photo analysis uses a bundled on-device image-labeling model plus multilingual OCR; it provides object/scene labels and detected text, not free-form visual reasoning. Online photo explanation uses FLYSMARTGLOBAL visual AI. Offline translation uses downloaded ML Kit language packs. On Android 12+, offline speech recognition uses the on-device ML Kit model. Online speech mode uses the Android system recognition service with online preferred; its provider, network requirement and language coverage depend on the device. Speaker playback uses an installed local TTS voice when available, otherwise the Android engine may use a network voice.",
            12, Color.GRAY, false
        ))
    }

    private fun translateOnline(speakWhenDone: Boolean = false) {
        val textValue = input.text.toString().trim()
        if (textValue.isEmpty()) return updateStatus("Enter text first.")
        resolveSource(textValue) { sourceCode ->
            val targetCode = selectedTarget()
            if (sourceCode == targetCode) return@resolveSource updateStatus("Choose two different languages.")
            translateButton.isEnabled = false
            updateStatus("Translating online through FLYSMARTGLOBAL AI…")
            executor.execute {
                try {
                    val connection = URL(workerUrl).openConnection() as HttpURLConnection
                    connection.requestMethod = "POST"
                    connection.connectTimeout = 15000
                    connection.readTimeout = 30000
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", "application/json")
                    connection.setRequestProperty("Accept", "application/json")
                    val payload = JSONObject()
                        .put("texts", org.json.JSONArray().put(textValue))
                        .put("sourceLanguage", sourceCode)
                        .put("targetLanguage", targetCode)
                    connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
                    val raw = (if (connection.responseCode in 200..299) connection.inputStream else connection.errorStream)
                        .bufferedReader().use { it.readText() }
                    val json = JSONObject(raw)
                    if (connection.responseCode !in 200..299 || !json.optBoolean("ok")) {
                        throw IllegalStateException(json.optString("error", "Online translation unavailable."))
                    }
                    val translated = json.getJSONArray("translations").getJSONObject(0).getString("text")
                    main.post {
                        output.text = translated
                        translateButton.isEnabled = true
                        updateStatus("Online translation complete. Check important travel instructions.")
                        if (speakWhenDone) speakTranslation()
                    }
                    connection.disconnect()
                } catch (error: Exception) {
                    main.post {
                        translateButton.isEnabled = true
                        if (liveConversation) liveConversation = false
                        updateStatus("Online translation failed: ${error.message}")
                    }
                }
            }
        }
    }

    private fun translateOffline(speakWhenDone: Boolean = false) {
        val textValue = input.text.toString().trim()
        if (textValue.isEmpty()) return updateStatus("Enter text first.")
        resolveSource(textValue) { sourceCode ->
            if (sourceCode == selectedTarget()) return@resolveSource updateStatus("Choose two different languages.")
            val remote = TranslateRemoteModel.Builder(selectedTarget()).build()
            updateStatus("Checking the downloaded offline model…")
            val manager = RemoteModelManager.getInstance()
            val sourceModel = TranslateRemoteModel.Builder(sourceCode).build()
            manager.isModelDownloaded(remote).addOnSuccessListener { targetReady ->
                if (!targetReady) return@addOnSuccessListener updateStatus("Target language pack is missing. Download it while online first.")
                manager.isModelDownloaded(sourceModel).addOnSuccessListener { sourceReady ->
                    if (!sourceReady) updateStatus("Source language pack is missing. Download the selected language pair while online first.")
                    else runOfflineTranslation(textValue, sourceCode, selectedTarget(), speakWhenDone)
                }.addOnFailureListener { updateStatus("Cannot check source model: ${it.message}") }
            }.addOnFailureListener { updateStatus("Cannot check target model: ${it.message}") }
        }
    }

    private fun downloadOfflinePack() {
        val textValue = input.text.toString().trim()
        val targetCode = selectedTarget()
        if (selectedSource() == "auto" && textValue.isBlank()) return updateStatus("Enter a sample sentence so the on-device language detector can identify the source language, or select it manually.")
        resolveSource(textValue.ifBlank { "Sample translation text" }) { sourceCode ->
            if (sourceCode == targetCode) return@resolveSource updateStatus("Choose two different languages.")
            val options = TranslatorOptions.Builder().setSourceLanguage(sourceCode).setTargetLanguage(targetCode).build()
            val translator = Translation.getClient(options)
            updateStatus("Downloading ML Kit language models for $sourceCode → $targetCode. Internet is required for first download…")
            downloadButton.isEnabled = false
            translator.downloadModelIfNeeded(DownloadConditions.Builder().build())
                .addOnSuccessListener {
                    downloadButton.isEnabled = true
                    translator.close()
                    updateStatus("Offline language models downloaded for $sourceCode → $targetCode. Translation can now run on this device without Internet.")
                }
                .addOnFailureListener {
                    downloadButton.isEnabled = true
                    translator.close()
                    updateStatus("Language pack download failed: ${it.message}")
                }
        }
    }

    private fun deleteOfflinePack() {
        val model = TranslateRemoteModel.Builder(selectedTarget()).build()
        updateStatus("Deleting offline model…")
        RemoteModelManager.getInstance().deleteDownloadedModel(model)
            .addOnSuccessListener { updateStatus("Offline pack deleted from this device.") }
            .addOnFailureListener { updateStatus("Could not delete model: ${it.message}") }
    }

    private fun runOfflineTranslation(textValue: String, sourceCode: String, targetCode: String, speakWhenDone: Boolean = false) {
        val options = TranslatorOptions.Builder().setSourceLanguage(sourceCode).setTargetLanguage(targetCode).build()
        val translator: Translator = Translation.getClient(options)
        updateStatus("Translating on this device. No text is sent to the server…")
        translator.translate(textValue)
            .addOnSuccessListener {
                output.text = it
                updateStatus("Offline translation complete on this device.")
                translator.close()
                if (speakWhenDone) speakTranslation()
            }
            .addOnFailureListener {
                updateStatus("Offline translation failed: ${it.message}")
                translator.close()
                if (liveConversation) liveConversation = false
            }
    }

    private fun resolveSource(textValue: String, done: (String) -> Unit) {
        if (selectedSource() != "auto") return done(selectedSource())
        updateStatus("Detecting source language on device…")
        LanguageIdentification.getClient().identifyLanguage(textValue)
            .addOnSuccessListener { tag ->
                val code = TranslateLanguage.fromLanguageTag(tag)
                if (tag == "und" || code == null) updateStatus("Could not identify a supported source language. Select it manually.")
                else {
                    selectLanguage(source, code)
                    done(code)
                }
            }
            .addOnFailureListener { updateStatus("Language detection failed: ${it.message}") }
    }

    private fun startListening() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 501)
            return
        }
        stopListening()
        if (speechTranslationOnline || liveConversationOnline) {
            startPlatformSpeechRecognition(preferOffline = false)
            return
        }
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
            startOnDeviceMlKitSpeechRecognition()
            return
        }
        startPlatformSpeechRecognition(preferOffline = true)
    }

    private fun speechLocale(code: String): Locale {
        val tag = when (code) {
            "en" -> "en-US"; "es" -> "es-ES"; "vi" -> "vi-VN"; "fr" -> "fr-FR"
            "de" -> "de-DE"; "it" -> "it-IT"; "pt" -> "pt-BR"; "ja" -> "ja-JP"
            "ko" -> "ko-KR"; "zh" -> "cmn-Hans-CN"; "ar" -> "ar-SA"; "hi" -> "hi-IN"
            "id" -> "id-ID"; "nl" -> "nl-NL"; "pl" -> "pl-PL"; "ru" -> "ru-RU"
            "th" -> "th-TH"; "tr" -> "tr-TR"; "sv" -> "sv-SE"; "da" -> "da-DK"
            else -> if (code == "auto") Locale.getDefault().toLanguageTag() else code
        }
        return Locale.forLanguageTag(tag)
    }

    private fun createMlKitSpeechRecognizer(): MlKitSpeechRecognizer {
        val locale = speechLocale(selectedSource())
        val options = speechRecognizerOptions {
            this.locale = locale
            preferredMode = SpeechRecognizerOptions.Mode.MODE_BASIC
        }
        return SpeechRecognition.getClient(options)
    }

    private fun downloadOfflineSpeechModel() {
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.S) {
            return updateStatus("On-device ML Kit speech recognition requires Android 12 or later. This device can use the platform speech service, which may need Internet.")
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 501)
            return
        }
        mlKitSpeechRecognizer?.close()
        mlKitSpeechRecognizer = createMlKitSpeechRecognizer()
        appScope.launch {
            try {
                val engine = mlKitSpeechRecognizer ?: return@launch
                when (engine.checkStatus()) {
                    FeatureStatus.AVAILABLE -> updateStatus("Offline speech model is ready for ${speechLocale(selectedSource()).displayName}.")
                    FeatureStatus.DOWNLOADABLE -> {
                        updateStatus("Downloading on-device speech model. Internet is required for first download…")
                        engine.download().collect { download ->
                            when (download) {
                                is DownloadStatus.DownloadStarted -> updateStatus("Offline speech model download started…")
                                is DownloadStatus.DownloadProgress -> updateStatus("Downloading offline speech model…")
                                is DownloadStatus.DownloadCompleted -> updateStatus("Offline speech model downloaded. Speech recognition can now run on this device.")
                                is DownloadStatus.DownloadFailed -> updateStatus("Offline speech model download failed: ${download.e.message}")
                            }
                        }
                    }
                    FeatureStatus.DOWNLOADING -> updateStatus("Offline speech model is already downloading. Wait and try again.")
                    else -> updateStatus("On-device speech recognition is unavailable for this device or language. Try a supported language.")
                }
            } catch (error: Exception) {
                updateStatus("Offline speech model setup failed: ${error.message}")
            }
        }
    }

    private fun startOnDeviceMlKitSpeechRecognition() {
        mlKitSpeechRecognizer?.close()
        mlKitSpeechRecognizer = createMlKitSpeechRecognizer()
        appScope.launch {
            try {
                val engine = mlKitSpeechRecognizer ?: return@launch
                val statusCode = engine.checkStatus()
                if (statusCode != FeatureStatus.AVAILABLE) {
                    liveConversation = false
                    updateStatus(if (statusCode == FeatureStatus.DOWNLOADABLE || statusCode == FeatureStatus.DOWNLOADING)
                        "Offline speech model is not ready. Connect once and tap Download offline speech model."
                    else "Offline speech recognition is unavailable for this device or language.")
                    return@launch
                }
                updateStatus("Listening on this device without sending audio to a server…")
                val request = speechRecognizerRequest { audioSource = AudioSource.fromMic() }
                mlKitSpeechJob = launch {
                    engine.startRecognition(request).collect { response ->
                        when (response) {
                            is SpeechRecognizerResponse.PartialTextResponse -> {
                                input.setText(response.text)
                                updateStatus("Listening on device…")
                            }
                            is SpeechRecognizerResponse.FinalTextResponse -> {
                                input.setText(response.text)
                                when {
                            liveConversationOnline -> translateOnline(true)
                            speechTranslationOnline -> translateOnline(false)
                            else -> translateOffline(liveConversation)
                        }
                            }
                            is SpeechRecognizerResponse.CompletedResponse -> {
                                if (liveConversation) updateStatus("Preparing the translated reply…")
                            }
                            is SpeechRecognizerResponse.ErrorResponse -> {
                                liveConversation = false
                                updateStatus("On-device speech recognition failed: ${response.e.message}")
                            }
                            else -> {}
                        }
                    }
                }
            } catch (error: Exception) {
                liveConversation = false
                updateStatus("On-device speech recognition failed: ${error.message}")
            }
        }
    }

    private fun startPlatformSpeechRecognition(preferOffline: Boolean) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) return updateStatus("No Android speech recognition service is installed.")
        recognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) { updateStatus(if (preferOffline) "Listening with Android speech service (offline preferred)…" else "Listening with Android speech service (online preferred; internet/provider support required)…") }
                override fun onBeginningOfSpeech() { updateStatus("Speech detected…") }
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() { updateStatus("Processing speech…") }
                override fun onError(error: Int) { liveConversation = false; liveConversationOnline = false; speechTranslationOnline = false; updateStatus(if (preferOffline) "Speech recognition error: $error. Check that this language pack is installed for offline use." else "Online speech service error: $error. Check Internet access and the Android speech provider for this language.") }
                override fun onResults(results: Bundle?) {
                    val spoken = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                    if (spoken.isNotBlank()) {
                        input.setText(spoken)
                        when {
                            liveConversationOnline -> translateOnline(true)
                            speechTranslationOnline -> translateOnline(false)
                            else -> translateOffline(liveConversation)
                        }
                    } else updateStatus("No speech was recognized.")
                }
                override fun onPartialResults(partialResults: Bundle?) {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, speechLocale(selectedSource()).toLanguageTag())
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, preferOffline)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
        }
        recognizer?.startListening(intent)
    }

    private fun speakTranslation() {
        val value = output.text?.toString().orEmpty()
        if (value.isBlank() || value == "Your translation appears here.") return updateStatus("Translate some text first.")
        if (!ttsReady) return updateStatus("Text-to-speech is still initializing.")
        val locale = Locale.forLanguageTag(selectedTarget())
        val available = tts.setLanguage(locale)
        if (available == TextToSpeech.LANG_MISSING_DATA || available == TextToSpeech.LANG_NOT_SUPPORTED) {
            return updateStatus("No TTS voice for ${locale.displayName}. Install a voice in Android text-to-speech settings.")
        }
        val voices = (speakerVoice.tag as? List<Voice>).orEmpty()
        val selectedVoice = voices.getOrNull(speakerVoice.selectedItemPosition)
        val offlineVoice = selectedVoice?.takeIf { !it.isNetworkConnectionRequired }
            ?: tts.voices?.filter { it.locale.language == locale.language && !it.isNetworkConnectionRequired }?.sortedByDescending { it.quality }?.firstOrNull()
        if (offlineVoice != null) {
            tts.voice = offlineVoice
            updateStatus("Speaking with an on-device voice.")
        } else {
            updateStatus("No offline voice found for this language. Android may use an online voice.")
        }
        tts.speak(value, TextToSpeech.QUEUE_FLUSH, null, "fsg-translation")
    }

    private fun stopAudio() {
        stopListening()
        if (ttsReady) tts.stop()
        liveConversation = false
        liveConversationOnline = false
        speechTranslationOnline = false
        updateStatus("Audio stopped.")
    }

    private fun stopListening() {
        recognizer?.stopListening()
        recognizer?.destroy()
        recognizer = null
        mlKitSpeechJob?.cancel()
        mlKitSpeechJob = null
        mlKitSpeechRecognizer?.let { engine -> appScope.launch { try { engine.stopRecognition() } catch (_: Exception) {} } }
    }

    private fun captureImage() {
        val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
        if (intent.resolveActivity(packageManager) == null) return updateStatus("No camera app is available on this device.")
        startActivityForResult(intent, 603)
    }

    private fun chooseImage() {
        val intent = Intent(Intent.ACTION_GET_CONTENT).apply { type = "image/*" }
        startActivityForResult(Intent.createChooser(intent, "Choose travel sign or menu photo"), 601)
    }

    private fun chooseTextFile() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("text/plain", "application/pdf"))
            addCategory(Intent.CATEGORY_OPENABLE)
        }
        startActivityForResult(intent, 602)
    }

    @Deprecated("Deprecated in Android API but supported for compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (resultCode != RESULT_OK || data == null) return
        when (requestCode) {
            601 -> data.data?.let { runOcr(it) }
            602 -> data.data?.let { readTextFile(it) }
            603 -> {
                val bitmap = data.extras?.get("data") as? Bitmap ?: return updateStatus("Camera did not return an image.")
                try {
                    val file = File(cacheDir, "fsg-camera-${System.currentTimeMillis()}.jpg")
                    file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 90, it) }
                    runOcr(Uri.fromFile(file))
                } catch (error: Exception) {
                    updateStatus("Cannot save camera image: ${error.message}")
                } finally { bitmap.recycle() }
            }
        }
    }

    private fun createOcrEngines(): List<TextRecognizer> = listOf(
        TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS),
        TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build()),
        TextRecognition.getClient(DevanagariTextRecognizerOptions.Builder().build()),
        TextRecognition.getClient(JapaneseTextRecognizerOptions.Builder().build()),
        TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
    )

    private fun bestOcrResult(image: InputImage, engines: List<TextRecognizer>): String {
        return engines.mapNotNull { engine ->
            try { Tasks.await(engine.process(image)).text.takeIf { it.isNotBlank() } } catch (_: Exception) { null }
        }.maxByOrNull { it.length }.orEmpty()
    }

    private fun runOcr(uri: Uri) {
        selectedImageUri?.takeIf { it.scheme == "file" }?.path?.let { File(it).delete() }
        selectedImageUri = uri
        updateStatus("Analyzing image labels and recognizing multilingual text on this device…")
        executor.execute {
            var engines: List<TextRecognizer> = emptyList()
            var imageLabeler: ImageLabeler? = null
            try {
                val image = InputImage.fromFilePath(this, uri)
                val labels = try {
                    imageLabeler = ImageLabeling.getClient(ImageLabelerOptions.DEFAULT_OPTIONS)
                    Tasks.await(imageLabeler.process(image))
                        .filter { it.confidence >= 0.55f }
                        .sortedByDescending { it.confidence }
                        .take(8)
                        .joinToString(", ") { it.text }
                } catch (_: Exception) { "" }
                engines = createOcrEngines()
                val recognized = bestOcrResult(image, engines)
                main.post {
                    input.setText(recognized)
                    output.text = buildString {
                        if (labels.isNotBlank()) append("Offline scene/object labels (English): ").append(labels)
                        if (recognized.isNotBlank()) {
                            if (isNotEmpty()) append("\n\n")
                            append("Text detected in the image:\n").append(recognized)
                        }
                        if (isEmpty()) append("No objects or readable text were confidently recognized.")
                    }
                    updateStatus("On-device image labels and multilingual OCR complete. Translate the detected text with a downloaded offline pack or online AI.")
                }
            } catch (error: Exception) {
                main.post { updateStatus("On-device image analysis failed: ${error.message}") }
            } finally {
                engines.forEach { try { it.close() } catch (_: Exception) {} }
                try { imageLabeler?.close() } catch (_: Exception) {}
            }
        }
    }

    private fun analyzeImageOnline() {
        val uri = selectedImageUri ?: return updateStatus("Choose a photo first.")
        if (!isNetworkAvailable()) return updateStatus("Visual AI analysis requires Internet. On-device OCR and downloaded translation models still work offline.")
        updateStatus("Preparing a resized photo for the online visual assistant…")
        executor.execute {
            try {
                val original = contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
                    ?: throw IllegalStateException("Cannot decode selected photo.")
                val scale = minOf(1.0f, 1280f / maxOf(original.width, original.height))
                val width = (original.width * scale).toInt().coerceAtLeast(1)
                val height = (original.height * scale).toInt().coerceAtLeast(1)
                val resized = if (width != original.width || height != original.height) Bitmap.createScaledBitmap(original, width, height, true) else original
                val bytes = ByteArrayOutputStream()
                resized.compress(Bitmap.CompressFormat.JPEG, 82, bytes)
                if (resized !== original) resized.recycle()
                original.recycle()
                val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
                if (dataUrl.length > 4200000) throw IllegalStateException("Compressed photo is still too large. Choose a smaller image.")
                val connection = URL(workerUrl.replace("/api/translate", "/api/vision/assistant")).openConnection() as HttpURLConnection
                connection.requestMethod = "POST"
                connection.connectTimeout = 15000
                connection.readTimeout = 45000
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setRequestProperty("Accept", "application/json")
                val payload = JSONObject().put("image", dataUrl).put("language", selectedTarget())
                    .put("question", "Read and translate visible travel text, explain the sign, menu or scene, and state uncertainty.")
                connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
                val raw = (if (connection.responseCode in 200..299) connection.inputStream else connection.errorStream)
                    .bufferedReader().use { it.readText() }
                val json = JSONObject(raw)
                if (connection.responseCode !in 200..299 || !json.optBoolean("ok")) throw IllegalStateException(json.optString("error", "Visual assistant unavailable."))
                val answer = json.optString("answer")
                main.post {
                    output.text = answer
                    updateStatus("Online visual assistant complete. Verify important travel information with official sources.")
                }
                connection.disconnect()
            } catch (error: Exception) {
                main.post { updateStatus("Online visual assistant failed: ${error.message}") }
            }
        }
    }

    private fun isNetworkAvailable(): Boolean {
        val manager = getSystemService(CONNECTIVITY_SERVICE) as android.net.ConnectivityManager
        val network = manager.activeNetwork ?: return false
        val capabilities = manager.getNetworkCapabilities(network) ?: return false
        return capabilities.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun readTextFile(uri: Uri) {
        if (contentResolver.getType(uri) == "application/pdf" || uri.toString().lowercase().endsWith(".pdf")) {
            readPdfWithOnDeviceOcr(uri)
            return
        }
        if (contentResolver.getType(uri)?.startsWith("text/") != true) return updateStatus("This file type is not supported. Choose a .txt or PDF file.")
        try {
            val value = contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (value.length > 12000) return updateStatus("Text file exceeds 12,000 characters. Split it into smaller files.")
            input.setText(value)
            updateStatus("Text file loaded locally. Translate it online or offline.")
        } catch (error: Exception) {
            updateStatus("Cannot read file: ${error.message}")
        }
    }

    private fun readPdfWithOnDeviceOcr(uri: Uri) {
        updateStatus("Reading PDF locally with on-device OCR. Maximum 10 pages…")
        executor.execute {
            var descriptor: ParcelFileDescriptor? = null
            var renderer: PdfRenderer? = null
            var engines: List<TextRecognizer> = emptyList()
            try {
                descriptor = contentResolver.openFileDescriptor(uri, "r") ?: throw IllegalStateException("Cannot open PDF.")
                renderer = PdfRenderer(descriptor)
                if (renderer.pageCount > 10) throw IllegalStateException("PDF has ${renderer.pageCount} pages. Limit is 10 pages per file.")
                engines = createOcrEngines()
                val extracted = StringBuilder()
                for (index in 0 until renderer.pageCount) {
                    val page = renderer.openPage(index)
                    val scale = minOf(1.0f, 1800f / maxOf(page.width, page.height))
                    val width = (page.width * scale).toInt().coerceAtLeast(1)
                    val height = (page.height * scale).toInt().coerceAtLeast(1)
                    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                    try {
                        page.render(bitmap, Rect(0, 0, width, height), null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        val recognized = bestOcrResult(InputImage.fromBitmap(bitmap, 0), engines)
                        extracted.append("\n\nPage ${index + 1}\n").append(recognized)
                    } finally {
                        bitmap.recycle()
                        page.close()
                    }
                    if (extracted.length > 12000) throw IllegalStateException("Extracted PDF text exceeds 12,000 characters. Split the PDF into smaller files.")
                }
                val value = extracted.toString().trim()
                main.post {
                    input.setText(value)
                    updateStatus(if (value.isBlank()) "No readable text found in this PDF." else "PDF text extracted locally on this device. Layout, tables and original formatting are not preserved. Translate online or offline.")
                }
            } catch (error: Exception) {
                main.post { updateStatus("PDF OCR failed: ${error.message}") }
            } finally {
                engines.forEach { try { it.close() } catch (_: Exception) {} }
                try { renderer?.close() } catch (_: Exception) {}
                try { descriptor?.close() } catch (_: Exception) {}
            }
        }
    }

    private fun selectedSource(): String = languageCode(source)
    private fun selectedTarget(): String = languageCode(target)

    private fun setSpinner(spinner: Spinner, items: List<Language>, selected: String) {
        val adapter = ArrayAdapter(this, android.R.layout.simple_spinner_item, items.map { it.label })
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
        spinner.adapter = adapter
        spinner.setSelection(items.indexOfFirst { it.code == selected }.coerceAtLeast(0))
        // Store language code separately to avoid depending on translated display labels.
        spinner.tag = items
    }

    private fun languageCode(spinner: Spinner): String {
        val items = spinner.tag as? List<Language> ?: return "en"
        return items.getOrNull(spinner.selectedItemPosition)?.code ?: "en"
    }

    private fun selectLanguage(spinner: Spinner, code: String) {
        val items = spinner.tag as? List<Language> ?: return
        val index = items.indexOfFirst { it.code == code }
        if (index >= 0) spinner.setSelection(index)
    }

    private fun refreshSpeakerVoices() {
        if (!ttsReady) return
        val language = selectedTarget()
        val voices = tts.voices?.filter { it.locale.language == language }?.sortedWith(compareBy<Voice> { it.isNetworkConnectionRequired }.thenByDescending { it.quality }).orEmpty()
        speakerVoice.tag = voices
        val names = voices.map { voice -> voice.name + if (voice.isNetworkConnectionRequired) " · online" else " · offline" }
        speakerVoice.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_item, names).also { it.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item) }
        if (names.isEmpty()) updateStatus("No installed speaker voice for this language. Install it in Android Text-to-speech settings.")
    }

    private fun spinner() = Spinner(this)
    private fun label(value: String) = text(value, 13, Color.rgb(7, 26, 49), true).apply {
        setPadding(0, dp(12), 0, dp(4))
    }
    private fun text(value: String, size: Int, color: Int, bold: Boolean) = TextView(this).apply {
        text = value
        textSize = size.toFloat()
        setTextColor(color)
        if (bold) setTypeface(null, android.graphics.Typeface.BOLD)
    }
    private fun button(value: String, action: () -> Unit) = Button(this).apply {
        text = value
        isAllCaps = false
        val primary = value.startsWith("Translate online") || value.startsWith("Translate offline") || value.startsWith("Start live")
        background = roundedSurface(if (primary) Color.rgb(23, 105, 224) else Color.WHITE, if (primary) Color.rgb(23, 105, 224) else Color.rgb(203, 220, 241))
        setTextColor(if (primary) Color.WHITE else Color.rgb(7, 38, 78))
        textSize = 14f
        elevation = dp(2).toFloat()
        setOnClickListener { action() }
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            bottomMargin = dp(6)
        }
    }
    private fun roundedSurface(fill: Int, stroke: Int) = GradientDrawable().apply {
        setColor(fill)
        cornerRadius = dp(15).toFloat()
        setStroke(dp(1), stroke)
    }
    private fun matchWrap() = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
    private fun updateStatus(value: String) { main.post { status.text = value } }

    override fun onInit(result: Int) {
        ttsReady = result == TextToSpeech.SUCCESS
        if (ttsReady) {
            tts.language = Locale.getDefault()
            refreshSpeakerVoices()
            tts.setOnUtteranceProgressListener(object : android.speech.tts.UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    if (utteranceId == "fsg-translation" && liveConversation) main.post {
                        val oldSource = selectedSource()
                        val oldTarget = selectedTarget()
                        selectLanguage(source, oldTarget)
                        selectLanguage(target, oldSource)
                        startListening()
                    }
                }
                @Deprecated("Deprecated in API 21")
                override fun onError(utteranceId: String?) { if (liveConversation) liveConversation = false }
            })
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 501 && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) startListening()
        else if (requestCode == 501) updateStatus("Microphone permission was not granted.")
    }

    override fun onDestroy() {
        stopListening()
        mlKitSpeechRecognizer?.close()
        selectedImageUri?.takeIf { it.scheme == "file" }?.path?.let { File(it).delete() }
        appScope.cancel()
        if (::tts.isInitialized) {
            tts.stop()
            tts.shutdown()
        }
        executor.shutdownNow()
        super.onDestroy()
    }
}
