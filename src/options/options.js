import {getSettings, updateSettings} from "../lib/settings.js";
import {notesOrSettingsChanged} from "../lib/storage-events.js";
import {getAllNotes, getStorageUsage, deleteNote} from "../lib/notes.js";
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

function formatBytesToKilobytes(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`;
}

function displayNotes(notes) {
    // Sites organized in alphabetical order, then oldest to latest.
    notes.sort((a, b) => a.site.localeCompare(b.site) || a.created - b.created);

    notesList.replaceChildren();
    notesEmpty.hidden = notes.length > 0;

    for (const note of notes) {
        const noteElement = noteTemplate.content.cloneNode(true);

        // Always use textContent for user input, never innerHTML, to prevent HTML/code injection.
        noteElement.querySelector(".note-site").textContent = note.site;
        noteElement.querySelector(".note-text").textContent = note.text;
        noteElement.querySelector(".note-updated").textContent = `Updated ${new Date(note.updated).toLocaleString()}`;

        const deleteButton = noteElement.querySelector(".note-delete");
        // Specify what site the delete button will delete a note from.
        deleteButton.setAttribute("aria-label", `Delete note for ${note.site}`);
        deleteButton.addEventListener("click", async () => {
            if (!(await getConfirmation(deleteDialog))) return;

            try {
                notesError.hidden = true;
                await deleteNote(note);
            } catch (err) {
                console.error("Scrawlet delete failed:", err);
                notesError.textContent = `Couldn't delete the note for ${note.site}. Please try again.`;
                notesError.hidden = false;
            }
        });

        notesList.append(noteElement);
    }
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
    displayNotes(notes);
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
    chrome.tabs.create({url: "chrome://extensions/shortcuts"});
});

// Keeps options page up to date when notes change in the popup or another synced computer.
chrome.storage.onChanged.addListener((changes, areaName) => {
    if (notesOrSettingsChanged(changes, areaName)) getAndDisplayNotesAndSettings();
});

// Keeps extension shortcut up to date since changes to shortcut does not trigger an event.
document.addEventListener("visibilitychange", () => {
    if (!document.hidden) getAndDisplayShortcut();
});

versionText.textContent = APP_VERSION;
await Promise.all([getAndDisplayNotesAndSettings(), getAndDisplayShortcut()]);
