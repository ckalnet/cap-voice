export interface CapVoicePlugin {
    echo(options: {
        value: string;
    }): Promise<{
        value: string;
    }>;
}
