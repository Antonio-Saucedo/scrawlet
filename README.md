# Scrawlet

[![CI](https://github.com/Antonio-Saucedo/scrawlet/actions/workflows/ci.yml/badge.svg)](https://github.com/Antonio-Saucedo/scrawlet/actions/workflows/ci.yml)

Private sticky notes for any website. Write a note once and see it every time you come back.

![Scrawlet popup showing a note on netflix.com](store-assets/scrawlet-screenshot-1.png)

## Features

- **One note per website.** Open Scrawlet on any site and type. Notes save automatically as you write.
- **See where you have notes.** A small count on the toolbar icon shows when the site you're on has a note. You can turn
  this off.
- **All your notes in one place.** The options page lists every note. Edit or delete any of them, or click a site to open it.
- **Syncs with Chrome.** If you use Chrome sync, your notes follow you to your other Chrome browsers.
- **Keyboard friendly.** Press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> to open Scrawlet, and use it fully without a
  mouse.
- **Light and dark mode.** Follows your system setting.

Notes belong to a site (for example, `github.com`), so the same note appears on every page of that site. `www.` and
non-`www.` versions of a site share one note. Each note can be up to 1,000 characters.

## Install

**Chrome Web Store:** [Install Scrawlet](https://chromewebstore.google.com/detail/scrawlet/epdobeaojgbkjmcmkhhljicdepadgfgj)

**Manual install:** download the zip from the [latest release](https://github.com/Antonio-Saucedo/scrawlet/releases/latest). Manual
installations don't update automatically; see the release notes for steps.

**From source:** see [Development](#development), then load the built extension with **Load unpacked**.

Scrawlet requires Chrome 130 or later.

## Privacy

Your notes are stored by Chrome, and sync to your other Chrome browsers if you use Chrome sync. Scrawlet itself sends
nothing to the developer or to any server, and has no analytics, tracking or ads.

| Permission | Why Scrawlet needs it                                                                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`  | Saves your notes and settings, and lets Chrome sync them to your other browsers.                                                                                                    |
| `tabs`     | Reads the current tab's address to show that site's note, and updates the toolbar count as you browse. With the count turned off, Scrawlet only reads the address when you open it. |

Read the full [privacy policy](https://antonio-saucedo.github.io/scrawlet/privacy).

## Development

### Requirements

- [Node.js](https://nodejs.org/) 22 or later
- Google Chrome 130 or later

### Getting started

```sh
git clone https://github.com/Antonio-Saucedo/scrawlet.git
cd scrawlet
npm ci
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the `dist/unpacked`
folder.

While developing, you can load the `src` folder instead, so changes only need a reload rather than a rebuild. Test the
built copy before a release, since that's exactly what gets uploaded.

### Scripts

| Command                | What it does                                                 |
| ---------------------- | ------------------------------------------------------------ |
| `npm test`             | Runs the unit tests and re-runs them when files change.      |
| `npm run test:run`     | Runs the unit tests once.                                    |
| `npm run lint`         | Checks the code with ESLint.                                 |
| `npm run format`       | Formats every file with Prettier.                            |
| `npm run format:check` | Checks formatting without changing files.                    |
| `npm run build`        | Copies `src/` to `dist/unpacked/` and zips it for the store. |
| `npm run release`      | Runs lint, the format check and the tests, then builds.      |

Every push to `main` and every pull request runs the same checks on GitHub Actions.

### Project structure

```
scrawlet/
├── src/                        # the extension; the only folder that gets zipped
│   ├── manifest.json
│   ├── service_worker.js       # toolbar badge and saving the popup's last edit
│   ├── popup/                  # the note editor that opens from the toolbar
│   ├── options/                # all notes (edit, delete), settings, storage usage
│   ├── lib/                    # shared code, covered by unit tests
│   │   ├── config.js           # limits, key prefix, timings
│   │   ├── notes.js            # reading, saving and deleting notes
│   │   ├── settings.js         # settings with defaults
│   │   ├── sites.js            # turns a URL into a site key
│   │   ├── storage-events.js   # decides which storage changes matter
│   │   └── dialog.js / .css    # confirmation dialog
│   └── icons/
├── tests/                      # Vitest tests and a fake chrome.* API
├── scripts/build.js            # build and zip
├── docs/privacy.md             # privacy policy, served by GitHub Pages
└── design/                     # icon source files (not shipped)
```

### How it works

- **Storage.** Each note is its own item in `chrome.storage.sync`, under a key like `note:github.com:3f9a1c2e`. The
  `note:` prefix separates notes from other data such as `settings`, and keeping notes as separate items keeps each one
  well under Chrome's 8 KB per-item limit.
- **Saving.** The popup saves one second after you stop typing. Chrome can close a popup before a pending save finishes,
  so the popup also sends each edit to the service worker over a port; when the popup closes, the service worker saves
  the last edit it received.
- **Badge.** The service worker counts notes per site from their storage keys and sets each tab's badge, updating when a
  tab navigates or when notes or settings change.

### Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/Antonio-Saucedo/scrawlet/issues). If you open a pull
request, please run `npm run release` first so lint, formatting and tests all pass.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) © Antonio Saucedo
