import { WebPlugin } from '@capacitor/core';

import type {
  CapVoicePlugin,
  LoadModelOptions,
  PermissionStatus,
  StartListeningOptions,
  TranscribeFileOptions,
  TranscriptResult,
} from './definitions';

/**
 * Web stub for CapVoice.
 * Moonshine Voice requires native device capabilities and is not available on web.
 * All methods throw an 'unavailable' error.
 */
export class CapVoiceWeb extends WebPlugin implements CapVoicePlugin {
  async loadModel(_options?: LoadModelOptions): Promise<void> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }

  async unloadModel(): Promise<void> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }

  async isModelLoaded(): Promise<{ loaded: boolean }> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }

  async transcribeFile(_options: TranscribeFileOptions): Promise<TranscriptResult> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }

  async startListening(_options?: StartListeningOptions): Promise<void> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }

  async stopListening(): Promise<TranscriptResult> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }

  async isListening(): Promise<{ listening: boolean }> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }

  async checkPermissions(): Promise<PermissionStatus> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }

  async requestPermissions(): Promise<PermissionStatus> {
    throw this.unavailable('Moonshine Voice is not available on web.');
  }
}
