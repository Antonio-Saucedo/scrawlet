export const SETTINGS_KEY = "settings";
const store = chrome.storage.sync;

// All default settings. New settings are added here along with default values.
const DEFAULT_SETTINGS = {showBadge: true};

// Saved values override defaults.
export async function getSettings() {
    const {[SETTINGS_KEY]: saved} = await store.get(SETTINGS_KEY);
    return {...DEFAULT_SETTINGS, ...saved};
}

export async function updateSettings(changes) {
    const updated = {...(await getSettings()), ...changes};
    await store.set({[SETTINGS_KEY]: updated});
    return updated;
}
