/**
 * Options for loading the Moonshine speech recognition model.
 */
export interface LoadModelOptions {
  /**
   * The model architecture to use.
   * - 'mediumStreaming': 245M params, 6.65% WER — best accuracy (default)
   * - 'smallStreaming': 123M params, 7.84% WER
   * - 'tinyStreaming': 34M params, 12.00% WER
   * - 'base': 58M params, 10.07% WER
   * - 'tiny': 26M params, 12.66% WER
   * @default 'mediumStreaming'
   */
  modelArch?: 'mediumStreaming' | 'smallStreaming' | 'tinyStreaming' | 'base' | 'tiny';
}

/**
 * Options for transcribing an audio file.
 */
export interface TranscribeFileOptions {
  /**
   * Absolute path to the audio file to transcribe.
   * The file must be a PCM WAV file (16-bit, mono).
   */
  filePath: string;
  /**
   * Sample rate of the audio file in Hz.
   * @default 16000
   */
  sampleRate?: number;
}

/**
 * Options for starting real-time microphone transcription.
 */
export interface StartListeningOptions {
  /**
   * Sample rate for microphone capture in Hz.
   * @default 16000
   */
  sampleRate?: number;
}

/**
 * A single line of transcribed text.
 */
export interface TranscriptLine {
  /**
   * The text content of this transcript line.
   */
  text: string;
  /**
   * Whether this line has been finalized (no more updates expected).
   */
  isComplete: boolean;
}

/**
 * The result of a transcription operation.
 */
export interface TranscriptResult {
  /**
   * The full transcribed text (all lines joined).
   */
  text: string;
  /**
   * Individual transcript lines.
   */
  lines: TranscriptLine[];
}

/**
 * A real-time transcript update event emitted during streaming.
 */
export interface TranscriptUpdateEvent {
  /**
   * The current full transcript text.
   */
  text: string;
  /**
   * Individual transcript lines with completion status.
   */
  lines: TranscriptLine[];
  /**
   * Whether this update represents a finalized (complete) transcript line.
   */
  isFinal: boolean;
}

/**
 * Microphone permission status.
 */
export interface PermissionStatus {
  /**
   * Status of the microphone permission.
   * - 'granted': Permission has been granted.
   * - 'denied': Permission has been denied.
   * - 'prompt': Permission has not been requested yet.
   */
  microphone: 'granted' | 'denied' | 'prompt';
}

/**
 * The CapVoice Capacitor plugin interface.
 *
 * Provides on-device speech-to-text transcription powered by Moonshine Voice.
 * Supports both real-time streaming transcription from the microphone and
 * one-shot transcription of audio files.
 *
 * @example
 * ```typescript
 * import { CapVoice } from 'cap-voice';
 *
 * // Load the model (must be called before transcription)
 * await CapVoice.loadModel({ modelArch: 'mediumStreaming' });
 *
 * // Real-time streaming
 * CapVoice.addListener('transcriptUpdate', (event) => {
 *   console.log('Transcript:', event.text, 'Final:', event.isFinal);
 * });
 * await CapVoice.startListening();
 * // ... later ...
 * const result = await CapVoice.stopListening();
 * console.log('Final transcript:', result.text);
 *
 * // One-shot file transcription
 * const result = await CapVoice.transcribeFile({ filePath: '/path/to/audio.wav' });
 * console.log('Transcription:', result.text);
 * ```
 */
export interface CapVoicePlugin {
  // ─── Lifecycle ────────────────────────────────────────────────────────────

  /**
   * Load the Moonshine speech recognition model into memory.
   * This must be called before any transcription methods.
   * Model files must be bundled with the app.
   *
   * @param options - Optional model loading configuration.
   * @throws If the model cannot be loaded.
   */
  loadModel(options?: LoadModelOptions): Promise<void>;

  /**
   * Unload the model and free native resources.
   * Call this when transcription is no longer needed.
   */
  unloadModel(): Promise<void>;

  /**
   * Check whether a model is currently loaded and ready for transcription.
   *
   * @returns An object with a `loaded` boolean.
   */
  isModelLoaded(): Promise<{ loaded: boolean }>;

  // ─── One-shot Transcription ───────────────────────────────────────────────

  /**
   * Transcribe an audio file in one shot (non-streaming).
   * The model must be loaded before calling this method.
   *
   * @param options - File path and optional sample rate.
   * @returns The full transcription result.
   * @throws If the model is not loaded or the file cannot be read.
   */
  transcribeFile(options: TranscribeFileOptions): Promise<TranscriptResult>;

  // ─── Real-time Streaming ──────────────────────────────────────────────────

  /**
   * Start real-time microphone transcription.
   * Emits `transcriptUpdate` events as speech is recognized.
   * The model must be loaded and microphone permission must be granted.
   *
   * @param options - Optional streaming configuration.
   * @throws If the model is not loaded, permission is denied, or already listening.
   */
  startListening(options?: StartListeningOptions): Promise<void>;

  /**
   * Stop real-time microphone transcription.
   * Flushes any remaining audio and returns the final transcript.
   *
   * @returns The final transcription result.
   * @throws If not currently listening.
   */
  stopListening(): Promise<TranscriptResult>;

  /**
   * Check whether real-time transcription is currently active.
   *
   * @returns An object with a `listening` boolean.
   */
  isListening(): Promise<{ listening: boolean }>;

  // ─── Permissions ──────────────────────────────────────────────────────────

  /**
   * Check the current microphone permission status.
   *
   * @returns The current permission status.
   */
  checkPermissions(): Promise<PermissionStatus>;

  /**
   * Request microphone permission from the user.
   * On iOS, this shows the system permission dialog.
   * On Android, this uses the Capacitor permission system.
   *
   * @returns The resulting permission status after the request.
   */
  requestPermissions(): Promise<PermissionStatus>;

  // ─── Events ───────────────────────────────────────────────────────────────

  /**
   * Add a listener for real-time transcript update events.
   * Events are emitted during active streaming (after `startListening()`).
   *
   * @param eventName - Must be 'transcriptUpdate'.
   * @param listenerFunc - Callback receiving the transcript update.
   * @returns A handle to remove the listener.
   *
   * @example
   * ```typescript
   * const handle = await CapVoice.addListener('transcriptUpdate', (event) => {
   *   console.log(event.text, event.isFinal);
   * });
   * // Later:
   * handle.remove();
   * ```
   */
  addListener(
    eventName: 'transcriptUpdate',
    listenerFunc: (event: TranscriptUpdateEvent) => void,
  ): Promise<import('@capacitor/core').PluginListenerHandle>;

  /**
   * Remove all listeners for all events.
   */
  removeAllListeners(): Promise<void>;
}
