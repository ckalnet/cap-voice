import Foundation
import AVFoundation
import Capacitor

/// Capacitor plugin bridge for CapVoice.
///
/// Exposes Moonshine Voice on-device speech recognition to JavaScript via the
/// Capacitor bridge. Supports real-time streaming transcription from the
/// microphone and one-shot transcription of audio files.
@objc(CapVoicePlugin)
public class CapVoicePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CapVoicePlugin"
    public let jsName = "CapVoice"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "loadModel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unloadModel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "isModelLoaded", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "transcribeFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startListening", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopListening", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "isListening", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
    ]

    private let implementation = CapVoice()

    // MARK: - Model Lifecycle

    @objc func loadModel(_ call: CAPPluginCall) {
        let modelArch = call.getString("modelArch") ?? "mediumStreaming"

        do {
            try implementation.loadModel(modelArch: modelArch)
            call.resolve()
        } catch {
            call.reject("Failed to load model: \(error.localizedDescription)", nil, error)
        }
    }

    @objc func unloadModel(_ call: CAPPluginCall) {
        implementation.unloadModel()
        call.resolve()
    }

    @objc func isModelLoaded(_ call: CAPPluginCall) {
        call.resolve(["loaded": implementation.isModelLoaded()])
    }

    // MARK: - One-shot Transcription

    @objc func transcribeFile(_ call: CAPPluginCall) {
        guard let filePath = call.getString("filePath") else {
            call.reject("filePath is required")
            return
        }
        let sampleRate = call.getInt("sampleRate") ?? 16000

        do {
            let result = try implementation.transcribeFile(filePath: filePath, sampleRate: sampleRate)
            call.resolve(result)
        } catch {
            call.reject("Transcription failed: \(error.localizedDescription)", nil, error)
        }
    }

    // MARK: - Real-time Streaming

    @objc func startListening(_ call: CAPPluginCall) {
        // Check microphone permission
        checkMicrophonePermission { [weak self] granted in
            guard let self = self else { return }
            guard granted else {
                call.reject("Microphone permission not granted. Call requestPermissions() first.")
                return
            }

            do {
                try self.implementation.startListening { [weak self] text, lines, isFinal in
                    guard let self = self else { return }
                    self.notifyListeners("transcriptUpdate", data: [
                        "text": text,
                        "lines": lines,
                        "isFinal": isFinal,
                    ])
                }
                call.resolve()
            } catch {
                call.reject("Failed to start listening: \(error.localizedDescription)", nil, error)
            }
        }
    }

    @objc func stopListening(_ call: CAPPluginCall) {
        do {
            let result = try implementation.stopListening()
            call.resolve(result)
        } catch {
            call.reject("Failed to stop listening: \(error.localizedDescription)", nil, error)
        }
    }

    @objc func isListening(_ call: CAPPluginCall) {
        call.resolve(["listening": implementation.isListening()])
    }

    // MARK: - Permissions

    @objc func checkPermissions(_ call: CAPPluginCall) {
        call.resolve(["microphone": microphonePermissionStatus()])
    }

    @objc func requestPermissions(_ call: CAPPluginCall) {
        AVAudioSession.sharedInstance().requestRecordPermission { granted in
            let status = granted ? "granted" : "denied"
            call.resolve(["microphone": status])
        }
    }

    // MARK: - Helpers

    /// Returns the current microphone permission status as a Capacitor-compatible string.
    /// - Returns: `"granted"`, `"denied"`, or `"prompt"` (undetermined).
    private func microphonePermissionStatus() -> String {
        switch AVAudioSession.sharedInstance().recordPermission {
        case .granted:
            return "granted"
        case .denied:
            return "denied"
        case .undetermined:
            return "prompt"
        @unknown default:
            return "prompt"
        }
    }

    private func checkMicrophonePermission(completion: @escaping (Bool) -> Void) {
        completion(microphonePermissionStatus() == "granted")
    }
}
