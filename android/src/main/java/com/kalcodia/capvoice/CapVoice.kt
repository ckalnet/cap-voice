package com.kalcodia.capvoice

import ai.moonshine.voice.MicTranscriber
import ai.moonshine.voice.ModelArch
import ai.moonshine.voice.Transcriber
import ai.moonshine.voice.TranscriptEvent
import androidx.appcompat.app.AppCompatActivity
import java.io.File
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * Business logic wrapper around the Moonshine Voice SDK.
 *
 * Manages model lifecycle, real-time streaming via [MicTranscriber],
 * and one-shot file transcription via [Transcriber].
 */
class CapVoice {

    private var transcriber: Transcriber? = null
    private var micTranscriber: MicTranscriber? = null
    private var isListeningState: Boolean = false
    /** Caches the most recent transcript so stopListening() can return it. */
    private var lastTranscript: TranscriptData = TranscriptData(text = "", lines = emptyList())

    // ─── Model Lifecycle ──────────────────────────────────────────────────────

    /**
     * Load the Moonshine model from the app's assets.
     *
     * @param activity The host activity (needed for asset access).
     * @param modelArch The model architecture string (e.g. "mediumStreaming").
     * @throws RuntimeException if the model cannot be loaded.
     */
    fun loadModel(activity: AppCompatActivity, modelArch: String) {
        val arch = parseModelArch(modelArch)
        val assetPath = modelArchToAssetPath(arch)

        // Create a base Transcriber for one-shot transcription
        val t = Transcriber()
        t.loadFromAssets(activity, assetPath, arch.ordinal)
        transcriber = t

        // Create a MicTranscriber for real-time streaming
        val mt = MicTranscriber(activity)
        mt.loadFromAssets(activity, assetPath, arch.ordinal)
        micTranscriber = mt
    }

    /**
     * Unload the model and free all native resources.
     */
    fun unloadModel() {
        micTranscriber = null
        transcriber = null
        isListeningState = false
        lastTranscript = TranscriptData(text = "", lines = emptyList())
    }

    /**
     * Returns true if a model is currently loaded.
     */
    fun isModelLoaded(): Boolean = transcriber != null

    // ─── One-shot Transcription ───────────────────────────────────────────────

    /**
     * Transcribe a PCM WAV audio file without streaming.
     *
     * @param filePath Absolute path to a 16-bit mono PCM WAV file.
     * @param sampleRate Sample rate of the audio in Hz (default 16000).
     * @return A [TranscriptData] with the full text and lines.
     * @throws IllegalStateException if the model is not loaded.
     * @throws RuntimeException if the file cannot be read or transcription fails.
     */
    fun transcribeFile(filePath: String, sampleRate: Int = 16000): TranscriptData {
        val t = transcriber ?: throw IllegalStateException("Model not loaded. Call loadModel() first.")

        val audioData = readPcmWavFile(filePath)
        val transcript = t.transcribeWithoutStreaming(audioData, sampleRate)

        val lines = transcript.lines.map { line ->
            TranscriptLineData(text = line.text, isComplete = line.isComplete)
        }
        val fullText = lines.joinToString(" ") { it.text }.trim()
        return TranscriptData(text = fullText, lines = lines)
    }

    // ─── Real-time Streaming ──────────────────────────────────────────────────

    /**
     * Start real-time microphone transcription.
     * Emits transcript events via [listener].
     *
     * @param listener Callback invoked on each transcript update.
     * @throws IllegalStateException if the model is not loaded or already listening.
     */
    fun startListening(listener: (TranscriptUpdateData) -> Unit) {
        val mt = micTranscriber ?: throw IllegalStateException("Model not loaded. Call loadModel() first.")
        if (isListeningState) throw IllegalStateException("Already listening. Call stopListening() first.")

        mt.addListener { event: TranscriptEvent ->
            val lines = event.transcript?.lines?.map { line ->
                TranscriptLineData(text = line.text, isComplete = line.isComplete)
            } ?: emptyList()

            val fullText = lines.joinToString(" ") { it.text }.trim()
            val isFinal = event is TranscriptEvent.LineCompleted

            lastTranscript = TranscriptData(text = fullText, lines = lines)
            listener(TranscriptUpdateData(text = fullText, lines = lines, isFinal = isFinal))
        }

        mt.start()
        isListeningState = true
    }

    /**
     * Stop real-time microphone transcription and return the final transcript.
     *
     * @return The final [TranscriptData].
     * @throws IllegalStateException if not currently listening.
     */
    fun stopListening(): TranscriptData {
        val mt = micTranscriber ?: throw IllegalStateException("Model not loaded.")
        if (!isListeningState) throw IllegalStateException("Not currently listening.")

        mt.stop()
        mt.removeAllListeners()
        isListeningState = false

        // Return the last cached transcript (stop() flushes remaining audio synchronously)
        val result = lastTranscript
        lastTranscript = TranscriptData(text = "", lines = emptyList())
        return result
    }

    /**
     * Returns true if real-time transcription is currently active.
     */
    fun isListening(): Boolean = isListeningState

    // ─── Helpers ──────────────────────────────────────────────────────────────

    /**
     * Parse a model architecture string into a [ModelArch] enum value.
     */
    private fun parseModelArch(arch: String): ModelArch {
        return when (arch.lowercase()) {
            "mediumstreaming", "medium_streaming" -> ModelArch.MEDIUM_STREAMING
            "smallstreaming", "small_streaming" -> ModelArch.SMALL_STREAMING
            "tinystreaming", "tiny_streaming" -> ModelArch.TINY_STREAMING
            "base" -> ModelArch.BASE
            "tiny" -> ModelArch.TINY
            else -> ModelArch.MEDIUM_STREAMING
        }
    }

    /**
     * Map a [ModelArch] to the corresponding asset directory path.
     * Model files must be placed in `assets/models/<path>/`.
     */
    private fun modelArchToAssetPath(arch: ModelArch): String {
        return when (arch) {
            ModelArch.MEDIUM_STREAMING -> "models/medium-streaming"
            ModelArch.SMALL_STREAMING -> "models/small-streaming"
            ModelArch.TINY_STREAMING -> "models/tiny-streaming"
            ModelArch.BASE -> "models/base"
            ModelArch.TINY -> "models/tiny"
            else -> "models/medium-streaming"
        }
    }

    /**
     * Read a PCM WAV file and return the audio samples as a float array.
     * Assumes 16-bit signed PCM, mono, little-endian.
     */
    private fun readPcmWavFile(filePath: String): FloatArray {
        val file = File(filePath)
        if (!file.exists()) throw RuntimeException("Audio file not found: $filePath")

        FileInputStream(file).use { fis ->
            val bytes = fis.readBytes()
            // Skip the 44-byte WAV header
            val headerSize = 44
            if (bytes.size <= headerSize) throw RuntimeException("Audio file too small or invalid: $filePath")

            val pcmBytes = bytes.copyOfRange(headerSize, bytes.size)
            val buffer = ByteBuffer.wrap(pcmBytes).order(ByteOrder.LITTLE_ENDIAN)
            val samples = ShortArray(pcmBytes.size / 2)
            for (i in samples.indices) {
                samples[i] = buffer.short
            }

            // Normalize 16-bit PCM to float [-1.0, 1.0]
            return FloatArray(samples.size) { i -> samples[i] / 32768.0f }
        }
    }
}

// ─── Data Classes ─────────────────────────────────────────────────────────────

data class TranscriptLineData(
    val text: String,
    val isComplete: Boolean,
)

data class TranscriptData(
    val text: String,
    val lines: List<TranscriptLineData>,
)

data class TranscriptUpdateData(
    val text: String,
    val lines: List<TranscriptLineData>,
    val isFinal: Boolean,
)
