# Moonshine Voice Model Files (iOS)

This directory must contain the Moonshine Voice model files for on-device speech recognition on iOS.

## Required Files

Place the model files in subdirectories matching the architecture name:

```
models/
├── medium-streaming/       ← Best accuracy (245M params, 6.65% WER) [DEFAULT]
│   ├── encoder_model.ort
│   ├── decoder_model_merged.ort
│   └── tokenizer.bin
├── small-streaming/        ← Good accuracy (123M params, 7.84% WER)
│   ├── encoder_model.ort
│   ├── decoder_model_merged.ort
│   └── tokenizer.bin
├── tiny-streaming/         ← Smallest (34M params, 12.00% WER)
│   ├── encoder_model.ort
│   ├── decoder_model_merged.ort
│   └── tokenizer.bin
├── base/                   ← Non-streaming (58M params, 10.07% WER)
│   ├── encoder_model.ort
│   ├── decoder_model_merged.ort
│   └── tokenizer.bin
└── tiny/                   ← Smallest non-streaming (26M params, 12.66% WER)
    ├── encoder_model.ort
    ├── decoder_model_merged.ort
    └── tokenizer.bin
```

## Adding to Xcode Project

After placing the model files here, you must add them to your Xcode project:

1. Open your Xcode project
2. Right-click on the project navigator
3. Select "Add Files to [ProjectName]..."
4. Navigate to this `models` directory
5. Select the model subdirectory you want to use
6. Make sure "Copy items if needed" is checked
7. Make sure your app target is selected under "Add to targets"

## Downloading Models

Use the Moonshine Python package to download models:

```bash
pip install moonshine-voice
python -c "
import moonshine_voice
# Download medium-streaming model
moonshine_voice.download_model('moonshine/medium-streaming', './medium-streaming')
"
```

Or download directly from HuggingFace:
- https://huggingface.co/UsefulSensors/moonshine

## Notes

- Only include the model(s) you need to keep app size manageable.
- The `medium-streaming` model is used by default.
- Model files are large (~200-300MB for medium-streaming). Consider using Git LFS.
- These files are excluded from version control via `.gitignore`.
