# PaperPulse accessibility review · December 12, 2026

We tested the local production build in headless Chrome 158 on macOS with Lighthouse 12.8.2 and Node 22.24.0. The workspace includes local frontend changes beyond upstream main (50b7ff8). Raw timestamps use UTC, so these Pacific afternoon runs appear under December 13.

## Results

Each score links to a separate Lighthouse HTML snapshot. The [final summary](lighthouse/summary.json) includes the state selectors and timestamps. Each HTML file has a JSON counterpart. The [baseline](baseline.json) records the same twelve scenarios before the focus and markup changes.

| Page         | State                     |                                      Desktop 1280 × 900 |                                       Mobile 390 × 844 |
| ------------ | ------------------------- | ------------------------------------------------------: | -----------------------------------------------------: |
| My Topics    | Guest, after Escape       |          [100](lighthouse/guest-my-topics-desktop.html) |          [100](lighthouse/guest-my-topics-mobile.html) |
| My Topics    | Guest, login dialog open  |    [100](lighthouse/guest-my-topics-login-desktop.html) |    [100](lighthouse/guest-my-topics-login-mobile.html) |
| My Topics    | Signed in, populated list |      [100](lighthouse/signed-in-my-topics-desktop.html) |      [100](lighthouse/signed-in-my-topics-mobile.html) |
| Saved Papers | Guest, after Escape       |       [100](lighthouse/guest-saved-papers-desktop.html) |       [100](lighthouse/guest-saved-papers-mobile.html) |
| Saved Papers | Guest, login dialog open  | [100](lighthouse/guest-saved-papers-login-desktop.html) | [100](lighthouse/guest-saved-papers-login-mobile.html) |
| Saved Papers | Signed in, populated list |   [100](lighthouse/signed-in-saved-papers-desktop.html) |   [100](lighthouse/signed-in-saved-papers-mobile.html) |

All baseline scores were already 100. A markup review found that the two in-page Sign in buttons lacked the dialog information provided by the header Login button. Both now expose aria-haspopup and aria-controls. When the dialog opens automatically, it has no invoking button. If native focus restoration leaves focus on the document body, the app now focuses the in-page Sign in button. Styling and authentication behavior are unchanged.

## Screenshot evidence

The application screenshots were captured in a separate replay of the same states on the same build. The report images show the original Lighthouse HTML snapshots. Snapshot mode displays passed checks as a fraction. The corresponding JSON category score is 1.0 (100/100) in every case. The mobile column refers to the tested viewport. Report screenshots use a desktop viewer for readability.

| Page and state           | Desktop                                                                                                                          | Mobile                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Guest My Topics Login    | [Page](screenshots/guest-my-topics-login-desktop.png) · [Lighthouse](screenshots/guest-my-topics-login-desktop-report.png)       | [Page](screenshots/guest-my-topics-login-mobile.png) · [Lighthouse](screenshots/guest-my-topics-login-mobile-report.png)       |
| Guest My Topics          | [Page](screenshots/guest-my-topics-desktop.png) · [Lighthouse](screenshots/guest-my-topics-desktop-report.png)                   | [Page](screenshots/guest-my-topics-mobile.png) · [Lighthouse](screenshots/guest-my-topics-mobile-report.png)                   |
| Guest Saved Papers Login | [Page](screenshots/guest-saved-papers-login-desktop.png) · [Lighthouse](screenshots/guest-saved-papers-login-desktop-report.png) | [Page](screenshots/guest-saved-papers-login-mobile.png) · [Lighthouse](screenshots/guest-saved-papers-login-mobile-report.png) |
| Guest Saved Papers       | [Page](screenshots/guest-saved-papers-desktop.png) · [Lighthouse](screenshots/guest-saved-papers-desktop-report.png)             | [Page](screenshots/guest-saved-papers-mobile.png) · [Lighthouse](screenshots/guest-saved-papers-mobile-report.png)             |
| Signed In My Topics      | [Page](screenshots/signed-in-my-topics-desktop.png) · [Lighthouse](screenshots/signed-in-my-topics-desktop-report.png)           | [Page](screenshots/signed-in-my-topics-mobile.png) · [Lighthouse](screenshots/signed-in-my-topics-mobile-report.png)           |
| Signed In Saved Papers   | [Page](screenshots/signed-in-saved-papers-desktop.png) · [Lighthouse](screenshots/signed-in-saved-papers-desktop-report.png)     | [Page](screenshots/signed-in-saved-papers-mobile.png) · [Lighthouse](screenshots/signed-in-saved-papers-mobile-report.png)     |

To replay only the screenshots without replacing the recorded audits, append `--screenshots-only` to the runner command below.

## What the tests cover

The [runner](scripts/lighthouse.mjs) adapts the [December 9 script](../accessibility-2026-12-09/scripts/lighthouse.mjs) and imports its dependency loader. The [server](scripts/server.mjs) uses a temporary local MongoDB database, one synthetic paper and topic, real Passport registration, and the app's save and follow endpoints. No project environment file is needed.

Snapshot mode preserves the current dialog state across measurements. The runner checks for focus in the open dialog and then presses Escape and checks focus on the page button. Signed-in snapshots require the account control, a visible saved paper or followed topic, and a closed login dialog. An open login dialog is inapplicable to a valid signed-in session. Mobile uses Chrome viewport and touch emulation. These automated checks do not establish full WCAG conformance, physical-device behavior or screen reader usability.

## Reproduction

Use Node 22 and run npm ci in the project root. Start an isolated local mongod bound to 127.0.0.1 on port 27928 with an empty temporary data directory. Set LIGHTHOUSE_CHROME_PATH if Chrome is outside the default macOS location. The runner replaces the final snapshots on rerun.

```sh
export A11Y_TOOL_DIR="$(mktemp -d)"
npm install --prefix "$A11Y_TOOL_DIR" lighthouse@12.8.2 chrome-launcher@1.2.3 playwright@1.66.0 puppeteer-core@24.43.1
npm run build
node docs/accessibility-2026-12-12/scripts/lighthouse.mjs
MONGODB_URI=mongodb://127.0.0.1:27928 npm test
npm run lint
npm run format:check
```

The production build, ESLint and Prettier checks passed. All [72 tests](tests.txt) passed, including the database integration tests, with zero skips. Prettier passed at baseline. The new raw Lighthouse output follows the existing formatting exclusion for generated reports.
