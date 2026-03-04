import fs from 'fs';
import path from 'path';
import https from 'https';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DEFAULT_ARCH = 'medium-streaming';

const DIRS_TO_POPULATE = [
    path.join(ROOT_DIR, 'android', 'src', 'main', 'assets', 'models'),
    path.join(ROOT_DIR, 'ios', 'Sources', 'CapVoicePlugin', 'models')
];

function getModelInfo(arch) {
    const isStreaming = arch.includes('-streaming');
    let components = [];
    let baseUrl = '';

    if (isStreaming) {
        components = [
            'adapter.ort',
            'cross_kv.ort',
            'decoder_kv.ort',
            'encoder.ort',
            'frontend.ort',
            'streaming_config.json',
            'tokenizer.bin'
        ];
        baseUrl = `https://download.moonshine.ai/model/${arch}-en/quantized`;
    } else {
        // base or tiny
        components = [
            'encoder_model.ort',
            'decoder_model_merged.ort',
            'tokenizer.bin'
        ];
        // e.g., base-en/quantized/base-en
        baseUrl = `https://download.moonshine.ai/model/${arch}-en/quantized/${arch}-en`;
    }

    return { components, baseUrl };
}

function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        https.get(url, (response) => {
            // Handle redirects
            if ([301, 302, 307, 308].includes(response.statusCode)) {
                return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
            }
            if (response.statusCode !== 200) {
                return reject(new Error(`Failed to download ${url}: HTTP ${response.statusCode}`));
            }
            const file = fs.createWriteStream(dest);
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve();
            });
            file.on('error', (err) => {
                fs.unlink(dest, () => reject(err));
            });
        }).on('error', reject);
    });
}

async function main() {
    const arch = process.argv[2] || DEFAULT_ARCH;
    console.log(`Downloading Moonshine models for architecture: ${arch}...`);

    const { components, baseUrl } = getModelInfo(arch);

    for (const dir of DIRS_TO_POPULATE) {
        const targetDir = path.join(dir, arch);
        fs.mkdirSync(targetDir, { recursive: true });

        for (const file of components) {
            const url = `${baseUrl}/${file}`;
            const dest = path.join(targetDir, file);
            if (fs.existsSync(dest)) {
                console.log(`Skipping ${file} in ${targetDir} (already exists)`);
                continue;
            }
            console.log(`Downloading ${file} to ${targetDir}...`);
            await downloadFile(url, dest);
        }
    }

    console.log('✅ Scripts execution complete: All models downloaded successfully!');
}

main().catch((err) => {
    console.error("Error downloading models:", err);
    process.exit(1);
});
