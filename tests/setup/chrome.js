import {beforeEach} from "vitest";
import manifest from "../../src/manifest.json";

// An in-memory stand-in for chrome.storage.sync, only covers the methods Scrawlet uses.
function createFakeStorageArea() {
    let data = {};

    // Copies values in and out like real storage. A test can't change saved data by accident.
    const copy = (value) => structuredClone(value);

    return {
        QUOTA_BYTES: 102400,

        async get(keys) {
            if ([null, undefined].includes(keys)) return copy(data);
            const keyList = Array.isArray(keys) ? keys : [keys];
            const result = {};
            for (const key of keyList) {
                if (key in data) result[key] = copy(data[key]);
            }
            return result;
        },

        async set(items) {
            for (const [key, value] of Object.entries(items)) {
                data[key] = copy(value);
            }
        },

        async remove(keys) {
            for (const key of [].concat(keys)) {
                delete data[key];
            }
        },

        async getKeys() {
            return Object.keys(data);
        },

        // Matching Chrome by including key length plus the JSON length of the value.
        async getBytesInUse() {
            let total = 0;
            for (const [key, value] of Object.entries(data)) {
                total += key.length + JSON.stringify(value).length;
            }
            return total;
        },

        async clear() {
            data = {};
        }
    };
}

globalThis.chrome = {
    storage: {sync: createFakeStorageArea()},
    runtime: {getManifest: () => manifest}
};

// All tests start empty so they cannot affect each other.
beforeEach(async () => {
    await chrome.storage.sync.clear();
});
