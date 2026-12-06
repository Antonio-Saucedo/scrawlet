import {MAX_NOTE_LENGTH, SAVE_DEBOUNCE_MS, STATUS_DISPLAY_MS, DRAFT_PORT_NAME} from "../lib/config.js";
import {getSiteFromUrl} from "../lib/sites.js";
import {getNotesForSite, createNote, deleteNote, saveNoteText, describeSaveError} from "../lib/notes.js";
import {getConfirmation} from "../lib/dialog.js";

const domainDisplay = document.getElementById("current-domain");
const editor = document.getElementById("editor");
const textarea = document.getElementById("note");
const counter = document.getElementById("counter");
const status = document.getElementById("status");
const deleteButton = document.getElementById("delete-button");
const deleteDialog = document.getElementById("delete-dialog");

// Kept outside setStatus so new message can cancel the previous one's hide timer.
let hideStatusTimer;

document.getElementById("open-options").addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
});

async function getCurrentDomain() {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    return getSiteFromUrl(tab?.url);
}

// Keeps the counter and delete button updated with what's in the textarea.
function updateControls() {
    counter.textContent = `${MAX_NOTE_LENGTH - textarea.value.length} characters remaining`;
    deleteButton.disabled = textarea.value.trim() === "";
}

function setStatus(statusText, {isError = false} = {}) {
    clearTimeout(hideStatusTimer);

    // Fade out status message without clearing the text.
    if (statusText === "") {
        status.classList.remove("visible");
        return;
    }

    status.textContent = statusText;
    status.classList.toggle("error", isError);
    status.classList.add("visible");

    // Success status hide on their own. Errors remain for user benefit/action.
    if (!isError) {
        hideStatusTimer = setTimeout(() => {
            status.classList.remove("visible");
        }, STATUS_DISPLAY_MS);
    }
}

const domain = await getCurrentDomain();
domainDisplay.textContent = domain ?? "Scrawlet can't take notes on this page.";

if (domain) {
    // Support for future implementation of multiple site notes.
    const [existingNotes] = await getNotesForSite(domain);
    let note = existingNotes ?? createNote(domain);

    // The service worker saves the last draft when the popup closes, since the popup's
    // own pending save can be cut off when Chrome closes it. Chrome stops the service
    // worker after 30 seconds without messages, which closes the port, so reconnect
    // whenever it's gone.
    let draftPort = null;

    function connectDraftPort() {
        const port = chrome.runtime.connect({name: DRAFT_PORT_NAME});
        port.onDisconnect.addListener(async () => {
            draftPort = null;
        });
        return port;
    }

    function sendDraft() {
        draftPort ??= connectDraftPort();
        draftPort.postMessage({note, text: textarea.value.slice(0, MAX_NOTE_LENGTH)});
    }

    textarea.maxLength = MAX_NOTE_LENGTH;
    textarea.value = note.text;
    updateControls();

    // Ready to type as soon as the popup opens, with the cursor after any existing text.
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);

    // Kept outside the event listener so each keystroke can cancel the previous pending save.
    let saveTimer;

    async function saveNote() {
        clearTimeout(saveTimer);

        // Skip save if nothing changed. Sync storage limits writes per minute.
        const noteText = textarea.value.slice(0, MAX_NOTE_LENGTH);
        if (noteText === note.text) return;

        try {
            note = await saveNoteText(note, noteText);
            setStatus(note.text === "" ? "Note deleted." : "Note updated.");
        } catch (err) {
            console.error("Scrawlet save failed:", err);
            setStatus(describeSaveError(err), {isError: true});
        }
    }

    textarea.addEventListener("input", () => {
        updateControls();
        setStatus("");
        sendDraft();
        clearTimeout(saveTimer);
        saveTimer = setTimeout(saveNote, SAVE_DEBOUNCE_MS);
    });

    deleteButton.addEventListener("click", async () => {
        if (!(await getConfirmation(deleteDialog))) return;

        // Cancel any queued save so it can't happen after the note is deleted.
        clearTimeout(saveTimer);

        try {
            await deleteNote(note);
            note = {...note, text: ""};
            textarea.value = "";
            sendDraft();
            updateControls();
            setStatus("Note deleted.");
        } catch (err) {
            console.error("Scrawlet delete failed:", err);
            setStatus("Couldn't delete the note. Please try again.", {isError: true});
        }
    });
} else {
    editor.remove();
}
