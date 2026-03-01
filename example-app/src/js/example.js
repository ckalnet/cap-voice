import { CapVoice } from 'cap-voice';

// ─── UI Helpers ───────────────────────────────────────────────────────────────

function setStatus(message) {
  document.getElementById('status').textContent = `Status: ${message}`;
  console.log('[CapVoice]', message);
}

function setTranscript(text, isFinal) {
  const el = document.getElementById('transcript');
  el.textContent = text || 'Transcript will appear here...';
  el.className = text ? (isFinal ? 'final' : 'partial') : 'partial';
}

// ─── Model Lifecycle ──────────────────────────────────────────────────────────

window.loadModel = async () => {
  setStatus('Loading model...');
  try {
    await CapVoice.loadModel({ modelArch: 'mediumStreaming' });
    setStatus('Model loaded ✓');
  } catch (err) {
    setStatus(`Error loading model: ${err.message}`);
    console.error(err);
  }
};

window.unloadModel = async () => {
  try {
    await CapVoice.unloadModel();
    setStatus('Model unloaded');
    setTranscript('', false);
  } catch (err) {
    setStatus(`Error: ${err.message}`);
  }
};

// ─── Permissions ──────────────────────────────────────────────────────────────

window.checkPermissions = async () => {
  try {
    const result = await CapVoice.checkPermissions();
    setStatus(`Microphone permission: ${result.microphone}`);
  } catch (err) {
    setStatus(`Error: ${err.message}`);
  }
};

window.requestPermissions = async () => {
  try {
    const result = await CapVoice.requestPermissions();
    setStatus(`Microphone permission: ${result.microphone}`);
  } catch (err) {
    setStatus(`Error: ${err.message}`);
  }
};

// ─── Real-time Streaming ──────────────────────────────────────────────────────

let transcriptListener = null;

window.startListening = async () => {
  setStatus('Starting...');
  setTranscript('', false);

  // Register the transcript update listener
  transcriptListener = await CapVoice.addListener('transcriptUpdate', (event) => {
    setTranscript(event.text, event.isFinal);
    if (event.isFinal) {
      console.log('[CapVoice] Final line:', event.text);
    }
  });

  try {
    await CapVoice.startListening();
    setStatus('🎙️ Listening...');
    document.getElementById('startBtn').disabled = true;
    document.getElementById('stopBtn').disabled = false;
  } catch (err) {
    setStatus(`Error: ${err.message}`);
    if (transcriptListener) {
      transcriptListener.remove();
      transcriptListener = null;
    }
  }
};

window.stopListening = async () => {
  try {
    const result = await CapVoice.stopListening();
    setStatus('Stopped');
    if (result.text) {
      setTranscript(result.text, true);
    }
    document.getElementById('startBtn').disabled = false;
    document.getElementById('stopBtn').disabled = true;
  } catch (err) {
    setStatus(`Error: ${err.message}`);
  } finally {
    if (transcriptListener) {
      transcriptListener.remove();
      transcriptListener = null;
    }
  }
};
