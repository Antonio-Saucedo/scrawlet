import {describe, it, expect} from "vitest";
import {getSettings, updateSettings} from "../src/lib/settings.js";

describe("settings", () => {
    it("returns the defaults when nothing has been saved", async () => {
        expect(await getSettings()).toEqual({showBadge: true});
    });

    it("returns a saved value instead of the default", async () => {
        await updateSettings({showBadge: false});

        expect((await getSettings()).showBadge).toBe(false);
    });

    it("fills in defaults for settings saved before they existed", async () => {
        // Simulate a user whose saved settings predate a newly added setting.
        await chrome.storage.sync.set({settings: {}});

        expect((await getSettings()).showBadge).toBe(true);
    });
});
