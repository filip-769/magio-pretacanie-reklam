import { mkdir } from "node:fs/promises";

const tools = {
    "APKEditor.jar": "https://github.com/REAndroid/APKEditor/releases/download/V1.4.9/APKEditor-1.4.9.jar",
    "apktool.jar": "https://github.com/iBotPeaches/Apktool/releases/download/v3.0.3/apktool_3.0.3.jar",
    "uber-apk-signer.jar": "https://github.com/patrickfav/uber-apk-signer/releases/download/v1.3.0/uber-apk-signer-1.3.0.jar"
};

export async function downloadTools() {
    await mkdir("java_tools", { recursive: true });
    for (const [name, url] of Object.entries(tools)) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Download failed for ${name}: ${response.status}`);
        await Bun.write(`java_tools/${name}`, await response.arrayBuffer());
        console.log(`Downloaded ${name}.`);
    }
}

export async function run(command: string, args: string[]) {
    const exitCode = await Bun.spawn([command, ...args], { stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exited;
    if (exitCode !== 0) throw new Error(`${command} exited with code ${exitCode}`);
}
