import {NOTE_KEY_PREFIX, NOTE_SCHEMA_VERSION} from "./config.js";

const APP_VERSION = chrome.runtime.getManifest().version;
const store = chrome.storage.sync;

// ---- Keys --------------------------------------------------------------------------

// Note key format is defined here.
function getSiteNoteKey(site, id) {
    return `${NOTE_KEY_PREFIX}${site}:${id}`;
}

// Gets the note site from the note key.
// "note:github.com:3f9a1c2e" => "github.com"
function getSiteFromNoteKey(key) {
    return key.slice(NOTE_KEY_PREFIX.length, key.lastIndexOf(":"));
}

// Get note keys without any content.
async function getNoteKeys(startsWith = NOTE_KEY_PREFIX) {
    const keys = await store.getKeys();
    return keys.filter((key) => key.startsWith(startsWith));
}

// ---- Read --------------------------------------------------------------------------

// Gets all notes in storage, with content.
export async function getAllNotes() {
    const keys = await getNoteKeys();
    return Object.values(await store.get(keys));
}

// Get notes for one site, sorted oldest first (ascending by creation date).
// The trailing ":" stops "github.com" from also matching "github.com.example".
export async function getNotesForSite(site) {
    const keys = await getNoteKeys(`${NOTE_KEY_PREFIX}${site}:`);
    const notes = Object.values(await store.get(keys));
    return notes.sort((a, b) => a.created - b.created);
}

// Get note count for sites from keys only without loading content.
// Used by service worker, which runs on every navigation and only needs counts.
export async function getNoteCountsBySite() {
    const noteCountsBySite = new Map();
    for (const key of await getNoteKeys()) {
        const site = getSiteFromNoteKey(key);
        noteCountsBySite.set(site, (noteCountsBySite.get(site) ?? 0) + 1);
    }
    return noteCountsBySite;
}

// Intended for options page.
export async function getStorageUsage() {
    return {
        used: await store.getBytesInUse(null),
        total: store.QUOTA_BYTES
    };
}

// ---- Create, update, and delete ----------------------------------------------------

export function createNote(site) {
    const now = Date.now();
    return {
        id: crypto.randomUUID().slice(0, 8),
        v: NOTE_SCHEMA_VERSION,
        appVersion: APP_VERSION,
        site,
        text: "",
        created: now,
        updated: now
    };
}

export async function updateNote(note) {
    const updatedNote = {...note, updated: Date.now()};
    await store.set({[getSiteNoteKey(note.site, note.id)]: updatedNote});
    return updatedNote;
}

export async function deleteNote(note) {
    await store.remove(getSiteNoteKey(note.site, note.id));
}

// Saves new text for a note, or deletes the note when the text is empty.
// Returns the note as is. Used by the extension popup and service worker.
export async function saveNoteText(note, text) {
    if (text.trim() === "") {
        await deleteNote(note);
        return {...note, text: ""};
    }
    return updateNote({...note, text});
}

// ---- Errors ------------------------------------------------------------------------

export function describeSaveError(err) {
    const message = String(err?.message ?? "");

    if (message.includes("QUOTA_BYTES_PER_ITEM")) return "Note is too large to save.";
    if (message.includes("QUOTA_BYTES") || message.includes("MAX_ITEMS"))
        return "Storage is full. Delete some notes to make room.";
    if (message.includes("MAX_WRITE_OPERATIONS")) return "Saving too often. Wait a moment and try again.";
    return "Note could not be saved. Please try again.";
}
