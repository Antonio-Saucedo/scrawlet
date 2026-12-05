import {defineConfig} from "vitest/config";

export default defineConfig({
    test: {
        // Runs before every test file so chrome exists before src files are imported.
        setupFiles: ["./tests/setup/chrome.js"]
    }
});
