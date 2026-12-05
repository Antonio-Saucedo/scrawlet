import {NOTE_KEY_PREFIX} from "./config.js";
import {SETTINGS_KEY} from "./settings.js";

// True when notes or settings changed in sync storage.
export function notesOrSettingsChanged(changes, areaName) {
    if (areaName !== "sync") return false;
    return Object.keys(changes).some((key) => key.startsWith(NOTE_KEY_PREFIX) || key === SETTINGS_KEY);
}
