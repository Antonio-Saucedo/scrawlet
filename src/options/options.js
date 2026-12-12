import {MAX_NOTE_LENGTH} from "../lib/config.js";
import {getSettings, updateSettings} from "../lib/settings.js";
import {notesOrSettingsChanged} from "../lib/storage-events.js";
import {getAllNotes, getStorageUsage, deleteNote, saveNoteText, describeSaveError} from "../lib/notes.js";
import {getConfirmation} from "../lib/dialog.js";

const APP_VERSION = chrome.runtime.getManifest().version;

const notesList = document.getElementById("notes-list");
const notesEmpty = document.getElementById("notes-empty");
const notesError = document.getElementById("notes-error");
const noteTemplate = document.getElementById("note-template");
const showBadgeCheckbox = document.getElementById("show-badge");
const storageMeter = document.getElementById("storage-meter");
const storageText = document.getElementById("storage-text");
const versionText = document.getElementById("version");
const shortcutText = document.getElementById("shortcut");
const changeShortcutButton = document.getElementById("change-shortcut");
const deleteDialog = document.getElementById("delete-dialog");

// The latest notes read from storage, and the note being edited (if any).
// While a note is being edited, storage changes update currentNotes but don't rebuild the list,
// so a change from the popup or another computer can't wipe out an edit in progress.
let currentNotes = [];
let editingKey = null;

// Note ids are only unique within a site, so the site is part of the key.
function getNoteKey(note) {
    return `${note.site}:${note.id}`;
}

function formatBytesToKilobytes(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`;
}

function showNotesError(message) {
    notesError.textContent = message;
    notesError.hidden = false;
}

function hideNotesError() {
    notesError.hidden = true;
}

function displayNotes() {
    // Sites organized in alphabetical order, then oldest to latest.
    const notes = [...currentNotes].sort((a, b) => a.site.localeCompare(b.site) || a.created - b.created);

    notesList.replaceChildren(...notes.map(createNoteElement));
    notesEmpty.hidden = notes.length > 0;

    // Put the cursor at the end of the note being edited, ready to type.
    const input = notesList.querySelector(".note-editor:not([hidden]) .note-input");
    if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
    }
}

function createNoteElement(note) {
    const noteElement = noteTemplate.content.cloneNode(true);
    const item = noteElement.querySelector(".note");
    const key = getNoteKey(note);
    const isEditing = key === editingKey;
    const isOtherBeingEdited = editingKey !== null && !isEditing;
    item.dataset.key = key;

    // Always use textContent for user input, never innerHTML, to prevent HTML/code injection.
    // Notes store only the site name, so link to its https:// home page.
    const siteLink = noteElement.querySelector(".note-site");
    siteLink.textContent = note.site;
    siteLink.href = `https://${note.site}`;
    siteLink.setAttribute("aria-label", `Open ${note.site} in a new tab`);

    noteElement.querySelector(".note-text").textContent = note.text;
    noteElement.querySelector(".note-updated").textContent = `Updated ${new Date(note.updated).toLocaleString()}`;

    const editButton = noteElement.querySelector(".note-edit");
    const deleteButton = noteElement.querySelector(".note-delete");
    // Specify which site's note each button acts on.
    editButton.setAttribute("aria-label", `Edit note for ${note.site}`);
    deleteButton.setAttribute("aria-label", `Delete note for ${note.site}`);
    // One edit at a time, so other notes can't change underneath an edit in progress.
    editButton.disabled = isOtherBeingEdited;
    deleteButton.disabled = isOtherBeingEdited;

    editButton.addEventListener("click", () => {
        editingKey = key;
        hideNotesError();
        displayNotes();
    });

    deleteButton.addEventListener("click", async () => {
        if (!(await getConfirmation(deleteDialog))) return;

        try {
            hideNotesError();
            await deleteNote(note);
        } catch (err) {
            console.error("Scrawlet delete failed:", err);
            showNotesError(`Couldn't delete the note for ${note.site}. Please try again.`);
        }
    });

    if (isEditing) setUpEditor(noteElement, note);

    return noteElement;
}

// Swaps the note's text for a textarea with Save and Cancel.
function setUpEditor(noteElement, note) {
    const editor = noteElement.querySelector(".note-editor");
    const input = noteElement.querySelector(".note-input");
    const counter = noteElement.querySelector(".note-counter");

    noteElement.querySelector(".note-text").hidden = true;
    noteElement.querySelector(".note-header .note-actions").hidden = true;
    editor.hidden = false;

    input.maxLength = MAX_NOTE_LENGTH;
    input.value = note.text;
    input.setAttribute("aria-label", `Note for ${note.site}`);

    const updateCounter = () => {
        counter.textContent = `${MAX_NOTE_LENGTH - input.value.length} characters remaining`;
    };
    updateCounter();

    const save = () => saveEdit(note, input.value.slice(0, MAX_NOTE_LENGTH));

    input.addEventListener("input", updateCounter);
    // Esc cancels and Ctrl+Enter (Cmd+Enter on Mac) saves, so editing works without a mouse.
    input.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            void finishEditing();
        } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void save();
        }
    });
    noteElement.querySelector(".note-cancel").addEventListener("click", () => void finishEditing());
    noteElement.querySelector(".note-save").addEventListener("click", save);
}

async function saveEdit(note, text) {
    if (text === note.text) {
        await finishEditing();
        return;
    }

    // Saving an empty note deletes it, the same as in the popup, so confirm first.
    if (text.trim() === "" && !(await getConfirmation(deleteDialog))) return;

    try {
        hideNotesError();
        await saveNoteText(note, text);
        await finishEditing();
    } catch (err) {
        console.error("Scrawlet save failed:", err);
        showNotesError(describeSaveError(err));
    }
}

// Leaves edit mode, shows the latest notes, and returns keyboard focus to the note's Edit button.
async function finishEditing() {
    const key = editingKey;
    editingKey = null;
    await getAndDisplayNotesAndSettings();

    const item = [...notesList.querySelectorAll(".note")].find((element) => element.dataset.key === key);
    item?.querySelector(".note-edit")?.focus();
}

async function getAndDisplayStorageUsage() {
    const {used, total} = await getStorageUsage();
    storageMeter.value = used / total;
    storageText.textContent = `${formatBytesToKilobytes(used)} of ${formatBytesToKilobytes(total)} used`;
}

async function getAndDisplayShortcut() {
    const commands = await chrome.commands.getAll();
    const openPopup = commands.find((command) => command.name === "_execute_action");
    // Empty shortcuts mean user removed it or a different extension already has it set.
    shortcutText.textContent = openPopup?.shortcut || "Not set";
}

async function getAndDisplayNotesAndSettings() {
    const [notes, settings] = await Promise.all([getAllNotes(), getSettings()]);
    currentNotes = notes;
    if (editingKey === null) displayNotes();
    showBadgeCheckbox.checked = settings.showBadge;
    await getAndDisplayStorageUsage();
}

showBadgeCheckbox.addEventListener("change", async () => {
    try {
        await updateSettings({showBadge: showBadgeCheckbox.checked});
    } catch (err) {
        console.error("Scrawlet settings save failed:", err);
        showBadgeCheckbox.checked = !showBadgeCheckbox.checked;
    }
});

// Used to open chrome:// pages since regular links can't do it.
changeShortcutButton.addEventListener("click", () => {
    void chrome.tabs.create({url: "chrome://extensions/shortcuts"});
});

// Keeps options page up to date when notes change in the popup or another synced computer.
chrome.storage.onChanged.addListener((changes, areaName) => {
    if (notesOrSettingsChanged(changes, areaName)) void getAndDisplayNotesAndSettings();
});

// Keeps extension shortcut up to date since changes to shortcut does not trigger an event.
document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void getAndDisplayShortcut();
});

versionText.textContent = APP_VERSION;
await Promise.all([getAndDisplayNotesAndSettings(), getAndDisplayShortcut()]);
