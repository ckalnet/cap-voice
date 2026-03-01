package com.kalcodia.capvoice

import android.Manifest
import androidx.appcompat.app.AppCompatActivity
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

private const val ALIAS_MICROPHONE = "microphone"
private const val EVENT_TRANSCRIPT_UPDATE = "transcriptUpdate"

/**
 * Capacitor plugin bridge for CapVoice.
 *
 * Exposes Moonshine Voice on-device speech recognition to JavaScript via the
 * Capacitor bridge. Supports real-time streaming transcription from the
 * microphone and one-shot transcription of audio files.
 */
@CapacitorPlugin(
    name = "CapVoice",
    permissions = [
        Permission(
            alias = ALIAS_MICROPHONE,
            strings = [Manifest.permission.RECORD_AUDIO],
        ),
    ],
)
class CapVoicePlugin : Plugin() {

    private val implementation = CapVoice()

    // ─── Model Lifecycle ──────────────────────────────────────────────────────

    @PluginMethod
    fun loadModel(call: PluginCall) {
        val modelArch = call.getString("modelArch") ?: "mediumStreaming"
        val activity = activity as? AppCompatActivity
            ?: return call.reject("Activity is not an AppCompatActivity")

        try {
            implementation.loadModel(activity, modelArch)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to load model: ${e.message}", e)
        }
    }

    @PluginMethod
    fun unloadModel(call: PluginCall) {
        implementation.unloadModel()
        call.resolve()
    }

    @PluginMethod
    fun isModelLoaded(call: PluginCall) {
        val result = JSObject()
        result.put("loaded", implementation.isModelLoaded())
        call.resolve(result)
    }

    // ─── One-shot Transcription ───────────────────────────────────────────────

    @PluginMethod
    fun transcribeFile(call: PluginCall) {
        val filePath = call.getString("filePath")
            ?: return call.reject("filePath is required")
        val sampleRate = call.getInt("sampleRate") ?: 16000

        try {
            val transcript = implementation.transcribeFile(filePath, sampleRate)
            call.resolve(transcriptDataToJSObject(transcript))
        } catch (e: IllegalStateException) {
            call.reject(e.message, e)
        } catch (e: Exception) {
            call.reject("Transcription failed: ${e.message}", e)
        }
    }

    // ─── Real-time Streaming ──────────────────────────────────────────────────

    @PluginMethod
    fun startListening(call: PluginCall) {
        // Check microphone permission first
        if (getPermissionState(ALIAS_MICROPHONE) != com.getcapacitor.PermissionState.GRANTED) {
            return call.reject("Microphone permission not granted. Call requestPermissions() first.")
        }

        try {
            implementation.startListening { update ->
                val eventData = JSObject()
                eventData.put("text", update.text)
                eventData.put("isFinal", update.isFinal)
                eventData.put("lines", transcriptLinesToJSArray(update.lines))
                notifyListeners(EVENT_TRANSCRIPT_UPDATE, eventData)
            }
            call.resolve()
        } catch (e: IllegalStateException) {
            call.reject(e.message, e)
        } catch (e: Exception) {
            call.reject("Failed to start listening: ${e.message}", e)
        }
    }

    @PluginMethod
    fun stopListening(call: PluginCall) {
        try {
            val transcript = implementation.stopListening()
            call.resolve(transcriptDataToJSObject(transcript))
        } catch (e: IllegalStateException) {
            call.reject(e.message, e)
        } catch (e: Exception) {
            call.reject("Failed to stop listening: ${e.message}", e)
        }
    }

    @PluginMethod
    fun isListening(call: PluginCall) {
        val result = JSObject()
        result.put("listening", implementation.isListening())
        call.resolve(result)
    }

    // ─── Permissions ──────────────────────────────────────────────────────────

    @PluginMethod
    override fun checkPermissions(call: PluginCall) {
        val result = JSObject()
        result.put("microphone", permissionStateToString(getPermissionState(ALIAS_MICROPHONE)))
        call.resolve(result)
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        requestPermissionForAlias(ALIAS_MICROPHONE, call, "micPermissionCallback")
    }

    @PermissionCallback
    private fun micPermissionCallback(call: PluginCall) {
        val result = JSObject()
        result.put("microphone", permissionStateToString(getPermissionState(ALIAS_MICROPHONE)))
        call.resolve(result)
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    private fun permissionStateToString(state: com.getcapacitor.PermissionState?): String {
        return when (state) {
            com.getcapacitor.PermissionState.GRANTED -> "granted"
            com.getcapacitor.PermissionState.DENIED -> "denied"
            else -> "prompt"
        }
    }

    private fun transcriptDataToJSObject(data: TranscriptData): JSObject {
        val obj = JSObject()
        obj.put("text", data.text)
        obj.put("lines", transcriptLinesToJSArray(data.lines))
        return obj
    }

    private fun transcriptLinesToJSArray(lines: List<TranscriptLineData>): JSArray {
        val arr = JSArray()
        for (line in lines) {
            val lineObj = JSObject()
            lineObj.put("text", line.text)
            lineObj.put("isComplete", line.isComplete)
            arr.put(lineObj)
        }
        return arr
    }
}
