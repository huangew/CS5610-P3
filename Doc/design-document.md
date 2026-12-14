# PaperPulse Design Document

**CS5610 Final Project**

Sheng Qin and Tian Yuan

## 1 Project description

PaperPulse helps students and researchers discover university research, maintain a private reading list, and follow research interests. The application focuses on 2026 publications associated with universities in the United States or Canada. We use stored OpenAlex records to make papers searchable by title, author, topic, university, and publication month.

A reader can save a paper with notes, track reading progress and follow its primary research topic from the same details dialog. My Topics compares universities for one topic and month. Rankings compares two universities across the indexed year, with optional country and research field filters.

### Project scope

Anyone can browse Papers, Analysis and Rankings. Saved Papers and My Topics are visible in the main navigation and require sign-in to access personal records. Readers can open the original publication when a link is available. The index does not store abstracts or full text.

### What changed after the interviews

We each ran three sessions. We prioritized problems that prevented readers from completing a task or led them to accept the wrong result. The [two study reports](interview/PaperPulse-Usability-Studies.pdf) preserve each study’s tasks, ratings and recordings separately.

| What we observed | Design decision | How to check it |
| --- | --- | --- |
| A reader found a Harvard paper from the right month but missed the required words in the title. | Apply all fields together and show the active conditions next to the results. | Change the month without submitting. The notice should appear while **Applied search** keeps the original month. |
| Participants looked under Account for personal tools and needed help finding the topic comparison. | Put both personal pages in the main navigation and give each topic its own shortcuts. | Open **Compare universities** beside a followed topic. The comparison should already have that topic selected. |
| A reader thought reviewing a topic meant reading every paper in its feed. | Separate the topic review time from the reading status of each saved paper. | Mark a topic as reviewed and confirm that an unread paper stays unread. |
| Participants asked how rankings work and whether a higher position means better research. | Show the data source, scope and metric beside the table. Let readers compare two schools within the same scope. | Switch from paper count to mean citations and check the values for both schools. |

### Technology and interaction model

The client uses React with Hooks, Vite, HTML5, CSS3, and the native Fetch API. A Node.js and Express backend exposes JSON APIs. MongoDB is accessed through its native Node.js driver. Passport provides authentication, with sessions stored in MongoDB. Charts use SVG rather than a separate chart framework.

### Team responsibilities

| Team member | Primary responsibility |
| --- | --- |
| Sheng Qin | Paper browsing and combined search; university and month filters; paper details; saved-paper CRUD; corresponding routes and React components. |
| Tian Yuan | Research category tracking; followed-topic CRUD; recent papers; topic and month university comparisons; corresponding routes and React components. |

Analysis summarizes the indexed publications. Rankings lets readers explore the same collection by paper, university, author or topic.

## 2 User personas

These fictional personas translate the project proposal into concrete needs and workflows. They guide feature priorities and interface decisions.

### Alex the graduate student

Alex is preparing a literature review and needs to compare research from several universities. Alex works in short reading sessions, often revisits the same papers, and needs an organized way to remember what has already been read.

Goal. Find relevant papers efficiently and maintain a reliable reading list with useful notes.

Pain points. Search results can be broad, useful papers are easy to lose, and bookmarks do not capture reading status or research observations.

Typical session. Alex searches a title keyword and author, narrows results to a university and month, opens a paper, and saves it. After reading, Alex changes its status from Unread to Reading or Read and updates the notes.

Design implications. Combine search fields and filters, show publication and citation context, keep paper details close to the list, and make saved-paper editing explicit and private.

### Sarah the researcher

Sarah follows several research areas and periodically checks for new publications. Sarah also wants to understand which universities are active in a topic during a particular month, without repeatedly rebuilding the same search.

Goal. Maintain research interests, review recent publications, and compare university activity using a consistent topic definition.

Pain points. Repeated searches take time, similar topic names can be confusing, and it is difficult to remember when each area was last reviewed.

Typical session. Sarah signs in, follows a topic from a paper, adds a note about its relevance and reviews recent publications. She marks the topic as reviewed and chooses a month to compare university paper counts.

Design implications. Identify topics by stable OpenAlex IDs, show example titles for similar topics, sort recent papers by publication date and display the last review time.

### Access needs shared by both personas

Both readers need labeled controls, keyboard access, clear loading and empty states, recoverable request errors, and predictable pagination. Public discovery should remain available before sign-in; private work should remain attached to the authenticated account.

## 3 Paper discovery and saved paper stories

Owner: Sheng Qin. Each story includes a research situation and observable completion conditions.

### US1 Find relevant research

As Alex, I want to browse and search papers by title, author, university, research category, and publication date so I can find papers relevant to my research.

Scenario. Before a literature-review meeting, Alex remembers a topic and part of an author name. Alex enters both, chooses a university and publication month, and reviews the matching papers without discarding the other search criteria.

- **Search** applies all filled fields and the citation order together. Edits show a pending-change notice until the reader searches again.
- **Applied search** lists active conditions. Removing one filter preserves the others. **Clear all** restores the default list. The URL preserves the applied search and page across reloads and browser navigation.
- Results show titles, authors, university affiliations, publication dates, and citation counts, with 20 papers per page.
- Selecting a title opens paper details without requiring account creation.

### US2 Inspect a university and month

As Alex, I want to view papers from a selected university in a specific month and sort by current cumulative citations so I can prioritize papers to inspect.

Scenario. Alex is comparing recent work from one institution. Alex chooses May 2026, orders matching papers from most cited to least cited, and opens a title to check its authors, topic, DOI, and publication link.

- The selected university and month constrain the displayed papers.
- Citations can be sorted in ascending or descending order with stable ordering for ties.
- The month applies to the publication date. Citation counts are cumulative as of the data snapshot.

### US3 Maintain a private reading list

As Alex, I want to save papers, add notes, update reading status, and remove saved papers so I can manage my literature review.

Scenario. Alex signs in and saves a useful paper. After reading its methods section, Alex adds a note and changes the status to Reading. Alex later marks it Read or removes it when it no longer belongs in the review.

- Signed-in readers can create, view, update, and delete their own saved-paper records.
- Reading states are Unread, Reading and Read. Repeated saves preserve the existing record. The list previews saved notes and distinguishes a note change from a reading status change.
- Publication dates use the same UTC calendar day as Papers. The date a reader saved a paper uses the reader’s local time.
- Notes remain private, removal requires confirmation, and stale edits prompt a reload rather than silently overwriting newer changes.

## 4 Research category tracker stories

Tian Yuan owns the topic tracker. Readers can open **My Topics** directly from the main navigation.

### US4 Manage followed topics

As Sarah, I want to follow research categories and view, update, or remove them so I can manage my research interests.

Scenario. Sarah starts a new project, signs in, and searches the stored primary-topic directory. Sarah follows a relevant topic and adds a personal note about its role in the project. When the project changes, Sarah edits the note or unfollows the topic.

- Readers can follow a primary topic from a paper or search by topic name or ID in My Topics. Search results show up to two recent example titles per topic.
- Reopening a paper checks the current reader’s follow status. If the check fails, the reader can retry it without creating a new follow.
- Each account can follow a topic once, including when concurrent follow requests arrive.
- Followed-topic create, read, update, and delete operations belong to the authenticated user; another account cannot access or change them.

### US5 Review recent publications

As Sarah, I want to view recently published papers in followed categories and record when I last checked them so I can track my review activity.

Scenario. Sarah selects **Recent papers** beside a followed topic. She opens a title, saves the paper and uses **View publication** to visit the source. When she finishes reviewing the feed, she selects **Mark topic as reviewed**.

- The feed supports all followed topics or one selected followed topic, with 20 papers per page.
- Papers sort by publicationDate descending, then openAlexId descending for stable ties.
- **Last reviewed** shows the time of the explicit review action. The action leaves individual reading statuses and notes unchanged.

### US6 Compare university activity

As Sarah, I want to compare universities by paper count for a selected category and month so I can explore research activity across institutions.

Scenario. Sarah selects a followed primary topic and May 2026. The comparison shows which universities have more matching papers. Sarah changes the month or topic to inspect a different research context.

- The backend filters real stored papers by primary topic and a UTC calendar-month range before calculating university counts.
- Each paper counts once for a given university. A collaborative paper may count once for each participating university.
- The table orders universities by paper count, shows equal ranks for ties, and explains that counts describe the stored index rather than research quality.

### US7 Compare two universities within a field

As Sarah, I want to compare two universities in the same research field so I can see how publication volume and citations differ.

Scenario. Sarah opens **Rankings**, selects **Universities**, and chooses United States and Computer Science. She compares Carnegie Mellon and Stanford using the same 2026 snapshot.

- Country and field filters apply before ranking and before the top 100 cutoff. The comparison accepts two different universities from the full matching list.
- The table shows paper count, total recorded citations and mean citations per paper. Only papers with citation data contribute to the mean.
- Changing either filter clears the previous comparison. Readers can check the new scope before choosing another pair.

## 5 Search and reading list

We grouped the fields above a single **Search** button. The summary sits directly above the list so readers can verify their search before opening a paper.

![Paper title, Harvard University and May 2026 shown as removable applied filters above the matching papers](../assets/paperpulse-papers.jpg)

In **Saved Papers**, readers filter by reading status and expand **Notes and reading status** to edit a record. A preview lets them confirm which note they saved without reopening the editor. Removing a record requires confirmation. A failed save keeps the draft, and a stale edit prompts a reload.

## 6 Navigation and topic tracking

The main navigation contains Home, Papers, Analysis, Rankings, Saved Papers and My Topics. **Account** contains Settings and Sign out. Opening a personal page as a guest brings up a sign-in dialog. Escape dismisses it and returns focus to the page’s **Sign in** button.

Each followed topic has two shortcuts. **Recent papers** moves focus to the feed and selects the topic. **Compare universities** takes the reader directly to the topic and month comparison. The text under **Last reviewed** explains what the timestamp means.

![A followed topic with shortcuts to recent papers and university comparison, the review time and a private note field](design-final/topic.png)

## 7 How to read the rankings

The two comparison views answer different questions. My Topics counts papers for a specific primary topic and month. Rankings compares activity across all publication months in the index and lets readers filter by country and primary research field.

![U.S. computer science comparison showing higher paper volume for Carnegie Mellon and higher mean citations for Stanford](design-final/ranking.png)

In this snapshot, Carnegie Mellon has 1,337 papers and Stanford has 975. Stanford averages 2.19 citations per paper compared with 1.56 for Carnegie Mellon. The ordering depends on the measure. Neither measure establishes research quality.

## 8 Visual design and accessibility

We chose Latin Modern Roman to echo an academic paper. Bold titles anchor the results, while smaller italic text separates publication details from the title. Thin rules and consistent spacing keep each paper’s metadata and actions together.

The warm white background (`#fffefb`) and dark text (`#211d19`) give the main text a contrast ratio of 16.6:1. Deep red (`#7b2923`) highlights links and keyboard focus. A text label accompanies each status change. The charts offer keyboard readouts and expandable data tables.

The first Tab stop skips the navigation. Enter opens paper details and Escape returns focus to the title. Arrow keys move between ranking tabs and through university suggestions. The account menu stays inside the viewport on narrow screens.

The [original mockups](design-mockups/) document the initial design. The screenshots above show the final interface. See the [keyboard and axe checks](../docs/accessibility-2026-12-09/README.md) and [personal page Lighthouse results](../docs/accessibility-2026-12-12/README.md) for the test setup and limitations.

## 9 Data and interaction rules

### Consistent definitions

Analysis, topic rankings and My Topics use `primaryTopic.id` for topic statistics. Papers searches primary and secondary topic names. OpenAlex Topic IDs identify followed interests.

Publication dates determine recent-paper ordering and calendar-month comparisons. The server stores the review time in `lastCheckedAt`. The separate `syncedAt` field tracks data synchronization.

### Privacy and data design

The main collections are papers, users, sessions, savedPapers, and followedTopics. A followed topic stores userId, topicId, note, lastCheckedAt, createdAt, and updatedAt, with a unique userId/topicId index. The server derives ownership from the Passport session and validates all personal writes. Personal responses use private, no-store and are not saved to localStorage.

### Refresh and feedback

Public topic-directory and university-comparison snapshots refresh every seven days from stored MongoDB data. Comparison cache keys include the selected topic and month. Refreshing a snapshot does not fetch new OpenAlex papers. Personal follow and note changes update the page immediately.

Each data view provides loading, empty, and failed-request states with retry controls. Login expiration returns the reader to sign-in. Semantic buttons, labeled fields, native dialogs, table headers, and visible keyboard focus support predictable interaction.
