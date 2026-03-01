import Foundation
import MoonshineVoice

/// Callback type for real-time transcript updates.
public typealias TranscriptUpdateCallback = (_ text: String, _ lines: [[String: Any]], _ isFinal: Bool) -> Void

/// Business logic wrapper around the MoonshineVoice SDK.
///
/// Manages model lifecycle, real-time streaming via `MicTranscriber`,
/// and one-shot file transcription via `Transcriber`.
@objc public class CapVoice: NSObject {

    private var transcriber: Transcriber?
    private var micTranscriber: MicTranscriber?
    private var isListeningState: Bool = false
    private var transcriptUpdateCallback: TranscriptUpdateCallback?
    /// Caches the most recent transcript so stopListening() can return it.
    private var lastTranscript: [String: Any] = ["text": "", "lines": [] as [[String: Any]]]

    // MARK: - Model Lifecycle

    /// Load the Moonshine model from the app bundle.
    ///
    /// - Parameter modelArch: The model architecture string (e.g. "mediumStreaming").
    /// - Throws: `MoonshineError` if the model cannot be loaded.
    @objc public func loadModel(modelArch: String) throws {
        let arch = parseModelArch(modelArch)
        let modelPath = try modelPathForArch(arch)

        // Create Transcriber for one-shot transcription
        let t = try Transcriber(modelPath: modelPath, modelArch: arch)
        self.transcriber = t

        // Create MicTranscriber for real-time streaming
        let mt = try MicTranscriber(modelPath: modelPath, modelArch: arch)
        self.micTranscriber = mt
    }

    /// Unload the model and free all native resources.
    @objc public func unloadModel() {
        micTranscriber = nil
        transcriber = nil
        isListeningState = false
        transcriptUpdateCallback = nil
        lastTranscript = ["text": "", "lines": [] as [[String: Any]]]
    }

    /// Returns true if a model is currently loaded.
    @objc public func isModelLoaded() -> Bool {
        return transcriber != nil
    }

    // MARK: - One-shot Transcription

    /// Transcribe a PCM WAV audio file without streaming.
    ///
    /// - Parameters:
    ///   - filePath: Absolute path to a 16-bit mono PCM WAV file.
    ///   - sampleRate: Sample rate of the audio in Hz (default 16000).
    /// - Returns: A dictionary with `text` (String) and `lines` (Array).
    /// - Throws: If the model is not loaded or transcription fails.
    @objc public func transcribeFile(filePath: String, sampleRate: Int = 16000) throws -> [String: Any] {
        guard let t = transcriber else {
            throw NSError(
                domain: "CapVoice",
                code: 1,
                userInfo: [NSLocalizedDescriptionKey: "Model not loaded. Call loadModel() first."]
            )
        }

        let audioData = try readPcmWavFile(filePath: filePath)
        let transcript = try t.transcribeWithoutStreaming(audioData: audioData, sampleRate: Int32(sampleRate))

        return transcriptToDict(transcript)
    }

    // MARK: - Real-time Streaming

    /// Start real-time microphone transcription.
    ///
    /// - Parameter callback: Called on each transcript update with (text, lines, isFinal).
    /// - Throws: If the model is not loaded or already listening.
    @objc public func startListening(callback: @escaping TranscriptUpdateCallback) throws {
        guard let mt = micTranscriber else {
            throw NSError(
                domain: "CapVoice",
                code: 1,
                userInfo: [NSLocalizedDescriptionKey: "Model not loaded. Call loadModel() first."]
            )
        }
        guard !isListeningState else {
            throw NSError(
                domain: "CapVoice",
                code: 2,
                userInfo: [NSLocalizedDescriptionKey: "Already listening. Call stopListening() first."]
            )
        }

        self.transcriptUpdateCallback = callback

        mt.addListener { [weak self] event in
            guard let self = self else { return }
            let transcript = event.transcript
            let lines = self.transcriptLinesToArray(transcript?.lines ?? [])
            let fullText = lines.compactMap { $0["text"] as? String }.joined(separator: " ").trimmingCharacters(in: .whitespaces)
            let isFinal = event is TranscriptEvent.LineCompleted
            self.lastTranscript = ["text": fullText, "lines": lines]
            self.transcriptUpdateCallback?(fullText, lines, isFinal)
        }

        do {
            try mt.start()
        } catch {
            // Clean up the listener we just registered to avoid duplicate events on retry
            mt.removeAllListeners()
            transcriptUpdateCallback = nil
            throw error
        }
        isListeningState = true
    }

    /// Stop real-time microphone transcription and return the final transcript.
    ///
    /// - Returns: A dictionary with `text` (String) and `lines` (Array).
    /// - Throws: If not currently listening.
    @objc public func stopListening() throws -> [String: Any] {
        guard let mt = micTranscriber else {
            throw NSError(
                domain: "CapVoice",
                code: 1,
                userInfo: [NSLocalizedDescriptionKey: "Model not loaded."]
            )
        }
        guard isListeningState else {
            throw NSError(
                domain: "CapVoice",
                code: 3,
                userInfo: [NSLocalizedDescriptionKey: "Not currently listening."]
            )
        }

        mt.stop()
        mt.removeAllListeners()
        isListeningState = false
        transcriptUpdateCallback = nil

        // Return the last cached transcript (stop() flushes remaining audio synchronously)
        let result = lastTranscript
        lastTranscript = ["text": "", "lines": [] as [[String: Any]]]
        return result
    }

    /// Returns true if real-time transcription is currently active.
    @objc public func isListening() -> Bool {
        return isListeningState
    }

    // MARK: - Helpers

    private func parseModelArch(_ arch: String) -> ModelArch {
        switch arch.lowercased() {
        case "mediumstreaming", "medium_streaming":
            return .mediumStreaming
        case "smallstreaming", "small_streaming":
            return .smallStreaming
        case "tinystreaming", "tiny_streaming":
            return .tinyStreaming
        case "base":
            return .base
        case "tiny":
            return .tiny
        default:
            return .mediumStreaming
        }
    }

    private func modelPathForArch(_ arch: ModelArch) throws -> String {
        let dirName: String
        switch arch {
        case .mediumStreaming:
            dirName = "medium-streaming"
        case .smallStreaming:
            dirName = "small-streaming"
        case .tinyStreaming:
            dirName = "tiny-streaming"
        case .base:
            dirName = "base"
        case .tiny:
            dirName = "tiny"
        @unknown default:
            dirName = "medium-streaming"
        }

        // Look for model files in the main bundle under "models/<dirName>"
        guard let bundlePath = Bundle.main.resourcePath else {
            throw NSError(
                domain: "CapVoice",
                code: 4,
                userInfo: [NSLocalizedDescriptionKey: "Cannot access app bundle resources."]
            )
        }

        let modelPath = (bundlePath as NSString).appendingPathComponent("models/\(dirName)")
        guard FileManager.default.fileExists(atPath: modelPath) else {
            throw NSError(
                domain: "CapVoice",
                code: 5,
                userInfo: [NSLocalizedDescriptionKey: "Model files not found at: \(modelPath). See ios/Sources/CapVoicePlugin/models/README.md for setup instructions."]
            )
        }

        return modelPath
    }

    private func readPcmWavFile(filePath: String) throws -> [Float] {
        guard FileManager.default.fileExists(atPath: filePath) else {
            throw NSError(
                domain: "CapVoice",
                code: 6,
                userInfo: [NSLocalizedDescriptionKey: "Audio file not found: \(filePath)"]
            )
        }

        let data = try Data(contentsOf: URL(fileURLWithPath: filePath))

        // Skip the 44-byte WAV header
        let headerSize = 44
        guard data.count > headerSize else {
            throw NSError(
                domain: "CapVoice",
                code: 7,
                userInfo: [NSLocalizedDescriptionKey: "Audio file too small or invalid: \(filePath)"]
            )
        }

        let pcmData = data.subdata(in: headerSize..<data.count)
        let sampleCount = pcmData.count / 2

        return pcmData.withUnsafeBytes { rawBuffer in
            let int16Buffer = rawBuffer.bindMemory(to: Int16.self)
            return (0..<sampleCount).map { Float(int16Buffer[$0]) / 32768.0 }
        }
    }

    private func transcriptToDict(_ transcript: Transcript) -> [String: Any] {
        let lines = transcriptLinesToArray(transcript.lines)
        let fullText = lines.compactMap { $0["text"] as? String }.joined(separator: " ").trimmingCharacters(in: .whitespaces)
        return ["text": fullText, "lines": lines]
    }

    private func transcriptLinesToArray(_ lines: [TranscriptLine]) -> [[String: Any]] {
        return lines.map { line in
            ["text": line.text, "isComplete": line.isComplete]
        }
    }
}
