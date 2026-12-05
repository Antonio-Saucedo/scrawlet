import {describe, it, expect, vi, afterEach} from "vitest";
import {
    getAllNotes,
    getNotesForSite,
    getNoteCountsBySite,
    getStorageUsage,
    createNote,
    updateNote,
    deleteNote,
    saveNoteText,
    describeSaveError
} from "../src/lib/notes.js";

afterEach(() => {
    vi.useRealTimers();
});

describe("getNoteCountsBySite", () => {
    it("counts notes per site from their keys", async () => {
        await updateNote({...createNote("github.com"), text: "GitHub note #1"});
        await updateNote({...createNote("github.com"), text: "GitHub note #2"});
        await updateNote({...createNote("newegg.com"), text: "Store note #1"});

        const counts = await getNoteCountsBySite();
        expect(counts.get("github.com")).toBe(2);
        expect(counts.get("newegg.com")).toBe(1);
        expect(counts.has("example.com")).toBe(false);
    });
});

describe("getStorageUsage", () => {
    it("reports zero bytes used when storage is empty", async () => {
        expect(await getStorageUsage()).toEqual({used: 0, total: 102400});
    });

    it("reports more bytes used after saving a note", async () => {
        await updateNote({...createNote("github.com"), text: "Github note"});

        const {used} = await getStorageUsage();
        expect(used).toBeGreaterThan(0);
    });
});

describe("createNote", () => {
    it("creates an empty note for the site", () => {
        const note = createNote("github.com");

        expect(note).toMatchObject({
            site: "github.com",
            text: "",
            v: 1,
            appVersion: chrome.runtime.getManifest().version
        });
        expect(note.id).toHaveLength(8);
        expect(note.created).toBe(note.updated);
    });

    it("gives every note a different id", () => {
        expect(createNote("github.com").id).not.toBe(createNote("github.com").id);
    });
});

describe("saving, loading, and deleting notes", () => {
    it("loads a saved note for its site", async () => {
        const saved = await updateNote({...createNote("github.com"), text: "Hello"});

        expect(await getNotesForSite("github.com")).toEqual([saved]);
    });

    it("updated an existing note instead of adding a duplicate", async () => {
        const original = await updateNote({...createNote("github.com"), text: "Github note"});
        await updateNote({...original, text: "Github note updated"});

        const notes = await getNotesForSite("github.com");
        expect(notes).toHaveLength(1);
        expect(notes[0].text).toBe("Github note updated");
    });

    it("keeps each site's notes separate", async () => {
        await updateNote({...createNote("github.com"), text: "Github note"});
        await updateNote({...createNote("newegg.com"), text: "Store note"});

        const notes = await getNotesForSite("github.com");
        expect(notes).toHaveLength(1);
        expect(notes[0].text).toBe("Github note");
    });

    it("doesn't match a site that only starts with the same name", async () => {
        await updateNote({...createNote("github.com.example"), text: "GitHub note"});

        expect(await getNotesForSite("github.com")).toEqual([]);
    });

    it("sorts a site's notes oldest first", async () => {
        await updateNote({...createNote("github.com"), text: "Newer", created: 2000});
        await updateNote({...createNote("github.com"), text: "Older", created: 1000});

        const notes = await getNotesForSite("github.com");
        expect(notes.map((note) => note.text)).toEqual(["Older", "Newer"]);
    });

    it("updates the 'updated' time but not the 'created' time", async () => {
        vi.useFakeTimers();
        vi.setSystemTime(1000);
        const note = createNote("github.com");

        vi.setSystemTime(5000);
        const saved = await updateNote({...note, text: "Updated"});

        expect(saved.created).toBe(1000);
        expect(saved.updated).toBe(5000);
    });

    it("removes a deleted note", async () => {
        const saved = await updateNote({...createNote("github.com"), text: "Delete me"});
        await deleteNote(saved);

        expect(await getNotesForSite("github.com")).toEqual([]);
    });

    it("does nothing when deleting a note that was never saved", async () => {
        await expect(deleteNote(createNote("github.com"))).resolves.toBeUndefined();
    });

    it("returns notes from every site", async () => {
        await updateNote({...createNote("github.com"), text: "Github note"});
        await updateNote({...createNote("newegg.com"), text: "Store note"});

        const sites = (await getAllNotes()).map((note) => note.site).sort();
        expect(sites).toEqual(["github.com", "newegg.com"]);
    });

    it("ignores storage keys that aren't notes", async () => {
        await chrome.storage.sync.set({settings: {showBadge: true}});

        expect(await getAllNotes()).toEqual([]);
    });
});

describe("saveNoteText", () => {
    it("saves the new text", async () => {
        const saved = await saveNoteText(createNote("github.com"), "Github note");

        expect(saved.text).toBe("Github note");
        expect(await getNotesForSite("github.com")).toEqual([saved]);
    });

    it("deletes the note when the text is emptied", async () => {
        const saved = await saveNoteText(createNote("github.com"), "Github note");
        const cleared = await saveNoteText(saved, "    ");

        expect(cleared.text).toBe("");
        expect(await getNotesForSite("github.com")).toEqual([]);
    });
});

describe("describeSaveError", () => {
    it.each([
        ["QUOTA_BYTES_PER_ITEM quota exceeded", "Note is too large to save."],
        ["QUOTA_BYTES quota exceeded", "Storage is full. Delete some notes to make room."],
        ["MAX_ITEMS quota exceeded", "Storage is full. Delete some notes to make room."],
        ["MAX_WRITE_OPERATIONS_PER_MINUTE ", "Saving too often. Wait a moment and try again."],
        ["Something unexpected", "Note could not be saved. Please try again."]
    ])("turns '%s' into a friendly message", (errorMessage, expected) => {
        expect(describeSaveError(new Error(errorMessage))).toBe(expected);
    });

    it("handles errors with no message", () => {
        expect(describeSaveError(undefined)).toBe("Note could not be saved. Please try again.");
    });
});
