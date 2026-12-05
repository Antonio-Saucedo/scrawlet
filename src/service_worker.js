import {DRAFT_PORT_NAME} from "./lib/config.js";
import {getSettings} from "./lib/settings.js";
import {notesOrSettingsChanged} from "./lib/storage-events.js";
import {getSiteFromUrl} from "./lib/sites.js";
import {getNoteCountsBySite, saveNoteText} from "./lib/notes.js";

const BADGE_BACKGROUND = "#0038a8";
const BADGE_TEXT = "#fff";

// Set each tab's badge to its site note count.
// With the badge turned off, it clears badges without looking at any tab's address.
async function refreshBadges(tabs) {
    const {showBadge} = await getSettings();

    if (!showBadge) {
        await Promise.all(tabs.map((tab) => chrome.action.setBadgeText({tabId: tab.id, text: ""})));
        return;
    }
    const noteCountsBySite = await getNoteCountsBySite();

    await Promise.all(
        tabs.map((tab) => {
            const site = getSiteFromUrl(tab.url);
            const siteNoteCount = site ? (noteCountsBySite.get(site) ?? 0) : 0;
            const text = siteNoteCount > 0 ? String(siteNoteCount) : "";
            return chrome.action.setBadgeText({tabId: tab.id, text});
        })
    );
}

async function refreshAllBadges() {
    await refreshBadges(await chrome.tabs.query({}));
}

// Runs on install, update and browser start. Sets badge colors (they usually persist,
// but this guarantees them) and fills in badges for tabs that were already open,
// since those tabs won't trigger onUpdated until they navigate.
async function setup() {
    await chrome.action.setBadgeBackgroundColor({color: BADGE_BACKGROUND});
    await chrome.action.setBadgeTextColor({color: BADGE_TEXT});
    await refreshAllBadges();
}

// Listeners must be registered at the top level every time the service worker
// starts or Chrome won't wake it for these events.
chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);

// Tab navigated somewhere new. With the badge off, the address isn't looked at.
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    const {showBadge} = await getSettings();
    if (!showBadge) return;

    if (changeInfo.url || changeInfo.status === "complete") {
        refreshBadges([tab]);
    }
});

// Notes or settings changed.
chrome.storage.onChanged.addListener((changes, areaName) => {
    if (notesOrSettingsChanged(changes, areaName)) refreshAllBadges();
});

// The popup sends each edit here over a port, since its own pending save can be cut off
// when Chrome closes it. Each message keeps this service worker awake, so it is still
// running when the popup closes; the port then disconnects and the last edit is saved.
chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== DRAFT_PORT_NAME) return;

    let latestDraft = null;

    port.onMessage.addListener((draft) => {
        latestDraft = draft;
    });

    port.onDisconnect.addListener(async () => {
        if (!latestDraft) return;
        try {
            await saveNoteText(latestDraft.note, latestDraft.text);
        } catch (err) {
            console.error("Scrawlet draft save failed", err);
        }
    });
});
