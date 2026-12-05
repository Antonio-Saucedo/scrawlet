import {describe, it, expect} from "vitest";
import {notesOrSettingsChanged} from "../src/lib/storage-events.js";

describe("notesOrSettingsChanged", () => {
    it("is true when a note changes in sync storage", () => {
        expect(notesOrSettingsChanged({"note:github.com:abc12345": {}}, "sync")).toBe(true);
    });

    it("is true when settings change in sync storage", () => {
        expect(notesOrSettingsChanged({settings: {}}, "sync")).toBe(true);
    });

    it("is false for changes in other storage areas", () => {
        expect(notesOrSettingsChanged({"note:github.com:abc12345": {}}, "local")).toBe(false);
    });

    it("is false when only unrelated keys change", () => {
        expect(notesOrSettingsChanged({somethingElse: {}}, "sync")).toBe(false);
    });
});
