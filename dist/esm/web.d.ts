import { WebPlugin } from '@capacitor/core';
import type { CapVoicePlugin } from './definitions';
export declare class CapVoiceWeb extends WebPlugin implements CapVoicePlugin {
    echo(options: {
        value: string;
    }): Promise<{
        value: string;
    }>;
}
