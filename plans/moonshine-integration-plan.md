# Moonshine Voice Integration Plan for CapVoice Capacitor Plugin

## Overview

Integrate [Moonshine Voice](https://github.com/moonshine-ai/moonshine) — an on-device, privacy-first ASR (Automatic Speech Recognition) engine — into the existing `cap-voice` Capacitor plugin. This enables real-time streaming transcription from the microphone and one-shot transcription of audio buffers/files on both Android and iOS.

## Requirements Summary

- **Features**: Real-time streaming transcription + one-shot file/buffer transcription
- **Models**: Bundled with the app (no download needed)
- **Model choice**: Medium Streaming (245M params, 6.65% WER) — best accuracy
- **Language**: English only (for now)
- **Platforms**: Both Android and iOS
- **Priority**: Accuracy > Speed > Size

## Architecture

```mermaid
graph TD
    A[Web App / JS] -->|Capacitor Bridge| B[CapVoice TypeScript API]
    B -->|Android| C[CapVoicePlugin.java]
    B -->|iOS| D[CapVoicePlugin.swift]
    C --> E[CapVoice.java - Business Logic]
    D --> F[CapVoice.swift - Business Logic]
    E --> G[Moonshine Voice Android SDK]
    F --> H[MoonshineVoice Swift SDK]
    G --> I[Moonshine C Core via JNI]
    H --> J[Moonshine C Core via XCFramework]
    G --> K[Model Files in Android Assets]
    H --> L[Model Files in iOS Bundle]
```

## Plugin API Design

### TypeScript Interface

The plugin will expose these methods via the Capacitor bridge:

```typescript
export interface CapVoicePlugin {
  // --- Lifecycle ---
  /** Load the Moonshine model. Must be called before transcription. */
  loadModel(options?: LoadModelOptions): Promise<void>;

  /** Unload the model and free resources. */
  unloadModel(): Promise<void>;

  /** Check if a model is currently loaded. */
  isModelLoaded(): Promise<{ loaded: boolean }>;

  // --- One-shot Transcription ---
  /** Transcribe an audio file at the given path. */
  transcribeFile(options: TranscribeFileOptions): Promise<TranscriptResult>;

  // --- Real-time Streaming ---
  /** Start real-time mic transcription. Emits events as speech is recognized. */
  startListening(options?: StartListeningOptions): Promise<void>;

  /** Stop real-time mic transcription. */
  stopListening(): Promise<TranscriptResult>;

  // --- Permissions ---
  /** Check microphone permission status. */
  checkPermissions(): Promise<PermissionStatus>;

  /** Request microphone permission. */
  requestPermissions(): Promise<PermissionStatus>;
}
```

### Types

```typescript
export interface LoadModelOptions {
  /** Model architecture: 'mediumStreaming' | 'smallStreaming' | 'tinyStreaming' | 'base' | 'tiny'. Default: 'mediumStreaming' */
  modelArch?: string;
}

export interface TranscribeFileOptions {
  /** Path to the audio file to transcribe */
  filePath: string;
  /** Sample rate of the audio file in Hz. Default: 16000 */
  sampleRate?: number;
}

export interface StartListeningOptions {
  /** Sample rate for mic capture in Hz. Default: 16000 */
  sampleRate?: number;
}

export interface TranscriptResult {
  /** The full transcribed text */
  text: string;
  /** Individual transcript lines with timing info */
  lines: TranscriptLine[];
}

export interface TranscriptLine {
  /** The text content of this line */
  text: string;
  /** Whether this line is finalized */
  isComplete: boolean;
}

export interface PermissionStatus {
  microphone: 'granted' | 'denied' | 'prompt';
}
```

### Events

The plugin emits events during real-time streaming:

| Event Name | Payload | Description |
|---|---|---|
| `transcriptUpdate` | `{ text: string, lines: TranscriptLine[], isFinal: boolean }` | Fired when transcript text changes during streaming |

Usage:
```typescript
CapVoice.addListener('transcriptUpdate', (event) => {
  console.log('Partial:', event.text);
});
```

## Android Implementation (Kotlin)

The Android side will be implemented in **Kotlin** (not Java), which is the modern standard for Android development and provides better null safety, coroutines, and cleaner API integration with Moonshine.

### Dependencies

Update `android/build.gradle` to apply the Kotlin plugin and add Moonshine Voice from Maven Central:

```groovy
apply plugin: 'kotlin-android'

dependencies {
    implementation 'ai.moonshine:moonshine-voice:0.0.49'
    implementation 'org.jetbrains.kotlin:kotlin-stdlib:1.9.24'
}
```

The `buildscript` block also needs the Kotlin Gradle plugin:
```groovy
buildscript {
    dependencies {
        classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:1.9.24'
    }
}
```

**Note**: Moonshine Android requires `minSdk 35` and `arm64-v8a` ABI. The plugin's `build.gradle` will need to be updated accordingly.

### Native Code Structure

The existing Java files will be **deleted** and replaced with Kotlin:

- **`CapVoicePlugin.kt`** — Capacitor plugin bridge. Maps JS calls to native Kotlin methods. Handles permission requests via Capacitor's permission system. Emits events back to JS.
- **`CapVoice.kt`** — Business logic wrapper around Moonshine's `Transcriber` and `MicTranscriber` classes. Manages model lifecycle, streaming state, and event forwarding.

### Model Bundling

Model files go in `android/src/main/assets/models/medium-streaming/`:
- `encoder_model.ort`
- `decoder_model_merged.ort`
- `tokenizer.bin`

These are loaded via `Transcriber.loadFromAssets()`.

### Permissions

Add to `AndroidManifest.xml`:
```xml
<uses-permission android:name="android.permission.RECORD_AUDIO" />
```

### Key Implementation Details

1. **Model Loading**: Use `transcriber.loadFromAssets(activity, "models/medium-streaming", ModelArch.MEDIUM_STREAMING)`
2. **Streaming**: Use `MicTranscriber` which handles mic capture + streaming transcription internally
3. **One-shot**: Use `transcriber.transcribeWithoutStreaming(audioData, sampleRate)`
4. **Events**: Register `TranscriptEvent` listeners on the `Transcriber` and forward events through Capacitor's `notifyListeners()`
5. **Threading**: Moonshine handles its own threading internally; plugin calls should be dispatched appropriately
6. **Kotlin coroutines**: Can be used for async model loading and transcription operations

## iOS Implementation

### Dependencies

Add MoonshineVoice Swift package dependency.

**Swift Package Manager (preferred for Capacitor 8+)**

Update `Package.swift` to add the Moonshine dependency:
```swift
.package(url: "https://github.com/moonshine-ai/moonshine-swift/", from: "0.0.49")
```

And add `MoonshineVoice` as a dependency of the `CapVoicePlugin` target.


### Native Code Structure

- **`CapVoicePlugin.swift`** — Capacitor plugin bridge. Maps JS calls to native Swift methods. Handles permission requests. Emits events.
- **`CapVoice.swift`** — Business logic wrapper around MoonshineVoice's `Transcriber` and `MicTranscriber` classes.

### Model Bundling

Model files are bundled in the iOS framework resources. The Moonshine Swift package handles model loading from the bundle path.

### Permissions

Add to the app's `Info.plist`:
```xml
<key>NSMicrophoneUsageDescription</key>
<string>This app needs microphone access for speech-to-text transcription.</string>
```

### Key Implementation Details

1. **Model Loading**: `let transcriber = try Transcriber(modelPath: modelPath, modelArch: .mediumStreaming)`
2. **Streaming**: Use `MicTranscriber` for mic capture + real-time transcription
3. **One-shot**: Use `transcriber.transcribeWithoutStreaming(audioData: samples, sampleRate: 16000)`
4. **Events**: Use `TranscriptEventListener` protocol and forward events via `notifyListeners()`
5. **Audio Session**: Configure `AVAudioSession` for recording

## Web Implementation

The web implementation will be a stub that throws `unavailable` errors, since Moonshine requires native code. 

```typescript
export class CapVoiceWeb extends WebPlugin implements CapVoicePlugin {
  async loadModel(): Promise<void> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }
  // ... other methods throw unavailable
}
```

## File Changes Summary

### New Files
| File | Purpose |
|---|---|
| `android/src/main/java/com/kalcodia/capvoice/CapVoice.kt` | Kotlin business logic wrapper around Moonshine |
| `android/src/main/java/com/kalcodia/capvoice/CapVoicePlugin.kt` | Kotlin Capacitor plugin bridge |
| `android/src/main/assets/models/` | Bundled model files |

### Deleted Files
| File | Reason |
|---|---|
| `android/src/main/java/com/kalcodia/capvoice/CapVoice.java` | Replaced by Kotlin version |
| `android/src/main/java/com/kalcodia/capvoice/CapVoicePlugin.java` | Replaced by Kotlin version |

### Modified Files
| File | Changes |
|---|---|
| `src/definitions.ts` | Replace echo with full transcription API |
| `src/index.ts` | Update exports if needed |
| `src/web.ts` | Replace echo stub with unavailable stubs |
| `android/build.gradle` | Add Kotlin plugin, Moonshine dependency, update minSdk to 35, add arm64 ABI filter |
| `android/src/main/AndroidManifest.xml` | Add RECORD_AUDIO permission |
| `ios/Sources/CapVoicePlugin/CapVoice.swift` | Full rewrite - Moonshine wrapper |
| `ios/Sources/CapVoicePlugin/CapVoicePlugin.swift` | Full rewrite - Capacitor bridge |
| `Package.swift` | Add MoonshineVoice SPM dependency |
| `CapVoice.podspec` | Add MoonshineVoice dependency if using CocoaPods |
| `package.json` | Update description |
| `README.md` | Full API documentation |

## Risks and Considerations

1. **minSdk 35 requirement**: Moonshine Android requires API 35+. This limits device compatibility to Android 15+ devices. This is a significant constraint.
2. **ARM64 only on Android**: No x86/x86_64 support means no Android emulator support on Intel machines. ARM-based emulators or physical devices required.
3. **Model size**: Medium Streaming model files will add ~200-300MB to the app bundle. Consider offering model selection at build time or runtime download as a future enhancement.
4. **iOS minimum**: Moonshine requires iOS 14+. The current plugin targets iOS 15, so this is compatible.
5. **Swift tools version**: Moonshine requires Swift 6.1. The current plugin uses Swift 5.9. May need to update.
6. **MicTranscriber requires AppCompatActivity**: On Android, the Moonshine `MicTranscriber` needs an `AppCompatActivity` reference. Capacitor's bridge activity extends `BridgeActivity` which extends `AppCompatActivity`, so this should work.

## Implementation Order

1. TypeScript API definitions
2. Android implementation (dependency + native code + model bundling)
3. iOS implementation (dependency + native code + model bundling)
4. Web stub
5. Permissions handling
6. Example app updates
7. Documentation
8. Testing
