# PaperPulse — Discover and Track University Research

PaperPulse helps students and researchers find papers, keep a private reading list, and follow research topics. It indexes 2026 publications with university affiliations in the United States or Canada. Paper details link to the original publication when a link is available.

[Live application](https://paperpulse.up.railway.app/) · [Source code](https://github.com/infiniwire/CS5610-P3) · [Presentation slides](https://docs.google.com/presentation/d/1-Wb3bF-cQ0_Dj9BkOcp4qgJsg0uFDE2gsVt0IWQt-4c/edit?usp=sharing) · [Quick start](#run-locally) · [Accessibility results](#accessibility)

| Project information  | Details                                                        |
| -------------------- | -------------------------------------------------------------- |
| University           | Northeastern University                                        |
| Course               | CS 5610 — Web Development                                      |
| Class link           | https://johnguerra.co/classes/webDevelopment_online_fall_2026/ |
| Public narrated demo | <!-- Add the public video URL here. -->                        |

![PaperPulse Papers page with search fields, university and month filters, and research paper results](assets/paperpulse-papers.jpg)

## Authors

| Author    | Main contributions                                                                       |
| --------- | ---------------------------------------------------------------------------------------- |
| Sheng Qin | Paper discovery, saved papers, authentication, and research analytics                    |
| Tian Yuan | Research topic tracking, followed topics CRUD, recent papers, and university comparisons |

## Project objective

A student working on a literature review needs to find relevant papers, remember what they have read, and check for new work without rebuilding the same search each week. PaperPulse connects those tasks. A researcher can also compare universities within a topic and month, then inspect the publications behind the numbers.

## How to use PaperPulse

You can browse **Papers**, **Rankings**, and **Analysis** without an account. Register or sign in to save personal notes, reading progress, and followed topics.

1. **Find a paper.** Open **Papers** and search by title, author, or topic. Narrow the results by university and month. Sort by citation count or remove individual filters to adjust the search.
2. **Build a reading list.** Open a paper's details and save it. In **Saved Papers**, add a note, set the status to **Unread**, **Reading**, or **Read**, and filter by status. Remove a paper when you no longer need it in your list.
3. **Follow a topic.** In the version in this repository, open a paper's details and follow its primary topic, or search for a topic in **My Topics**. Add a personal note or unfollow the topic at any time.
4. **Review new work.** In **My Topics**, select a followed topic to see recent papers. Recording a review updates the topic's last-reviewed time. It leaves individual paper reading statuses unchanged.
5. **Compare universities.** Select a topic and month to compare publication counts. In **Rankings**, inspect the selected metric and its calculation. Use **Analysis** to explore publication and citation patterns.

Rankings describe the papers in the stored collection. A high publication count measures output within that collection and does not establish research quality.

## Design and usability

The layout borrows from academic publications. **Latin Modern Roman** uses regular, bold, and italic styles to distinguish text, headings, and supporting information. A warm paper background (`#fffefb`), dark text (`#211d19`), and deep red links (`#7b2923`) keep long lists readable. Thin rules separate sections. Persistent navigation keeps personal tools within reach.

[Project proposal](Doc/proposal.txt) · [Design document and user stories](Doc/design-document.md) · [Original mockups](Doc/design-mockups/) · [Font license](frontend/public/fonts/GUST-FONT-LICENSE.txt)

### Usability studies

Each author documented three participant sessions. The studies examined paper discovery, saving, topic tracking, recent publications, and university rankings. The reports distinguish observed behavior from proposed changes.

| Author    | Study report                                                                |
| --------- | --------------------------------------------------------------------------- |
| Sheng Qin | [Usability study report (PDF)](Doc/interview/Sheng-Qin-Usability-Study.pdf) |
| Tian Yuan | [Usability study report (PDF)](Doc/interview/Tian-Yuan-Usability-Study.pdf) |

### Changes informed by the studies

| What participants experienced                                                              | What changed in this version                                                                                          | Where to try it                                 |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Some looked under Account for personal tools or needed help finding My Topics.             | Added direct navigation links, explained the purpose of following topics, and added a follow action to paper details. | Papers → Paper details → Follow, then My Topics |
| Participants had difficulty identifying which filters were active.                         | Listed applied search conditions above the results and added individual removal controls.                             | Papers → Apply multiple filters                 |
| Participants questioned whether rankings reflected volume, citations, or research quality. | Added the source, coverage period, ranking metric, and calculation notes alongside the table.                         | Rankings → Universities                         |

These changes address findings from the original sessions. The reported participant ratings describe the version participants used during the studies.

## Accessibility

PaperPulse uses native controls and dialogs, visible keyboard focus, and text labels. On **My Topics** and **Saved Papers**, a guest can press **Escape** to dismiss the automatic login dialog. Focus returns to the page's **Sign in** button when there is no previous control to restore.

| Local audit       | Recorded results                                                                                                                                 | Evidence                                                                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| December 9, 2026  | 74 keyboard checks passed. Axe reported zero automated violations across 74 states after fixes. All 20 Lighthouse accessibility scores were 100. | [Report and manual review notes](docs/accessibility-2026-12-09/README.md) · [Screenshots](docs/accessibility-2026-12-09/screenshots/)                                                                           |
| December 12, 2026 | All 12 Lighthouse accessibility snapshots scored 100. The baseline also scored 100. Additional checks covered dialog focus and Escape behavior.  | [Report and reproduction steps](docs/accessibility-2026-12-12/README.md) · [JSON summary](docs/accessibility-2026-12-12/lighthouse/summary.json) · [24 screenshots](docs/accessibility-2026-12-12/screenshots/) |

The December 12 audit covered two routes at desktop (1280 × 900) and emulated mobile (390 × 844) sizes. Each route was tested with the guest login dialog open, after dismissal, and with a signed-in user viewing a populated list. The audit used a local production build, a temporary MongoDB database, and real Passport sessions. These results do not certify WCAG conformance or verify the current Railway deployment.

## Run locally

### Prerequisites

- Node.js 22.13.0 or later in the 22.x release line, with npm
- A running MongoDB instance with access to the `paperpulse` database
- Git for cloning, or an extracted copy of the project
- An OpenAlex API key only if you plan to import publications

### 1. Install dependencies

```bash
git clone https://github.com/infiniwire/CS5610-P3.git
cd CS5610-P3
npm ci
```

If you downloaded a ZIP, open the extracted folder containing the root `package.json` and run `npm ci` there. The root workspace installs both frontend and backend dependencies.

### 2. Configure the environment

Create a file named `.env` in the repository root. This example assumes MongoDB is running locally.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017
SESSION_SECRET=
PORT=3000
OPENALEX_API_KEY=
```

Generate a random session secret and paste the output after `SESSION_SECRET=`. The server requires at least 32 bytes.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep credentials in your local `.env` or deployment environment. Never commit that file, a private connection string, or an API key.

### 3. Populate an empty database

Skip this step if your database already contains the research collection. To load a small date range into a development database, set `OPENALEX_API_KEY` and run the following command before starting the server.

```bash
npm run import:openalex -- 2026-01-07 2026-01-01
```

The importer accepts the **end date first**, followed by an optional start date. This example requests January 1–7, 2026. It writes publication metadata to MongoDB and uses your OpenAlex API quota. The application does not bundle the full research collection.

### 4. Start development servers

```bash
npm run dev
```

Open the URL printed by Vite, usually [localhost:5173](http://localhost:5173). Vite forwards requests under `/api` to Express on port 3000 by default.

### 5. Build and run the production bundle

Stop the development servers first if they are using the same port.

```bash
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). Express serves the compiled React application from `frontend/dist/` and handles API requests.

## Architecture and data

| Layer          | Implementation                                                              |
| -------------- | --------------------------------------------------------------------------- |
| Frontend       | React, React Hooks, PropTypes, Vite, component stylesheets, and CSS Modules |
| Backend        | Node.js and Express REST endpoints                                          |
| Authentication | Passport Local, Express Session, and connect-mongo                          |
| Storage        | MongoDB with the native Node.js driver                                      |
| Research data  | [OpenAlex](https://openalex.org/) publication metadata                      |
| Deployment     | Railway                                                                     |

The research collection contains real OpenAlex records. The [public dataset summary](https://paperpulse.up.railway.app/api/papers/summary) reports the indexed count and publication dates. Synthetic fixtures are used separately for automated tests.

### MongoDB collections

| Collection       | Purpose                                                            |
| ---------------- | ------------------------------------------------------------------ |
| `papers`         | Publication metadata, authors, affiliations, topics, and citations |
| `users`          | Registered accounts                                                |
| `savedPapers`    | Each user's saved papers, notes, and reading status                |
| `followedTopics` | Each user's followed topics, notes, and review times               |
| `sessions`       | Server-side login sessions                                         |
| `appCache`       | Cached summaries, rankings, and topic comparisons                  |

Two user-owned collections support all four CRUD operations. Both require authentication.

| Collection                                    | Create         | Read                  | Update                        | Delete               |
| --------------------------------------------- | -------------- | --------------------- | ----------------------------- | -------------------- |
| [Saved papers](backend/saved-papers.js)       | Save a paper   | View the reading list | Edit notes or status          | Remove a saved paper |
| [Followed topics](backend/followed-topics.js) | Follow a topic | View followed topics  | Edit notes or record a review | Unfollow a topic     |

## Testing and code quality

Run these commands from the project root.

| Command                | Purpose                                                |
| ---------------------- | ------------------------------------------------------ |
| `npm run lint`         | Run ESLint with zero warnings allowed                  |
| `npm run format:check` | Check formatting with Prettier                         |
| `npm run check`        | Run both static checks                                 |
| `npm run build`        | Compile the production frontend                        |
| `npm test`             | Run backend and frontend tests with Node's test runner |

Database integration tests can be skipped when no test connection is available. To run both suites, create a local `.env.test` with a `MONGODB_URI` pointing to a dedicated test instance. The test account needs permission to create and drop temporary test databases.

```bash
node --env-file=.env.test --test backend/*.test.js frontend/src/*.test.js
```

The [December 12 test log](docs/accessibility-2026-12-12/tests.txt) records 72 passing tests, zero failures, and zero skips. Coverage includes search validation, reading lists, topic tracking, user isolation, rankings, and caching.

## Deployment

On Railway, use the repository root as the working directory. Install dependencies with `npm ci`, build with `npm run build`, and start with `npm start`. Configure `MONGODB_URI` and `SESSION_SECRET` in the service environment. Use the platform-provided `PORT` and serve the application over HTTPS. After deployment, verify the public paper search and test saving a paper and following a topic with a new account.

## License

Copyright © 2026 Sheng Qin and Tian Yuan. PaperPulse source code is available under the [MIT License](LICENSE).
