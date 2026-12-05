import {cp, mkdir, readFile, rm} from "node:fs/promises";
import {createWriteStream} from "node:fs";
import {basename} from "node:path";
import {ZipArchive} from "archiver";

const SRC_DIR = "src";
const DIST_DIR = "dist";
const UNPACKED_DIR = `${DIST_DIR}/unpacked`;

// System files that sometimes appear in folders but should never be shipped.
const IGNORED_FILES = new Set([".DS_STORE", "Thumbs.db", "desktop.ini"]);

// Name the zip after the version in the manifest, so every release gets its own file.
const manifest = JSON.parse(await readFile(`${SRC_DIR}/manifest.json`, "utf8"));
const zipPath = `${DIST_DIR}/scrawlet-${manifest.version}.zip`;

// Start clean, so files deleted from src/ don't linger in an old build.
await rm(DIST_DIR, {recursive: true, force: true});
await mkdir(DIST_DIR, {recursive: true});

// Copy the extension, skipping system files.
await cp(SRC_DIR, UNPACKED_DIR, {
    recursive: true,
    filter: (path) => !IGNORED_FILES.has(basename(path))
});

// Zip the copy. The Chrome Web Store needs manifest.json at the top level of the zip.
const zipSize = await zipFolder(UNPACKED_DIR, zipPath);

console.log(`Built ${zipPath} (${(zipSize / 1024).toFixed(1)} KB)`);
console.log(`To test it, load ${UNPACKED_DIR} with "Load unpacked" at chrome://extensions`);

// Resolves with the zip's size in bytes once it has been fully written.
function zipFolder(folder, outputPath) {
    return new Promise((resolve, reject) => {
        const output = createWriteStream(outputPath);
        const archive = new ZipArchive({zlib: {level: 9}});

        output.on("close", () => resolve(archive.pointer()));
        archive.on("error", reject);

        archive.pipe(output);
        // false = put the folder's contents at the zip's root.
        archive.directory(folder, false);
        archive.finalize();
    });
}
