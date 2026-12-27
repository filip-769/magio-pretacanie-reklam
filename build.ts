import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { downloadTools, run } from "./build/tools.ts";

process.chdir(import.meta.dir);

const sdk = `${homedir()}/Android/Sdk`;
const androidJar = `${sdk}/platforms/android-35/android.jar`;
const d8 = `${sdk}/build-tools/35.0.0/d8`;
const apktool = ["-Xmx3g", "-XX:ActiveProcessorCount=2", "-jar", "java_tools/apktool.jar"];

// A separate package name lets the app be installed next to the official one.
const originalPackage = "com.telekom.magiogo";
const newPackage = "com.telekom.magiogo.pretacanie";
const appLabel = "Magio TV (pretáčanie)";

await downloadTools();
try {
    await mkdir(".build/classes", { recursive: true });
    await mkdir(".build/dex", { recursive: true });

    await run("java", [
        "-jar",
        "java_tools/APKEditor.jar",
        "m",
        "-i",
        "input.apkm",
        "-o",
        ".build/merged.apk",
        "-clean-meta",
    ]);
    await run("java", [...apktool, "d", "--jobs", "2", "-f", ".build/merged.apk", "-o", ".build/decoded"]);
    const webViewSmali =
        ".build/decoded/smali_classes2/com/telekom/tv/player/CustomWebView$onCreateStbPlayerActivity$1.smali";
    await writeFile(webViewSmali, await readFile(webViewSmali, "utf8") + await readFile("build/webview.smali", "utf8"));

    const manifestPath = ".build/decoded/AndroidManifest.xml";
    const manifest = await readFile(manifestPath, "utf8");
    const labelPattern = /(<application\b[^>]*\bandroid:label=")[^"]*/;
    if (!manifest.includes(`package="${originalPackage}"`) || !labelPattern.test(manifest)) {
        throw new Error("Unexpected AndroidManifest.xml");
    }
    await writeFile(
        manifestPath,
        manifest.replaceAll(originalPackage, newPackage).replace(labelPattern, `$1${appLabel}`),
    );

    await run("javac", [
        "--release",
        "8",
        "-classpath",
        androidJar,
        "-d",
        ".build/classes",
        "AdMetadataResponseInterceptor.java",
    ]);
    await run(d8, [
        "--min-api",
        "24",
        "--lib",
        androidJar,
        "--output",
        ".build/dex",
        ".build/classes/com/telekom/magiogo/AdMetadataResponseInterceptor.class",
    ]);
    await run("java", [...apktool, "b", "--jobs", "2", ".build/decoded", "-o", ".build/unsigned.apk"]);
    await rename(".build/dex/classes.dex", ".build/dex/classes3.dex");
    await run("jar", [
        "--update",
        "--file",
        ".build/unsigned.apk",
        "--no-compress",
        "-C",
        ".build/dex",
        "classes3.dex",
    ]);
    await run("java", [
        "-jar",
        "java_tools/uber-apk-signer.jar",
        "--apks",
        ".build/unsigned.apk",
        "--out",
        ".build/signed",
    ]);
    await copyFile(".build/signed/unsigned-aligned-debugSigned.apk", "output.apk");
    console.log("Built output.apk");
} finally {
    await rm(".build", { recursive: true });
}
