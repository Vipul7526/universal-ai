# Universal AI Message Sender

A Chrome Manifest V3 extension that submits one exact custom message repeatedly to open ChatGPT, Gemini, and Claude tabs. Each platform is tracked by an independent session.

## Install

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select this repository folder.
5. Open the extension popup and click **Open Dashboard**.
6. Open and sign into each supported AI website in a separate tab.

## Use

1. Enter exactly one message; the extension does not rewrite it.
2. Choose 10, 50, 100, 200, 500, or a custom count.
3. Select one or more platforms.
4. Choose single-conversation or separate-conversation mode.
5. Configure delay and response timeout.
6. Confirm and start. Use each platform card to pause, resume, or stop it independently.

## Architecture

- `background/task-manager.js`: persisted sessions and independent platform execution.
- `content/content.js`: visible composer/send-button automation on supported websites.
- `adapters/`: platform adapter definitions.
- `dashboard/`: configuration, progress, logs, presets, and controls.

## Safety and limitations

- The extension uses only visible website controls and does not extract credentials or call hidden/private APIs.
- Custom counts are limited to 10,000 by the interface.
- Keep a supported AI tab open. If it closes, that platform stops with an error.
- Normal response completion detection depends on visible stop/cancel controls and may change when a platform updates its UI.
- Reloads and service-worker restarts never automatically resume sending. Running sessions are restored as paused; the user must explicitly resume.
- Separate-conversation mode requires an identifiable visible new-conversation control.
- CAPTCHAs and account restrictions are never bypassed.

## Development notes

The extension contains no build step. JavaScript modules are loaded as browser module scripts where supported. Reload the unpacked extension after source changes.

## Compatibility testing

Run live tests with 1–3 repetitions only. Verify:

1. ChatGPT 3 repetitions.
2. Gemini 3 repetitions.
3. Claude 3 repetitions.
4. All platforms selected together.
5. Independent progress values.
6. Pause/resume/stop.
7. Popup closure and tab closure.
8. Reload recovery.
9. Single and separate conversation modes.
10. Missing tab, missing composer, timeout, and duplicate-request handling.

## Privacy

Messages and settings are stored only with `chrome.storage.local`. No message or account data is transmitted to a developer server.
