# NFC Tap Log

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-nfc-tap-log/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-nfc-tap-log/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-nfc-tap-log/)

[日本語版 README](README.ja.md)

NFC Tap Log turns an NFC tag or QR code attached to a physical object into a shortcut for checking the previous maintenance/routine date and recording the next action locally in the browser.

## 🚀 Live demo

### [Open NFC Tap Log on GitHub Pages](https://ttomohisa.github.io/htmlapps-nfc-tap-log/)

GitHub Pages delivers the initial HTML. Item data, notes, history, QR generation, backup/restore, and supported Web NFC operations are handled locally in the browser. The app does not upload your records to a server.

[![NFC Tap Log screenshot](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-nfc-tap-log/)

## Features

- **Use a physical tag as the entry point** — One item + one action per NFC tag keeps the flow simple.
- **Check the previous record before doing the task** — See the last date, elapsed days, record count, and optional suggested interval.
- **Record explicitly** — Opening a tag never creates a log automatically; the user presses the record button after the real task is done.
- **Write and verify NFC tags on supported Android browsers** — Write the Portable Tag URL as an NDEF URL record, then read it back and compare the item ID, name, action, and interval.
- **Use QR as a fallback** — Generate, save, or print a QR code containing the same Portable Tag URL.
- **Manage records locally** — Search, sort, edit history, add notes, delete with Undo, and edit items without requiring NFC.
- **Back up and move data yourself** — Export history as CSV and save/restore a complete JSON backup.
- **Get a backup reminder** — The home page suggests a JSON backup after 10 records or 30 days since the first record or last export. You can dismiss it for seven days.
- **Japanese / English UI** — Both languages are included in the same HTML.
- **No runtime CDN or cloud storage** — The distributed app keeps `connect-src 'none'` and includes the QR implementation locally.

## Quick start

### Use the web demo

Open the [GitHub Pages demo](https://ttomohisa.github.io/htmlapps-nfc-tap-log/). No account or installation is required.

### Use the single HTML file

1. Save the repository-root [`nfc-tap-log.html`](nfc-tap-log.html), or build locally to generate `dist/index.html`.
2. Open the file in a current browser.
3. Local logging, history, QR generation, CSV export, and JSON backup/restore work from the saved file.

Direct NFC reading/writing is different: Web NFC requires a supported browser and a secure top-level page, so use the published HTTPS version for those actions.

## Usage

1. Select **Add an item** (or **Add item** if you already have items).
2. Enter an item name such as `Air conditioner filter` and an action such as `Cleaned`.
3. Optionally set a suggested interval and a local-only memo.
4. Create the item.
5. On a supported Android browser, select **Write to NFC tag**, review the overwrite notice, and hold the phone near the tag until writing completes.
6. Optionally select **Read back & verify** to confirm the written tag still matches the current item.
7. Save or print the QR code when you want a fallback entry point.
8. Later, tap the prepared NFC URL tag, scan the QR code, or open the item from Home.
9. After doing the real task, press the record button. On phones, a bottom record button takes over when the in-page button scrolls out of view.

Opening an NFC tag or QR code never records the task automatically.

For several labels at once, choose **Print QR labels** from the item list, select up to 24 items and print on A4 (six per page). Only the item name, action and QR are printed. When printed from a local file, batches link to the public HTTPS app. Turn off print headers and footers.

## NFC and platform behavior

Direct Web NFC is enabled only when all of the following are true:

- The browser exposes `NDEFReader`.
- The page is opened in a secure context such as HTTPS.
- The page is the top-level page, not an iframe.
- NFC is available and enabled on the device.

The direct in-page NFC flow targets compatible Android browsers. iPhone Safari does not expose the Web NFC API used by this app. A prepared NFC URL tag can still open the item page through iOS, and QR works as another entry point.

A saved `file://` copy intentionally keeps the local logging features but cannot directly read or write NFC tags.

## Home and item management

Home works without NFC. It shows suggested timing, recent records, search, and sorting.

The default **Suggested timing** sort places past-interval items first, followed by items suggested for today and then upcoming items. Search matches the item name, action label, and local memo.

If a Portable Tag URL uses an existing item ID but contains older item details than the copy edited in this browser, the browser-local item wins. NFC Tap Log does not silently overwrite local history or memos with stale tag data.

## Notes for next time

Open **Leave a note for next time**, enter what to prepare, then record the task. The newest handover by performed date stays beside the previous record until you mark it done or write a newer one. An ordinary record does not consume it. Completed notes remain in history. Undoing or deleting a record removes its handover too. Changing a record’s date can change which handover is newest. JSON backups include handovers; tag URLs, QR labels and history CSV do not. Older backups still restore.

## Backup and restore

The home page shows a backup reminder after 10 records, or 30 days since the first record or last JSON export. **Later** hides it for seven days. CSV export does not reset this reminder. The browser cannot confirm that a downloaded file was retained, so the reminder tracks the JSON download action.

**History CSV** is a flat export for spreadsheets or reporting. It is saved as UTF-8 with a BOM and is not a restore format.

**JSON backup** contains complete item settings and event history, including items that have no records yet. Restore provides two modes:

- **Add to current data** — Keep current data and add only IDs that are not already present.
- **Replace current data** — Delete current items/history and replace them with the selected backup after confirmation.

Before any database write, the app validates the app identity, backup format, IDs, dates, string limits, duplicate IDs, and event-to-item references.

## Publish with GitHub Pages

The repository includes a workflow for publishing the generated standalone HTML.

1. Push the repository to GitHub as `htmlapps-nfc-tap-log`.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Push to `main`, or run the Pages workflow manually from the Actions tab.
4. After deployment, the app is available at `https://ttomohisa.github.io/htmlapps-nfc-tap-log/`.

## Development and build layout

```text
.
├─ src/index.template.html       # Application template
├─ app.config.json               # App metadata and build settings
├─ dependencies.json             # Runtime dependency declarations
├─ dependencies.lock.json        # Pinned dependency lock
├─ build-standalone.bat          # Windows build entry point
├─ build-standalone.ps1          # Standalone HTML builder
├─ dist/index.html               # Readable single-HTML artifact
└─ dist/index.self-extract.html  # Compressed self-extracting artifact
```

Build on Windows:

```powershell
.\build-standalone.bat
```

Repository validation:

```powershell
.\scripts\check-repository.ps1
```

## Privacy and runtime network protection

The app is designed so user record data stays in the browser.

- Item names, actions, local memos, and event history are stored locally.
- NFC read/write operations use the device NFC interface; the app does not upload tag contents or history.
- QR generation runs locally and does not use an external QR service.
- JSON backup files are read and validated locally.
- The generated HTML keeps a Content Security Policy with `connect-src 'none'`.
- No analytics or telemetry are included.

The Portable Tag URL itself is not secret. Do not place passwords or sensitive information in the item name or action fields.

Clearing browser site data can remove records. Save a JSON backup if the history matters.

## Limitations

- Direct NFC reading/writing depends on Web NFC support and is primarily intended for compatible Android browsers.
- iPhone Safari cannot perform the direct in-page NFC scan/write flow used by this app.
- `file://` copies cannot directly access Web NFC; use the published HTTPS page for NFC operations.
- Records are local to each browser/device and are not automatically synchronized.
- This is not an audit-proof or tamper-resistant maintenance system.
- One NFC tag represents one item/action in the current design.
- NFC tag capacity varies. Long item/action text can make the Portable Tag URL too large for small tags.
- Clearing site data, removing the browser, or resetting the device can remove local history unless it was backed up.

## Dependencies

The application has no runtime network dependency. QR generation code is bundled into the standalone HTML; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for license details.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).

## v1.1.0

- By default **Record** saves the current time. Choose **Yesterday** or a specific local date and time to log an earlier task without editing history afterward. Future and invalid times are rejected.
- Save or restore a JSON backup before switching browsers or clearing site data. The storage guidance is under **?** on phones and desktops.

- Go straight to the item list or the item opened by a tag. On phones, the fixed record button appears when the in-page button scrolls away.
- Recent records keep the name and action at the time of recording, even after renaming an item. Switching to another item clears the unsaved note; opening a link alone never records anything.
- If another tab renamed or deleted an item, reopen it from the list before recording. Existing records and format-1 backups are unchanged.
- Find the version, license, and UTC build date under **? → About this app**.

## v1.0.3 history integrity and tag URL fixes

- The local-processing badge is hidden on phone layouts and the hero explains the workflow more directly.
- Data management prioritizes backup and restore, keeps CSV export separate, and collapses filename customization and permanent deletion until requested. Delete confirmation remains intact.
- Merging a PR into `main` triggers a tag and GitHub Release for the version in `app.config.json`, unless that release already exists. Both standalone HTML variants are attached.

- New records preserve the item name and action at the time they were logged, so later edits do not rewrite CSV history. Existing legacy records receive their previous labels when the item is first edited after upgrading; previously lost labels cannot be recovered.
- Adding a record and updating its item's timestamp now use one IndexedDB transaction.
- Merge restore stops without writing if an existing item ID has different name, action, or interval settings. Older JSON backups remain supported.
- Tag URLs are recognized when the hash changes in an already-open tab. Elapsed days use local calendar dates.

## v1.0.2 short-screen dialogs

Edit, restore, and confirmation dialogs keep Close visible while their contents and action buttons scroll inside the dialog. The background page stays still while any modal is open. The local-processing badge retains its shield. NFC, saved records, exports, and restore data handling are unchanged.

## v1.0.1 export and restore improvements

- Edit the CSV, JSON backup, or QR PNG filename before saving. The format extension stays visible and is normalized automatically; unsafe filename characters are removed or replaced.
- CSV fields that look like spreadsheet formulas are prefixed with an apostrophe. Your records and JSON backups keep their original text.
- Selecting another backup or canceling restore invalidates older file reads. Repeated Restore clicks cannot submit the same operation twice.
- Japanese UI shows EN; English UI shows JA. Both controls include localized accessible labels.

Development now follows htmlapps-template `cb908779`: `scripts/check-repository.ps1` runs dependency-free Node regression tests, builds both variants, and creates the matching repository-root `nfc-tap-log.html`. Node 24 and PowerShell are required for repository checks. Standard Cloudflare PR previews and cleanup reuse the existing `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` repository secrets; missing credentials cause a documented skip. This does not publish a Browser Kitty catalog entry.

Manual logging, backup, CSV, and QR workflows can be checked without NFC hardware. Real NFC reads/writes and physical-device verification are not covered by these cloud checks.

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.

## v1.1.1

Use public HTTPS links in downloaded QR codes by default. Including the local path requires an explicit choice for a single item and never affects batch labels.

## v1.1.2

Confirm tag creation in the header and shorten the timing hints so the record note stays clear of the mobile record button.
