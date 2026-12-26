# APP_SPEC.md

## v1.1.0 — Recording workspace

- A recorded handover belongs to its event, not the tag or the item memo. Display only the newest event with a nonempty handover, ordered by performed time, creation time and stable ID. Completing it hides the prompt without deleting its text; ordinary records do not consume it. An earlier handover is not displayed in place of a completed newer one. Reopening the same item does not create an event.

- The brand title has one typographic style in Japanese and English. The desktop local-processing badge remains outside the header, in its original position. Informational storage/retention copy appears in Help, not as separate cards on Home.
- A new record defaults to Now. Yesterday refers to the previous local calendar day; a custom local time must be real and not in the future. The event stores the actual performed time and a separate creation timestamp. The latest performed event, not the last insertion, determines elapsed days and next suggested timing. Undo affects only the newly added event.

- Enter the home list or the deep-linked item directly, without a repeated introduction. Keep the NFC icon, item groups, status colors, input boundaries, and phone record bar. When the in-page record button is fully visible, hide the duplicate fixed bar; bring it back when the button scrolls away.
- Do not show the version in the header. Desktop footer: version, MIT License and repository. Keep version, license and the actual UTC build time in the final Help disclosure on all screens.
- Item creation and NFC tag writing are separate actions. The same-item note survives redraws; switching items clears the previous unsaved note. The five most recent records favor saved event labels and fall back for older records.
- Record insertion re-reads the item inside the write transaction, preserves concurrent settings edits and refuses a missing item or changed name/action before inserting history. The 1.2-second double-tap guard is per item in the current tab; it must not discard a record for a different item.

## v1.0.3 — Backup reminder

- Show a small reminder in the home data-management panel after 10 records or 30 days since the first record if no JSON export is recorded. After an export attempt, show it again after 10 additional records or 30 days.
- The reminder is not a notification service. It is evaluated locally when the home data refreshes, with no network activity or background scheduling.
- "Later" stores a seven-day snooze in localStorage, and deletion of all records clears this baseline.
- Only initiating a JSON download updates the baseline; CSV export, QR export and failed JSON downloads do not. Browsers cannot confirm whether a user retained the downloaded file.
- Keep export and restore format 1 and the existing data management controls unchanged.

## Phone footer and final Help metadata

- Hide only the informational footer at 820px and below; preserve functional tabs/actions.
- Move existing lower build disclosure intact to the final scrollable Help content. Keep metadata available on phone and desktop; preserve keyboard activation and existing modal scroll behavior.
- Existing equivalent local-processing badges remain `Fully local processing`; privacy text, runtime, versions and dependencies stay unchanged.

## 1. Product identity

- **Name:** NFC Tap Log
- **Version:** v1.1.2
- **Repository:** `ttomohisa/htmlapps-nfc-tap-log`
- **One-sentence purpose:** Turn a tag URL attached to a physical object into a shortcut for checking the previous maintenance/routine date and recording the next action locally.
- **Primary users:** Individuals recording lightweight recurring work such as cleaning, replacement, inspection, watering, and replenishment.
- **Release artifacts:** `dist/index.html` and `dist/index.self-extract.html`

## 2. Product principle

NFC Tap Log is not a general NFC reader/writer. The NFC tag is only the physical entry point to one object and one action.

```text
physical object
  -> NFC tag URL
  -> item screen
  -> check previous record
  -> press one record button
  -> history stays in this browser
```

The tag never stores the event history. History belongs to the local browser database.

## 3. v1.0.2 scope — Reachable short-screen dialogs

- Lock both document roots only while a native modal is open; closing the last modal restores normal page scrolling.
- Keep the working Help header/body layout. Item Edit and Event Edit keep Close above one scrollable form, with full-height fields and actions in the same scroll flow. Restore uses the same fixed-header shell with its existing preview, mode choices, and actions in one scrollable body. Do not reserve a fixed three-button footer.
- Bound generic confirmation to the viewport, with a nonshrinking header and one scrollable message/actions body; retain mobile safe-area padding.
- Preserve dialog cancellation, focus restoration, NFC/data/export/restore handlers, and the existing shield badge.
- At desktop and JA/EN 393×252, verify Close remains visible after scrolling/Tab, every field and action can be reached, background wheel does not scroll the page, and cancellation preserves the synthetic item/history. For Restore, load a valid synthetic backup, keep the default Add mode, reach Cancel and Restore by Tab, then cancel without applying; the existing item/history must remain unchanged. These UI checks do not verify physical NFC or a mobile keyboard.

### Preserved v1.0.1 scope — Safer exports and restore

- Keep the v1.0.0 logging and Portable Tag/backup formats compatible.
- Let users edit CSV, JSON backup, and QR PNG filenames before export. Show the fixed extension separately, remove unsafe path/control characters, normalize extensions, keep Unicode, and fall back to a safe filename when empty.
- Protect CSV fields against spreadsheet formula interpretation with a leading apostrophe. Do not alter stored values or JSON backups.
- A newer restore file selection or cancellation invalidates any earlier asynchronous file read. A failed/oversized replacement clears the old restore preview. Repeated Restore clicks must not apply the same operation twice; controls remain locked during restore.
- Use v1.0.1, EN in Japanese UI / JA in English UI, localized language title/aria and Help, and the existing accurate local-processing badge.
- Adopt htmlapps-template cb908779682fa315ccd0f1eb58549f6c208f36f0 build/root-HTML behavior and standard Cloudflare PR preview/cleanup using existing repository credentials only.
- Do not publish this app to the Browser Kitty catalog as part of this change.

### Preserved v1.0.0 stable-release scope

v1.0.0 freezes the core NFC Tap Log workflow as the first stable release. The focus is final regression, release assets, documentation accuracy, and preserving the simple “tap → check previous → record” flow rather than adding another major feature.

Required:

- Keep Portable Tag, local database, backup, NFC, QR, interval, and history formats compatible with v0.9.0.
- Use stable product copy; version belongs to About and the desktop footer.
- Header metadata must describe the app itself: Japanese `NFCタグで、作業履歴を記録`, English `Log routine work with NFC tags`.
- Keep general-user privacy text plain; implementation details such as IndexedDB belong in technical documentation rather than primary cards.
- Preserve mobile bottom-sheet dialogs, fixed record action, safe-area padding, and toast placement from the release candidate.
- Preserve sufficient tap areas, long-name wrapping, keyboard/focus behavior, and Japanese/English parity.
- Preserve the empty, loading, success, warning, failure, and destructive-confirmation states.
- Verify NFC unsupported, insecure context, iframe, permission rejection, NFC unavailable, write/read failure, mismatched tag, malformed tag, and cancellation states remain understandable.
- Verify backup validation, Add/Replace restore, delete-all confirmation, and CSV/JSON exports.
- Keep README.md and README.ja.md in the established Browser Kitty repository format and include current screenshots.
- Include `assets/screenshot.png` and `assets/screenshot-en.png` captured from the current UI with no modal or error state left open.
- Keep `connect-src 'none'`, no analytics/telemetry, and no runtime CDN/API dependencies.
- Produce and verify both readable and self-extracting single-HTML artifacts.

Not in v1.0.0:

- Cloud sync, accounts, household/team sharing, or server storage.
- Push notifications or scheduled reminders.
- Multi-action tags.
- NFC hardware serial-number tracking.
- Low-level NFC protocols outside NDEF.
- New data formats or migrations that would make v0.9.0 backups incompatible.

## 4. NFC read contract

Supported general scan path:

```text
published HTTPS page
-> supported Android browser exposes NDEFReader
-> user selects "Read NFC tag"
-> explicit "Start reading"
-> browser permission prompt if needed
-> scan is scheduled
-> user holds a compatible NDEF tag near phone
-> reading event fires
-> app validates an NFC Tap Log URL record
-> user opens the matching item
```

Supported verification path:

```text
item screen (or successful write)
-> "Verify this NFC tag"
-> scan tag
-> validate Portable Tag URL
-> compare id + name + action + interval
-> show exact match or mismatch
```

Opening a tag never creates a log automatically. The user must still press the item's record-action button after doing the real task.

## 5. NFC availability rules

Direct NFC reading/writing is available only when all of the following are true:

- The page is not opened through `file://`.
- `window.isSecureContext` is true.
- The app is running as the top-level page, not inside an iframe.
- `NDEFReader` exists in the page environment.

If any condition fails, the core logging and tag URL features remain usable. Do not show a non-working NFC action without explanation.

The application does not promise Web NFC on iPhone Safari. iPhone users can still open a prepared NFC URL tag through the OS and use the same local logging UI.

## 6. NFC scan handling

The reader uses:

```js
const ndef = new NDEFReader();
await ndef.scan({ signal });
```

The application registers both:

```text
reading
readingerror
```

The scan is canceled with `AbortController` when the user closes/cancels the flow or when a tag result has been handled.

Common scan-start errors:

- `NotAllowedError`: permission rejected/unavailable.
- `NotSupportedError`: compatible NFC/Web NFC unavailable.
- `InvalidStateError`: another scan is already active.
- `AbortError`: user cancellation; not shown as an error.
- Other exceptions: generic explanation plus collapsed technical detail.

A `readingerror` event means a nearby tag could not be read reliably; present a retry state rather than a developer exception.

## 7. NFC Tap Log tag detection

The reader inspects NDEF records and only processes URL records.

A tag is considered an NFC Tap Log tag when:

1. A URL record can be decoded as UTF-8.
2. The URL has the same origin and path as the currently running NFC Tap Log page.
3. Its fragment passes the Portable Tag validation contract.

The application must never automatically navigate to arbitrary URLs found on NFC tags.

Result classes:

- **valid** — current app URL + valid Portable Tag payload.
- **malformed** — current app URL but invalid/unsupported Portable Tag payload.
- **not-app** — no usable NFC Tap Log URL record.

## 8. Read-back verification

Verification compares the scanned portable fields to the item currently being verified:

```text
id
name
actionLabel
intervalDays
```

A matching ID with an older name/action/interval is a mismatch. This intentionally detects tags that were written before the item was edited.

Local-only memo and event history are not tag fields and are not part of verification.

## 9. Portable tag URL

Conceptual form:

```text
<current-page-url>#v=1&i=<id>&n=<base64url-utf8>&a=<base64url-utf8>&d=<days>
```

Rules:

- `v` must be `1`.
- `i` is a URL-safe random ID generated from cryptographically secure random bytes.
- `n` is the item name encoded as UTF-8 then Base64URL.
- `a` is the action label encoded as UTF-8 then Base64URL.
- `d` is optional and must be an integer from 1 to 3650.
- Maximum decoded item name: 60 characters.
- Maximum decoded action label: 40 characters.
- Unknown fields are ignored.
- Unknown versions, malformed Base64URL, invalid IDs, and over-limit payloads are rejected.
- The fragment is not secret and must not contain passwords or sensitive information.

## 10. Data model

### `items`

```text
id
name
actionLabel
intervalDays | null
memo
createdAt
updatedAt
```

### `events`

```text
id
itemId
performedAt
note
nextNote? / nextNoteDone?
source
createdAt
```

When an item is first imported through in-app Web NFC scanning, a later manual record from that opened item may use `source: "web-nfc"`.

The NFC hardware serial number is not persisted or used as an identity.

## 11. Persistence and privacy

- Items/events remain in IndexedDB.
- Language preference may use localStorage.
- NFC read/write operations happen through the local device NFC API.
- No tag payload or log history is sent to a server.
- No runtime CDN, API, analytics, telemetry, remote font, or tracking request.
- Keep the template CSP with `connect-src 'none'`.

“Fully local processing” remains accurate for user records: Web NFC is a local device API, not a network upload.

## 12. UX

- Mobile-first from 320 px upward.
- Home exposes a reader action only when Web NFC is actually available.
- The empty state can also scan an existing NFC Tap Log tag, allowing import before local items exist.
- Item detail exposes a separate verification action.
- The scan dialog tells the user to hold the phone close to the tag.
- Cancel remains available while scanning.
- Valid general scans show the item name/action before opening it.
- Verification success is explicit.
- Mismatch is a warning, not a destructive error.
- Unsupported tags are left untouched.
- Raw exception detail remains collapsed.
- No emoji UI icons; use SVG.

## 13. Browser target

Core logging continues to target current Chromium, Firefox, and Safari where IndexedDB is available.

Direct NFC reading/writing targets environments that expose Web NFC, principally supported Android Chromium browsers in a secure top-level context. `file://` remains useful for all non-NFC features but intentionally cannot scan/write tags.

## 14. Security

Portable tag input remains untrusted.

- Render tag/user strings as text, never HTML.
- Validate URL-fragment payloads before persistence.
- Never auto-navigate to arbitrary URLs from NFC content.
- Never create a log event merely because an NFC tag was scanned/opened.
- Do not use NFC hardware serial numbers as application identity.
- Do not expose a generic free-form NDEF reader/writer.
- Direct NFC writing still writes only the app-generated Portable Tag URL for the currently open item.

## 15. QR fallback

The QR code is a second physical entry point to the same portable tag data. Hosted tags and QR codes use the same URL. In a downloaded copy, QR generation keeps the tag fragment but defaults to the public HTTPS base; the separate local tag URL field stays unchanged.

```text
NFC URL ─┐
          ├─> same tag data -> item screen -> explicit record action
QR code ─┘
```

The QR preview is generated locally. Saving creates a PNG on the device. Printing uses a print-only label layout with the item name, action label, and QR code. QR generation does not create a log event.

From the Home list, **Print QR labels** opens a searchable item picker. Selections survive filtering and reset when closed. A batch holds 1–24 labels, six per A4 portrait page; each prints only the name, action and four-module-quiet-zone QR containing the same portable fields as the individual label. Item/record/next-time memos and history are excluded. Generation errors stop the whole batch instead of silently omitting a label. A downloaded copy always uses the public HTTPS link for batches and describes this before printing. The original single-item label remains available.

The QR code is not a secret. Anyone who can see/scan it can obtain the embedded tag URL and its portable display fields.

## 16. In-app help

Help must explain:

- How to create a tag entry and record work.
- Opening/scanning a tag does not create a log automatically.
- Supported Android browsers can read and write NFC tags from the HTTPS version.
- iPhone Safari and unsupported browsers can still open a prepared URL tag through the OS; direct in-page Web NFC is not provided there.
- Local HTML cannot perform direct NFC reading/writing.
- Existing NDEF content is overwritten when a write is confirmed.
- Verification detects an old/different tag after item details change.
- Records remain in this browser and may disappear if site data is removed.

## 17. Backup / restore contract

JSON backup shape:

```json
{
  "formatVersion": 1,
  "app": { "slug": "nfc-tap-log", "version": "1.1.0" },
  "exportedAt": "ISO-8601 timestamp",
  "items": [],
  "events": []
}
```

Restore validation is fail-closed. A file is rejected before database writes when it has the wrong app slug/version format, malformed item/event data, duplicate IDs, or an event whose `itemId` is absent from the backup item set.

Merge mode preserves existing browser-local objects for colliding stable IDs and only adds new item/event IDs. Replace mode clears both object stores and writes only the validated backup, after a second confirmation.

CSV export is intentionally not a restore format. It is a flat history export with item context for spreadsheet/report use.

All file parsing, export generation, validation, and IndexedDB writes happen locally in the browser.

## 18. Build acceptance

- Update `app.config.json`, `APP_SPEC.md`, `README.md`, `README.ja.md`, `CHANGELOG.md`.
- Include `assets/screenshot.png` and `assets/screenshot-en.png` from the final UI.
- Keep `assets/favicon.svg` as the canonical favicon/header icon with visible “NFC” text.
- Bundle the QR generation engine into the HTML source; it must not be loaded from a runtime CDN.
- Document the bundled QRCode for JavaScript/qrcode-terminal vendor code in `THIRD_PARTY_NOTICES.md`.
- Keep required template/standalone markers.
- `scripts/check-repository.ps1` should pass on the target Windows environment.
- Both standalone artifacts build and verify.
- Generated HTML has no unresolved placeholders or runtime external resources.
- Static checks must confirm the reader uses `NDEFReader.scan({ signal })`, handles `reading` and `readingerror`, never navigates arbitrary scanned URLs, compares all Portable Tag fields during verification, and generates QR codes from the same `buildTagUrl()` value used by NFC.

## 19. Automated and hardware-free checks

Run the PowerShell preflight and `scripts/check-repository.ps1`; the latter includes `node --test tests/app-regressions.test.cjs`, `tests/dialog-layout.test.cjs` for source/readable/root/self-extracted HTML, and both single-HTML builds. A normal build also emits `nfc-tap-log.html` at the repository root.

The cloud browser can verify manual creation, history recording, Undo, custom filename CSV/JSON/QR exports, synthetic backup validation/restore, reload persistence, language switching, and Help. Real NFC reading, tag writing, read-back verification, and Android/iPhone hardware behavior require physical devices and are NOT RUN by cloud-browser checks. No NFC permission or tag-write request is needed for the hardware-free path.

The read-only `browser-checks.yml` CI job installs pinned Playwright 1.55.0 and exercises normal controls with synthetic data at Chromium viewports 1280×900 and 320×640. This is emulated layout coverage, not a physical mobile/NFC test. It does not request NFC/camera/microphone permissions. Header language/Help targets are at least 44px; version is available in Help on all sizes.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.1 — Interaction requirements

Use public HTTPS links in downloaded QR codes by default. Including the local path requires an explicit choice for a single item and never affects batch labels.

## v1.1.2 — Interaction requirements

Confirm tag creation in the header and shorten the timing hints so the record note stays clear of the mobile record button.
