# PaperPulse accessibility checks

Checked December 9, 2026 (America/Vancouver), using Microsoft Edge 158.0.4370.61 on Windows and the local production build. These are separate checks from the usability interviews and the 72 functional tests.

## Keyboard operation

All 74 keyboard checks passed at 1280 × 900 and 390 × 900. The full-page Tab traversals recorded 1,667 focus stops across the seven routes, signed out and signed in. Each stop was checked for a visible focus indicator, viewport visibility and clipping. No positive tabindex was introduced.

The task checks used Tab, Shift+Tab, Enter, Space, arrow keys, Home, End and Escape. They covered registration and login, modal dismissal and focus restoration, account navigation, paper search and pagination, university autocomplete, saving and editing notes/status, topic following and review, removal confirmations, ranking tabs and filters, university comparison, chart readouts, empty search results and error/retry. All ten Analysis data tables were opened, scrolled and closed with the keyboard at both widths. Account menu targets and the horizontally scrolling ranking table received additional checks after the final layout fix.

Evidence: [core keyboard checks](keyboard.json), [additional keyboard checks](keyboard-additional.json), [mobile login focus](screenshots/login-focus-390.png), [mobile account menu](screenshots/account-contrast-390.png), [ranking table after keyboard scrolling](screenshots/ranking-table-scroll-390.png).

## Axe

Axe-core 4.14.0 scanned 74 route/interaction states. It reported **zero automatic violations** after the fixes. The rule tags were WCAG 2 A/AA, WCAG 2.1 A/AA, WCAG 2.2 AA and best practice. No rules or elements were excluded to obtain this result.

The scans include public and authenticated views of Home, Papers, Analysis, Rankings, Saved Papers, My Topics and Settings; dialogs; autocomplete; saved-paper editing and confirmation; followed-topic views; all ranking categories; and controlled empty/error states. Private actions used real Passport sessions and separate temporary MongoDB databases. Public records came from the running local app. The temporary databases were deleted after each run; existing reader accounts and saved data were not changed.

The tools also returned **review items**, retained in the raw output. These were reviewed separately:

| Review item                                   | Evidence and decision                                                                                                                                                                                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SVG text backgrounds and short numeric labels | All 107 chart text nodes were checked at each width. Computed text contrast against the paper background is 16.60:1. Rendered labels were inspected separately from colored marks.                                                               |
| Text in open menus/autocomplete               | Foreground and actual opaque background colors were checked, including focused menu links and highlighted suggestions. All measured text combinations exceed 4.5:1.                                                                              |
| Mobile table text outside a scroll region     | The table was focused and scrolled with arrow keys. Visible text uses the ink, muted-ink and accent colors, measuring 16.60:1, 6.88:1 and 9.54:1 against the paper. Clipped columns remain reachable by scrolling.                               |
| × icon buttons and accessible names           | The × glyph is an icon, hidden from assistive technology. Each button retains its descriptive name, such as “Clear university filter” or “Remove paper title filter”. It is not a visible word that needs to be repeated in the accessible name. |

The six categorical chart colors now have contrast from 3.31:1 to 9.54:1 against the paper. Exact values are also available through keyboard readouts and data tables; hue is not the only source of information.

Evidence: [initial public-page scans](axe-before.json), [core final scans](axe-after.json), [additional final scans](axe-additional.json), [computed contrast checks](contrast-review.json).

## Lighthouse

Lighthouse 12.8.2 ran all four categories on the production build. All **20 accessibility scores were 100**. The HTML and JSON outputs retain the other category scores separately; performance and SEO were not the subject of these fixes. These local runs are not deployment or controlled performance benchmarks.

| Page/state                                 | Desktop accessibility | Mobile accessibility |
| ------------------------------------------ | --------------------: | -------------------: |
| Home, signed out                           |                   100 |                  100 |
| Papers, signed out                         |                   100 |                  100 |
| Analysis, signed out                       |                   100 |                  100 |
| Rankings, signed out                       |                   100 |                  100 |
| Saved Papers, signed out                   |                   100 |                  100 |
| My Topics, signed out                      |                   100 |                  100 |
| Settings, signed out                       |                   100 |                  100 |
| Saved Papers, signed in with a saved paper |                   100 |                  100 |
| My Topics, signed in with a followed topic |                   100 |                  100 |
| Settings, signed in                        |                   100 |                  100 |

Evidence: [all scores](lighthouse/summary.json), [desktop Analysis report](lighthouse/guest-analysis-desktop.html), [mobile Rankings report](lighthouse/guest-rankings-mobile.html), [signed-in My Topics report](lighthouse/signed-in-my-topics-mobile.html). All other reports are in [lighthouse](lighthouse/).

## Fixes and verification

| Finding                                                                                               | Change                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repeated navigation preceded the content                                                              | Added a first-focus skip link and a focusable content destination on every route.                                                                                         |
| The month input's internal fields lacked a consistent outer focus indicator                           | Added an outline for focus within the native month input.                                                                                                                 |
| Cancelling sign-out returned focus to the document body                                               | Return focus to Account on cancellation, or Login after signing out.                                                                                                      |
| The account popup could extend past the left edge on a narrow screen                                  | Anchor the narrow-screen popup to the masthead; check all four targets fit.                                                                                               |
| Chart focus changed segment positions during rerender                                                 | Derive segment offsets from the data instead of accumulating state in the render callback. The keyboard test verifies geometry stays unchanged across every focused mark. |
| A named topic chart had no supporting ARIA role; data table scrolling needed an explicit focus target | Added the group role and named keyboard-focusable table regions.                                                                                                          |
| Loading/saving button text differed from its accessible name                                          | Use the current visible button label in its accessible name.                                                                                                              |
| Two chart category colors fell just below 3:1 against the paper                                       | Darkened those colors and measured the complete palette.                                                                                                                  |

The content and application logic inside My Topics and Saved Papers were preserved. Shared navigation, focus styles and accessible names were checked on those routes too.

The 72 functional tests also passed, including the real MongoDB integration tests. ESLint, Prettier and the production build passed. The scope is Edge on Windows at the two stated viewport sizes. No participant retest or screen-reader user study was conducted, and these results are not a WCAG conformance certification.

## Repeat the checks

The December 9 results above describe the original four-item account menu. The current keyboard scripts check Saved Papers and My Topics in the main navigation, Settings and Sign out in the account menu, and focus after dismissing the automatic sign-in dialog on both personal pages. The commands below save new results outside the repository to preserve the original evidence.

Start the normal backend with the repository's configured `.env`, and build the frontend with `npm run build`. Keep audit-only packages outside the repository:

```powershell
$env:A11Y_TOOL_DIR = Join-Path $env:TEMP 'paperpulse-a11y-tools'
$env:A11Y_OUTPUT_DIR = Join-Path $env:TEMP 'paperpulse-a11y-results'
npm install --prefix $env:A11Y_TOOL_DIR --no-audit --no-fund axe-core@4.14.0 lighthouse@12.8.2 playwright@1.62.1
node docs/accessibility-2026-12-09/scripts/audit.mjs
node docs/accessibility-2026-12-09/scripts/additional.mjs
node docs/accessibility-2026-12-09/scripts/contrast.mjs
node docs/accessibility-2026-12-09/scripts/lighthouse.mjs
```

The scripts use installed Microsoft Edge and a disposable test origin. `PAPERPULSE_API_URL` can override the public-data API at `http://localhost:3000`; `LIGHTHOUSE_CHROME_PATH` can override the Edge executable. The `.env` must permit creation and cleanup of databases named `paperpulse_a11y_test_<random>`. No credentials or session cookies are included in the evidence files.

The baseline is commit `139ee976e14fc0d427d006514e30a9813f54d6fa` plus the local accessibility fixes listed above. [manifest.json](manifest.json) records the tested source/build hashes and tools. Generated Lighthouse outputs are left in their original format.
