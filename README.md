# CapVoice

On-device speech-to-text transcription for Android and iOS, powered by [Moonshine Voice](https://github.com/moonshine-ai/moonshine).

## Features

- **Real-time streaming transcription** — Convert speech to text in real-time from the device microphone
- **One-shot file transcription** — Transcribe pre-recorded audio files
- **On-device processing** — All transcription happens locally on the device for privacy
- **No API keys required** — No account or internet connection needed
- **Multiple model sizes** — Choose between accuracy, speed, and size tradeoffs

## Install

```bash
npm install cap-voice
npx cap sync
```

## Model Setup

Before using the plugin, you must download and bundle the Moonshine model files:

### Android

1. Download model files from the [Moonshine releases](https://github.com/moonshine-ai/moonshine/releases)
2. Place files in `android/src/main/assets/models/<model-name>/`:
   - `encoder_model.ort`
   - `decoder_model_merged.ort`
   - `tokenizer.bin`

See [`android/src/main/assets/models/README.md`](android/src/main/assets/models/README.md) for detailed instructions.

### iOS

1. Download model files from the [Moonshine releases](https://github.com/moonshine-ai/moonshine/releases)
2. Add model files to your Xcode project under `models/<model-name>/`:
   - `encoder_model.ort`
   - `decoder_model_merged.ort`
   - `tokenizer.bin`

See [`ios/Sources/CapVoicePlugin/models/README.md`](ios/Sources/CapVoicePlugin/models/README.md) for detailed instructions.

## API

<docgen-index>

* [`loadModel(...)`](#loadmodel)
* [`unloadModel()`](#unloadmodel)
* [`isModelLoaded()`](#ismodelloaded)
* [`transcribeFile(...)`](#transcribefile)
* [`startListening(...)`](#startlistening)
* [`stopListening()`](#stoplistening)
* [`isListening()`](#islistening)
* [`checkPermissions()`](#checkpermissions)
* [`requestPermissions()`](#requestpermissions)
* [`addListener('transcriptUpdate', ...)`](#addlistenertranscriptupdate-)
* [`removeAllListeners()`](#removealllisteners)
* [Interfaces](#interfaces)

</docgen-index>

<docgen-api>

### loadModel(...)

Load the Moonshine speech recognition model into memory. Must be called before any transcription.

```typescript
loadModel(options?: LoadModelOptions) => Promise<void>
```

**Parameters:**

| Param | Type | Description |
|---|---|---|
| **`options`** | <code>{ modelArch?: string; }</code> | Optional model configuration. Default: 'mediumStreaming' |

**Model Architectures:**

| Value | Params | WER | Description |
|---|---|---|---|
| `'mediumStreaming'` | 245M | 6.65% | Best accuracy (default) |
| `'smallStreaming'` | 123M | 7.84% | Good accuracy |
| `'tinyStreaming'` | 34M | 12.00% | Fast, smaller |
| `'base'` | 58M | 10.07% | Non-streaming |
| `'tiny'` | 26M | 12.66% | Smallest |

**Example:**
```typescript
await CapVoice.loadModel({ modelArch: 'mediumStreaming' });
```

---

### unloadModel()

Unload the model and free native resources.

```typescript
unloadModel() => Promise<void>
```

**Example:**
```typescript
await CapVoice.unloadModel();
```

---

### isModelLoaded()

Check if a model is currently loaded.

```typescript
isModelLoaded() => Promise<{ loaded: boolean }>
```

**Returns:** `{ loaded: boolean }`

---

### transcribeFile(...)

Transcribe an audio file in one shot (non-streaming).

```typescript
transcribeFile(options: TranscribeFileOptions) => Promise<TranscriptResult>
```

**Parameters:**

| Param | Type | Description |
|---|---|---|
| **`options`** | <code>{ filePath: string; sampleRate?: number; }</code> | File path and optional sample rate |

**Returns:** `Promise<{ text: string; lines: TranscriptLine[]; }>`

**Example:**
```typescript
const result = await CapVoice.transcribeFile({
  filePath: '/path/to/audio.wav',
  sampleRate: 16000,
});
console.log(result.text);
```

---

### startListening(...)

Start real-time microphone transcription. Emits `transcriptUpdate` events as speech is recognized.

```typescript
startListening(options?: StartListeningOptions) => Promise<void>
```

**Parameters:**

| Param | Type | Description |
|---|---|---|
| **`options`** | <code>{ sampleRate?: number; }</code> | Optional configuration |

**Example:**
```typescript
await CapVoice.startListening();
```

**Events:** Use `CapVoice.addListener('transcriptUpdate', callback)` to receive real-time updates.

---

### stopListening()

Stop real-time microphone transcription and return the final transcript.

```typescript
stopListening() => Promise<TranscriptResult>
```

**Returns:** `Promise<{ text: string; lines: TranscriptLine[]; }>`

**Example:**
```typescript
const result = await CapVoice.stopListening();
console.log('Final:', result.text);
```

---

### isListening()

Check if real-time transcription is currently active.

```typescript
isListening() => Promise<{ listening: boolean }>
```

**Returns:** `{ listening: boolean }`

---

### checkPermissions()

Check the current microphone permission status.

```typescript
checkPermissions() => Promise<PermissionStatus>
```

**Returns:** `Promise<{ microphone: 'granted' | 'denied' | 'prompt'; }>`

---

### requestPermissions()

Request microphone permission from the user.

```typescript
requestPermissions() => Promise<PermissionStatus>
```

**Returns:** `Promise<{ microphone: 'granted' | 'denied' | 'prompt'; }>`

---

### addListener('transcriptUpdate', ...)

Add a listener for real-time transcript update events.

```typescript
addListener(eventName: 'transcriptUpdate', listenerFunc: (event: TranscriptUpdateEvent) => void) => Promise<PluginListenerHandle>
```

**Event Payload:**
```typescript
{
  text: string;           // Current full transcript
  lines: TranscriptLine[]; // Individual lines with completion status
  isFinal: boolean;       // Whether this is a finalized line
}
```

**Example:**
```typescript
CapVoice.addListener('transcriptUpdate', (event) => {
  console.log(event.text);  // Current transcript
  console.log(event.isFinal); // Is this line complete?
});
```

---

## Platform Requirements

- **Android**: API 35+ (Android 15+), ARM64 only
- **iOS**: iOS 14+
- **Web**: Not available (throws unavailable error)

## License

MIT
