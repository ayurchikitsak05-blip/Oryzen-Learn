# ORYZEN Learn launch history

A plain-language record of each change on the way to launch: what was wrong, what changed, how it was checked, and what the owner needs to decide. Newest first. The owner decides; the engineer fixes; the observer reviews; this file records.

---

## 2026-12-09 · Testing fixes: a real alarm on the focus timer; older books get their chapters back

### Focus timer alarm
**Owner (9 Dec):** the focus timer works, but a student who is somewhere else isn't reminded that the study block or break is over.

**Cause:** the reminder was one very quiet 0.2-second beep. Its notification used a form that Android Chrome doesn't support, so on phones it never appeared.

**Built:**
- **A proper alarm:** three rising notes, played twice, with the phone vibrating. It rings again every 15 seconds for up to 2 minutes, until the student answers it ("Resume studying" or "Dismiss").
- **A phone notification that works on Android:** "Study block finished" or "Break is over". It stays until tapped, vibrates, and opens the timer when tapped.
- **The screen stays on during a running session** (it turns off again when paused or ended), so the countdown and alarm stay on time.
- A line on the timer explains this. It says if notifications are blocked for the site.

**Limits of a web app:** if the student switches to another app for a long time or locks the phone, the phone may delay the page. The notification then arrives up to about a minute late. A guaranteed alarm with the screen off would need the app's own installable version or push messages.

### Older books get their chapters back
**Owner (9 Dec):** "This chapter" and "Whole book" still gave the same sheet for the 133-page book.

**Cause:** the book was added before the 9 Dec chapter fix, so its saved chapter list still had one "chapter" for all 133 pages.

**Fixed:** when a book of 20 or more pages opens with only one chapter, the reader quietly re-reads its contents once and saves the better chapter list. The book's text, notes and highlights are not touched. There's no need to remove and add the book again.

**Checked:** 5 new alarm tests (rings and vibrates, vibrates without sound, Android-style notification, nothing when notifications are blocked, screen kept on). 800 of 801 tests pass; the one failure is the known local-only cache-rls-policy test. The type check is clean. On a 360 px screen, the timer starts and shows the alarm note.

---

## 2026-12-09 · Testing: unlimited AI helps on the Preview site only

**Owner (9 Dec):** "We want unlimited use of AI to test this. So we don't want 5 AI helps."

**Changed (Preview only):**
- On the Preview site, AI helps have no daily limit. The "AI helps left" line reads "Testing site: AI helps are unlimited".
- Typing out handwritten notes has no 10-pages-a-day limit on Preview.
- The monthly safety net on Preview is ₹1,000 per account, instead of ₹25 (Free) or ₹70 (Pro). It stops a runaway bill if a Preview link spreads beyond testers.
- This is switched on by where the app runs (Vercel's Preview setting), so no setting needs changing.

**Production is unchanged:** Free keeps 5 AI helps a day and Pro keeps 40, with the same monthly caps and 10 handwritten pages a day. The pricing page and FAQ still show the real limits.

**Note for the owner:** anyone who signs up on the Preview link gets unlimited AI, paid from the same AI account. Keep the Preview link among testers.

**Checked:** 3 new tests (unlimited on Preview; the real limits on Production and when running locally; the testing message). 795 of 796 tests pass; the one failure is the known local-only cache-rls-policy test. The type check is clean.

---

## 2026-12-09 · Testing fix: full revision sheets, honest errors, and real chapters

**Tester report (owner, 9 Dec, phone):** the Revision sheet for the whole 133-page book was tiny: one line and three bullets. Trying a different chapter gave the same sheet.

**Causes:**
1. When the AI step failed (most likely the day's free AI helps had run out during testing), the sheet quietly switched to a crude on-device backup: the book's first three sentences and two generic questions. It then saved that backup, so it kept coming back.
2. The sheet showed only the summary, key points and questions. It left out the "Remember" table and the memory aid that the AI writes. For a chapter or the whole book, only a small sample of the text was sent.
3. The test book's 12 units repeat names (Unit 1 and Unit 4 are both "The Cell"). The filter for repeated page headers threw all of them away, leaving one "chapter" for all 133 pages. So "This chapter" and "Whole book" were the same.

**Fixed:**
- **No more fake sheets.** If the AI can't make the sheet, the student is told why ("You've used today's 5 AI helps", "No connection", or "try again in a minute"), and nothing is saved. Rough sheets saved earlier are not shown again.
- **A complete sheet:** summary, Key points, a Remember table (topic and what to remember), a Memory aid, and Test yourself questions.
- **More of the book is read:** up to about 9,000 characters for a chapter and 14,000 for the whole book, taken from across all its pages. A long chapter or book asks for 8 to 10 key points and 6 to 10 table rows covering every part.
- **Real chapters:** a heading that starts with a numbered Chapter, Unit, Part, Section, Module or Lesson is always kept as a chapter, even when its name repeats. The test book now splits into its 12 units. Running page headers such as "306 PHARMACOLOGY…" are still removed.

**Note for testing:** books added before this fix keep their old chapter list. Remove the 133-page test book and add it again to see its units.

**Checked:** 5 new tests (table and memory aid shown, the AI-helps message with nothing saved, no stand-in sheet, numbered units kept, running headers still dropped). 792 of 793 tests pass; the one failure is the known local-only cache-rls-policy test. The type check is clean. The test book's real headings now give 12 units.

---

## 2026-12-09 · Testing fix: Revision sheet from this page, this chapter or the whole book

**Owner (9 Dec, phone):** the Revision sheet only listed chapters. A 133-page book showed as one "chapter", so there was no way to make a sheet for the page being read. The student should be able to choose a page, a chapter or the whole book, and get a sheet made from that choice.

**Built:**
- **Three large choices at the top: This page, This chapter, Whole book.** It starts on This page, the page the student is reading.
- **A line under the choices says exactly what will be used:** "Page 5, the page you're reading", the chapter name with its page range, or "All 133 pages, summed up".
- **The sheet is made only from the chosen part.** For a chapter or the whole book, the text is taken from across all its pages, not just the first few. It uses the same page, chapter and book detection as the Study button.
- **Each sheet is saved.** Opening the same page, chapter or book again shows "Show revision sheet" and doesn't use another AI help.

**Checked:** 5 new tests (all three choices shown; page-only text; chapter text from the right chapter only; whole-book text from start to end; a saved sheet doesn't ask again). Reader tests pass (117). The type check and lint are clean for these files. Checked at 360 px.

---

## 2026-12-09 · Testing fix: "Add" book button on the reading screen

**Owner (9 Dec, phone):** adding a book was only inside the reader's "⋯" menu. It should be visible on the reading screen itself, so one tap asks for the book.

**Built:** the reader's top bar on phones now has an **Add** button (a book-and-plus icon with the word "Add") next to "⋯". One tap opens the phone's file picker, and the chosen PDF opens in the reader. To make room, the page arrows are a little narrower and the book name drops its small icon; the full name is still shown in Book tools.

**Checked:** 1 new test (Add opens the file picker). At 360 px, the bar fits on one line and tapping Add opened the file picker. The type check is clean.

---

## 2026-12-09 · Testing fix: "Add another book" right on Today

**Owner (9 Dec, phone):** Today shows the book you were reading, but there is no obvious way to add another book. It should be easy to see.

**Built:**
- **An "Add another book" button** under Continue reading in the Today card, with a book-and-plus icon and a dashed outline: "Add another book · Choose a PDF of your textbook".
- **One tap opens the phone's file picker** straight from Today. Once a PDF is picked, the reader opens with that book ready. Phones only allow the file picker from a direct tap, so the file is chosen on Today and handed to the reader.
- Before the first book, Today keeps its existing "Add your first book" tile.
- **Also fixed:** on phones, the Today card could grow wider than the screen when a book title was long. Titles now end with "…" and the card fits.

**Checked:** 2 new Today tests (the button hands the chosen PDF to the reader; it doesn't show before the first book). 777 of 778 tests pass; the one failure is the known local-only cache-rls-policy test. The type check is clean. At 360 px: tapped Add another book, chose a PDF, and the reader opened it. The card is 328 px on a 360 px screen, with no sideways scrolling.

---

## 2026-12-09 · Testing fix: one sample book instead of five unrelated ones

**Tester report (owner, 9 Dec, phone video):** the Books list in the reader showed books the student never added: "Energy & Constitution Study Companion", "Newton's First Law", "Campaign Blueprint" (a marketing page), "Area of a Rectangle" and "Work and Energy — Sample Chapter".

**Fixed:** only "Work and Energy — Sample Chapter" is still added. It was made for a student's first try (press and hold a line, then tap Explain). The other 4 sample books are no longer added, and copies already saved on a phone or computer are removed the next time the reader opens. Books the student added are not touched.

**Checked:** reader, library and subject tests pass (127). The type check is clean. On a phone-sized screen, Book tools now lists only the sample chapter and "Open another PDF".
## 2026-12-09 · Testing fix: Learn from Videos starts with your own lectures, not an unrelated sample video

**Tester report (owner, 9 Dec, phone video):** opening Learn from Videos showed "Mechanics Lec 1: Newton's Laws" by Prof. A. Mehta, but the video that played was an unrelated "YouTube Developers Live" clip. It jumped to 4:18 and said the lecture was 6:00 long, while the video is 22:24.

**Cause:** the page always opened on a built-in sample lecture made during development. The sample uses a stand-in video with example notes, a fixed 6-minute length and a fixed start at 4:18. Real students saw it before adding anything of their own.

**Fixed:**
- **Real students see only their own lectures.** A new student sees "Add your first lecture": tap Share on YouTube, copy the link, paste it and tap Load. A returning student opens on their most recent saved lecture. The video area stays empty until a link is loaded, instead of playing a stand-in.
- **The sample stays only for demo visitors.** It is labelled "Demo · Sample notes. The video is a stand-in."
- **Lectures start at 0:00, and the length shown is the video's real length.** This works for YouTube and for local video files. Before, every added lecture was assumed to be 60 minutes long.
- **A link that isn't from YouTube now gets a clear message** instead of nothing happening.
- **The link icon no longer covers the first letter** in the paste box.

**Checked:** 4 new tests cover the player (empty start, loading a youtu.be link, a non-YouTube link, the real length). 779 of 780 tests pass; the one failure is the known local-only cache-rls-policy test. The type check is clean. Opened at 360 px as a student (start card, empty player) and as a demo visitor (sample with label).
## 2026-12-09 · Testing fix: the phone reader no longer flashes its bars while scrolling

**Tester report (owner, 9 Dec, phone video):** scrolling a Marathi Dravyaguna book, the top bar kept flashing on and off and the page jumped. The "Your first win" tip also stayed on screen while reading.

**Cause:** hiding the bars makes the book area taller. The phone's browser reported that resize as a small scroll up, which brought the bars back. Bringing them back made the area shorter, which counted as a scroll down, and the loop repeated.

**Fixed:**
- After the bars hide or show, the reader waits a moment and ignores the resize before it listens to scrolling again. The browser is also told not to turn the resize into a scroll.
- A slightly longer scroll is now needed before the bars hide or show.
- While reading with the bars hidden, the "Your first win" tip and the file-status line hide too. They come back with the bars.

**Checked:** at 360 px, a slow 720 px scroll down flipped the bars once, and a scroll up flipped them back once (before the fix this looped). Reader tests pass and the type check is clean.

---

## 2026-12-09 · Testing fix: the age page now moves on after Continue

**Tester report (owner, 9 Dec, phone):** on "When were you born?", tapping Continue saved the date, but the page stayed where it was, with no way to go ahead.

**Cause:** after sign-up the app opens the home page, and because no date of birth is saved yet, it is sent to the age page. The phone's browser remembered that detour. After Continue saved the date, the app moved on inside the browser, the browser replayed the remembered detour, and the student landed back on the same age page.

**Fixed:**
- After saving, the next page opens with a full page load, so the app checks again with the date in place:
  - 18 or over: the page the student was going to (or Today);
  - under 18: the parent step.
- The same applies when a parent's agreement arrives on the waiting screen.
- If the date of birth is already saved, opening the age page moves on by itself. Accounts that were stuck are freed.
- The age page can never send a student back to itself.
- "Saving…" stays on the button until the next page opens, so it doesn't look like nothing happened.

**Checked:** 5 new tests cover the age page (adult, under-18, no loop, already saved, error and retry). 775 of 776 tests pass; the one failure is the known local-only cache-rls-policy test. The type check is clean.

---

## 2026-12-09 · Book reader made for phones: one slim bar, and the bars step aside while reading

**Owner (9 Dec):** "Make it slimmer for phones. In fact, make it appropriate for phone." On the 8 Dec phone check, the reader's toolbars filled about half a phone screen.

**Built (phones only; tablets and computers are unchanged):**
- **One slim bar (48 px) replaces the three toolbar rows.** It holds:
  - the book name;
  - ‹ page / total ›;
  - a dark **Study** button (This page / This chapter / Whole book);
  - a **⋯** button. A dot on it means classmates have shared notes for this book.
- **⋯ opens "Book tools" as a sheet from the bottom.** It has large buttons in three groups:
  - **This book:** Contents, Pages, Bookmark, My notes, Ask my book, Revision sheet, Shared notes, Add my notes.
  - **View:** Fit page, Fit width, Full screen, Smaller, Bigger, Reset zoom.
  - **Books:** switch to another book, or open another PDF.
- **The bars step aside while reading.** Scrolling down the book hides the app's top bar, the bottom tabs, the demo notice and the slim bar, so the page fills the screen. Scrolling up, going back to the top, or tapping the small "3/40 · Tools" pill brings them back.
- The extra Back row and the Learning Profile label are hidden on phones in the reader. The shared-notes banner shows only when there are shared notes.

**Result:** on a 360 × 780 phone, the book used to start 332–471 px down the screen. It now starts at 280 px with the demo notice showing, and 24 px while reading.

**Checked:**
- 770 of 771 automated tests pass. The one failure is the known local-only cache-rls-policy test, which passes in CI. 4 new tests cover the phone bar.
- The type check is clean.
- Opened at 360 px with a 133-page book: nothing scrolls sideways; Study and Book tools open; the bars hide while scrolling down and come back on tapping Tools.

---

## 2026-12-08 · "What is Oryzen Learn?": every feature explained as questions and answers

**Owner (8 Dec):** when someone opens the app, they should understand what it does. Explain everything through questions ("What is Oryzen Learn? Does it include this?"), with clear answers that cover all the features.

**Built:**
- **New page `/about`, "What is Oryzen Learn?":** 28 questions in 7 groups (Getting started, Books and reading, Study path and practice, Lectures, Staying on track, Sharing and points, Help).
  - Each question opens to a plain answer, with a button to try that feature.
  - Topic chips jump to a group, and a search box finds questions by any word (for example Hindi, Anki, price).
  - It is open to everyone, signed in or not, so it can be shared before sign-up.
  - Prices and limits come from the app's own settings (₹149, 5 and 40 AI helps a day, the points rates), so they stay correct if those change.
- **Where students find it:**
  - "New here? What is Oryzen Learn?" on the home page and the sign-in page.
  - A "New to Oryzen Learn?" card on Today that the student can hide.
  - The first item under Highlights on the Tools page.

**Phone check (same day):** every main page was opened at 360 px (small Android) and 390 px (iPhone 13) wide. All use the phone layout (bottom tabs, no side menu), and no page scrolls sideways. The one issue found: in the book reader, the toolbars fill about half the phone screen. A slimmer phone toolbar was proposed to the owner; not changed yet.

**Note for the owner:** the privacy notice doesn't yet mention notes students choose to share, or handwritten photos sent to the AI to be typed out. A lawyer should add these when the notice is next reviewed.

**Checked:** 766 of 767 automated tests pass; the one failure is the known local-only cache-rls-policy test, which passes in CI. Type check and lint are clean. The page was opened at phone size without signing in: answers open, search works, nothing is wider than the screen.

---

## 2026-12-05 · Helper points: share your own notes (handwritten pages typed out), earn points, spend them on free Pro days

**Owner (5 Dec):** Phase 1 only, with no money paid to students. Students can upload their own notes; handwritten notes should be turned into typed ones; contributors earn points that they can spend in the app, for example on next month's subscription. Phase 2 (cash) is dropped.

**Built:**
- **Add my own notes** (in the reader, from the shared-notes banner or panel; when nothing is shared yet the line reads "Have your own notes for this book? Share them and earn points"):
  - Pick the part of the book: chapters, or 12-page parts for books without chapters.
  - Then either take or choose up to 5 photos, choose a PDF, or type or paste.
  - Handwritten photos and scanned PDFs are typed out by the AI (gemini-2.5-flash) in the student's own words. Unreadable words are marked [unclear], and the student checks and edits before sharing.
  - A typed PDF is read directly, without AI.
  - Limit: 10 handwritten pages a day per student. Photos are not stored.
- **Helper points** (server ledger, `helper_points_ledger`):
  - +20 for sharing your own notes (at most 5 a day).
  - +5 each time a different student marks your shared notes helpful (at most 100 points a day; your own "helpful" doesn't count).
  - −20 if your notes are hidden after 3 reports.
- **Spend points** (Tools page → Helper points card): 70 points = 7 days of Pro, 300 points = 1 month of Pro.
  - Days are added after any Pro already running and never shorten it.
  - Class-sponsored students keep their points.
  - Students paying by auto-renew are told they will still be charged unless they turn auto-renew off.

**Database:** new migration `20261205000002_helper_points.sql` (needs `20261205000001` first). It adds the ledger, the handwriting-page log and the server-only functions `helper_points_balance`, `award_note_shared`, `redeem_helper_points`, plus an updated `react_shared_book_note` that pays helpful points and blocks reacting to your own note. To be run on Oryzen Learn Preview by the owner; Production untouched.

**AI cost:** only for typing out handwriting, about 1 short AI call per upload of up to 5 pages, capped at 10 pages a day per student. Everything else is free.

**Checked:** 761 of 762 automated tests pass (one known local-only failure, cache-rls-policy, passes in CI); type check and lint clean. In a phone-size browser with simulated server answers: the invite line, the form, a photo typed out into a preview, Share (+20 points shown), and the Tools points card with the 7-day confirmation.

---

## 2026-12-05 · Shared notes for the same book, and "Report a mistake" saved on the server

**Owner (5 Dec):** "Yes, I want answers shared between students who upload the same book file." When a book is uploaded, students should see that notes are already made and be asked whether they want to see them. Whoever makes notes should have the option to share them.

**Built:**
- **Notes banner in the reader:** when a book opens, if students with the *identical file* (matched by its fingerprint) have shared notes, a banner reads "Students who have this book shared N notes. Read them free". It opens a list grouped by chapter or pages, with a reading view, "Go to page", "Helpful" and "Report".
- **"Already made by students — read free"** shows at the top of the study sheet when notes exist for exactly those pages, so a student can read them instead of spending an AI answer.
- **Share with students who have this book:** under Explain simply, Illustrate, Story and Chapter notes / Book summary answers. Only students with the same file see it. The author picks an optional nickname; names that look like emails or phone numbers become "A student". The author can stop sharing at any time. Limit: 30 shares a day.
- **Safety:**
  - Only the server reads and writes the tables, and students never see who shared beyond the nickname.
  - "Helpful", "report" and "view" count once per student.
  - A note reported by 3 different students is hidden for review.
- **Report a mistake** is now saved in a `feedback_reports` table. The student's email app opens only if the server isn't reachable.

**Database:** new migration `20261205000001_shared_book_notes_and_feedback.sql` with `shared_book_notes`, `shared_book_note_reactions` and `feedback_reports`, all server-only, plus the `react_shared_book_note` function. **Not yet applied to Preview:** the Supabase connection available to Claude now points at a different organisation ("Marketing and sales agent"). Until the owner runs the SQL in Oryzen Learn Preview (or reconnects Supabase to the Oryzen Learn organisation), the banner and Share button stay hidden and reports open the email app. Production is untouched.

**Checked:** 756 automated tests pass (one known local-only failure, cache-rls-policy, passes in CI); type check and lint clean for new files. Phone-size browser run with the server answers simulated: banner, "already made" in the sheet, Share with a nickname, and the request sent.

---

## 2026-12-05 · Book Path, XP and levels, daily quests, streak freezes, "Beta" and "Report a mistake" (all without AI)

**Owner (5 Dec):** liked VaidyaGenie's hand-holding approach and asked how they can charge ₹1,000 a year. Answer: they serve one fixed syllabus that was written once, and their plans and reviews run on simple rules on the phone, so they have almost no AI cost per student. The owner asked to build the Book Path and copy everything they do without AI. He also asked what "beta" means and whether we should add beta and fact-correction too.

**Built:**
- **Book Path** (new page, also in the menu under Books): every uploaded book becomes parts and lessons.
  - Parts are its chapters. Long chapters, or books without a contents list, are cut into 12-page parts.
  - Lessons are 3 pages each and tick themselves off when the student reaches the last page in the reader. "I've read these pages" ticks them by hand.
  - One clear **"Your next step"** card on top.
  - Each part ends in a **checkpoint**: 8 fill-the-gap questions made from the book's own sentences (no AI). Each answer is explained at once, and a missed question comes back once at the end. 80% on the first try opens the next part.
  - "Already know this?" opens a **skip-ahead test** that needs 85%.
- **XP and levels:** lesson +20, checkpoint +50, perfect score +10, each revision card +2, each daily quest +10. Levels go Seed → Sprout → Sapling → Young tree → Tree → Grove → Forest.
- **Today's quests** on the Today page: a daily goal of 50 XP and 3 quests a day (study minutes, revise cards, a lesson or checkpoint).
- **Streak freeze:** finishing all three quests earns one (hold up to 2). It covers one missed day, so the streak doesn't break.
- **"Beta" label and "Report a mistake"** in the header: a wrong fact, a bug or an idea, with the page address. Reports go to our server once Part 2 adds it; until then the student's email app opens, addressed to the grievance email.

**AI cost:** none. All of it runs on the student's device.

**Checked:** 750 automated tests pass (one known local-only failure, cache-rls-policy, passes in CI); type check and lint clean for the new files. In a phone-size browser:
- the path, next-step card, lessons, checkpoint and score all work;
- XP is kept after reopening the page;
- Today shows the quests;
- the report dialog opens over the page.

The two new private records (XP, book path) were added to the private-storage list. Without that they were lost on reload, which the browser check caught.

---

## 2026-11-29 · PDF reader: real word meanings, and study a paragraph, page, chapter or whole book in one tap

**Owner (29 Nov):** "If we click on any word, it shows only whether it is a noun or pronoun… we need to understand the meaning." Also: the paragraph or chapter can't be selected to make notes; there should be an easy, visible way to pick a paragraph, chapter or the whole book, then see the illustrative, story or simple versions. And a short summary of the whole book, like Google NotebookLM.

**Changed:**
- **Tapping a word** now shows up to three meanings, each with an example sentence when the dictionary has one and the kind of word in plain terms (for example "noun · thing word"). Little common words (the, it, of…) no longer trigger a dictionary lookup. Two buttons sit under every meaning:
  - **Explain in this sentence** explains the word's sentence from the book. It also covers subject terms the everyday dictionary doesn't know.
  - **Study this paragraph** picks the whole paragraph for the student, using the PDF's line spacing; otherwise it takes a few sentences around the word.
- **"Study without selecting" bar** under the reader toolbar, with three buttons: **This page**, **Chapter**, **Whole book**. Each opens a sheet with plainly named choices:
  - Chapter or whole book: Chapter notes / Book summary (leads), Explain simply, Illustrate, Story, Test me.
  - Paragraph or page: Explain simply (leads), Illustrate, Story, Revision notes, Test me, Save to My Notes.
  - Every answer can still be saved to My Notes.
- **Chapters:** books with a contents list use it. Books without one use the section headings in the text, or else the whole document counts as one chapter. Before this, the reader treated each page as its own chapter.
- **Book summary (NotebookLM-style):** made from a short sample of every chapter, so it covers the whole book, not just the start.

**AI cost:** each tap is one normal study answer. The text sent is capped (paragraph 1,500, page 3,500, chapter 5,000, whole book 6,000 characters) by taking part of every page or chapter. Answers are saved, so the same book summary or chapter notes open instantly the next time without a new AI call. Word meanings use the free dictionary, as before.

**Checked:** 740 automated tests pass (one known local-only failure, cache-rls-policy, passes in CI); type check clean. In a local phone-size browser: the bar shows; Whole book opens the sheet and sends about 5,800 characters from all 6 pages; tapping "joule" shows 3 meanings and both buttons; "Study this paragraph" opens the sheet with the paragraph.

---

## 2026-11-29 · Sign-up page: honest wording and a friendly "too many tries" message

**What was wrong:** under "Create account" the page said "No confirmation email", which isn't true if Supabase asks a new student to confirm their email. When Supabase limits sign-ups or emails (for example after several colleagues signed up in a few minutes), students saw Supabase's raw words, such as "email rate limit exceeded".

**Changed:**
- The sign-up note now reads: "You're usually signed in straight away. If we ask you to confirm your email, look for a message from Oryzen (check Spam too)."
- If an account is made but needs confirming, the message says so and points to the confirmation email or the email sign-in link.
- Too many tries now gives plain words with a wait time. Sign-up: "sign-up is paused for a moment… Please wait about a minute… Your details are not lost." Sign-in: "Too many tries in a short time. Please wait…". Email link and password recovery: "We've sent several emails to this address… check Spam". This applies to sign-up, sign-in, the email sign-in link and password recovery.

**Checked:** 729 automated tests pass (one known local-only failure, cache-rls-policy, passes in CI); type check clean.

**Learn database (owner, 29 Nov):** the owner says Learn's Supabase is in the same account as Health Insights (ayurchikitsak). The Supabase connection available to Claude is signed in to the "Clinical CoPilot" organisation (dr.chida@gmail.com). It holds only "ORYZEN Preview" and the Health Insights Production project, and neither has Learn's tables (note_subjects, study_notes). Learn's database is therefore in an organisation this connection can't see. No database was changed.

---

## 2026-11-27 · Revision card types, weak topics, Anki import and "Install as an app" (after StudyTab)

**Owner decision (27 Nov):** after comparing with studytab.ai, build points 1 to 3: more card types without AI plus a smarter schedule with a forecast; weak topics on each subject page; Anki import and install as an app. No new AI cost.

**Built (this change):**
- **Card types, made from the student's own notes (no AI):** fill-the-gap (from Anki cloze `{{c1::…}}`, **bold** or ==highlighted== words, or the note's title inside its text), multiple choice (wrong options taken from the student's other notes, same subject first) and a matching game. Each day's card type is fixed, so a card looks the same if the page is reopened.
- **Smarter schedule (FSRS):** the daily round now has Not yet / Hard / Got it / Easy, each showing when the card returns (for example "tomorrow", "4 days"). "Not yet" always brings it back tomorrow. All due cards come first, weakest first, then up to 5 new cards a day. Old progress is carried over. The page shows due today, tomorrow and this week.
- **Weak topics on the subject page:** a "Weak spots" panel from quiz pages with weak concepts and cards forgotten twice or more; chapters with weak pages get a "Weak spot" badge and a "Weak" filter; "Practise weak cards" opens a round of just those.
- **Anki import (Revise page):** .apkg decks (saved with "Support older Anki versions") and Anki's "Notes in Plain Text" export (.txt/.csv). The file is read on the student's device; the cards are saved as notes in a subject named after the deck (an existing subject with that name is reused), up to 2,000 cards per file, sent in batches of 500. Media and HTML are dropped. Decks in Anki's newest format get a clear message on how to re-export.
- **Install as an app:** app manifest, Oryzen icons, and an "Install Oryzen as an app" card on Tools and Today (Today's can be hidden). On iPhone it shows "Share → Add to Home Screen". A small service worker only shows an offline page; it caches no study data.

**Checked:** 729 automated tests (one known local-only failure, cache-rls-policy, passes in CI); type check clean. In a local browser: a sample Biology .apkg was read (3 cards, cloze kept) and sent in one import request; the manifest and the reader engine file load.

**Owner to do:** merge PR #35 (laptop width) first, then this PR. Then on Preview: import a small Anki deck on Revise, and try Install on Android Chrome or a laptop.

---

## 2026-11-27 · Study-app layout (after VaidyaGenie), Warm Sand colours, week stamps and Today's mix

**Owner decisions (27 Nov):** use VaidyaGenie's six layout ideas (clear next step, organised by subject and chapter, small daily variety, grouped menu, calm consistent pages, visible progress); add the week streak and stamps; Today's mix, exam countdown and chapter status; keep AI cost down: build from the student's own data, not AI. Desktop layout as designed; phones what suits phones.

**Built (this change):**
- **Desktop menu:** a left menu on large screens, grouped Study (Today, Books, Lectures, My subjects, Chapter study book), Practice (Revision, Practice, Focus timer, My notes) and Plan (Exam plan, Progress, My study style), plus All tools; it can be made narrow. Phones keep the four bottom tabs.
- **Warm Sand colours** are the default look signed in and signed out (they differed before). Accent is a shade deeper (#7d5b3e) so brown text stays readable; students who chose their own colours keep them.
- **Today:** greeting and the same page title pattern; a Continue card (last book with page progress, today's plan with Start, today's goal ring, revision due); Today's mix; Highlights; a side column with the week's stamps, exam countdown, "Can't get started?" and the daily thought. On phones the stamps sit under the Continue card.
- **Today's mix, no AI:** cards due from the student's notes; resume the last YouTube lecture; one of the student's own notes each day (a study tip when there are none).
- **Week stamps and streak, no AI:** 10 minutes a day earns a stamp; minutes come from the timer and from active minutes on reading, lecture, revision and notes pages (screen on and used in the last 90 seconds), kept in the private record on the device (`oryzen_study_days_v1`).
- **Animated study icons** from the approved design are now app components.

- **Subject pages:** a new first tab, Chapters: every chapter of the subject's books with its pages (from the book's contents), how far the student has read, status Read / Reading / Not started, a link that opens the book at that chapter (`/reader?doc=…&page=…`, new), and "Mark exam-ready", the student's own tick (`oryzen_chapter_ready_v1`). Filters and a summary (exam-ready x of y).
- **My subjects on Today:** chapters read and exam-ready per subject.
- **Same page title** on Today, Practice, Tools and My Learning Library.

---

## 2026-11-26 · Smooth PDF zoom; lecture notes on for Preview

**Owner decisions (26 Nov):** turn AI YouTube lecture notes on for Preview only so colleagues can test (`LECTURE_AI_NOTES=on`, Preview; Production stays off). Zooming a PDF must be smooth.

**Reported:** pinching to zoom made the page shake and jump around.

**Cause:** every small finger movement set a new zoom; each one reloaded the whole book file, drew the page again from scratch, blanked the page while drawing, and only then changed its size, while the scroll position had already moved.

**Fix:**
- While pinching (or Ctrl + trackpad scroll on a laptop), the page picture is only scaled on screen, which is instant; the sharp page is drawn once when the fingers lift.
- The book file is opened once and shared by all pages and zoom levels.
- The page is drawn off screen and swapped in, so it never goes blank; its size changes at once, so nothing jumps.
- Checked on an emulated Pixel 7 (two-finger pinch to 3×) and a laptop (Ctrl + scroll): no redraws during the gesture, one redraw after, the point under the fingers stays put, page width stays the phone width.

**Files:** `src/components/reader/PdfViewer.tsx`, `src/components/reader/PdfPageCanvas.tsx`.
## 2026-11-26 · Reader feedback from colleagues' recordings

**Reported (owner + colleagues, phone and laptop, Preview):**
1. Contents of a publisher book (Shanbhag Pharmacology) showed garbled lines such as "*URZWK KRUPRQH" and repeated page headers ("306 PHARMACOLOGY FOR MEDICAL GRADUATES").
2. Toolbar labels "Fit Page", "Fit Width", "Reset Zoom" broke onto two lines and squashed together.
3. A large empty gap sat above the page.
4. Notes offered "Download annotations" on an empty book, which downloaded an empty file.

**Causes and fixes:**
1. That book's font stores letters 29 codes below normal ("*URZWK KRUPRQH" is "Growth hormone"). The reader now shifts such text back when a page shows this pattern, and only for words that then read as words, so normal text is untouched. Books already added are repaired when opened. Contents also skips running page headers (the same heading on 3 or more pages) and lines that still can't be read. This also fixes the text that Explain and Ask My Book receive.
2. Toolbar labels stay on one line; the row scrolls sideways.
3. A short page is centred only in Fit Page; Fit Width and zoom start the page at the top.
4. The download button appears only when there are highlights or notes; the empty panel explains how to add them.

**Also seen:** the recordings show the phone in Chrome's "Desktop site" mode (desktop header, no bottom tabs), which makes everything small. Turn it off in Chrome's ⋮ menu.

**Files:** `src/lib/reader/extractor.ts`, `src/lib/reader/storage.ts`, `src/components/reader/PdfViewer.tsx`, `src/components/reader/ReaderOverlays.tsx`; test `src/lib/reader/__tests__/shifted-glyphs.test.ts`.

---

## 2026-11-23 · Reader on phones: page didn't fit the screen

**Reported by the owner (phone, Preview):** after opening a PDF, Fit Page / Fit Width left the page wider than the screen and only half the screen showed the page; zooming made it worse.

**Cause (reproduced on an emulated phone):** a hidden "Pages 1" label for screen readers in the reader toolbar sat outside the toolbar's scroll area, so the whole page became 602 px wide on a 412 px phone. Phone Chrome then laid everything out for the wider page, so no fit ever matched the screen. Separately, on phones up to 390 px the toolbar wrapped onto 3–4 rows and took about half the screen.

**Fix:** the toolbar and the reader frame now hold that label inside them, and the toolbar stays one row that scrolls sideways on every phone. Checked on emulated Pixel 7, Galaxy S9+ and iPhone SE: the page stays exactly screen width after opening, Fit Width, Fit Page and zoom; zoom now scrolls inside the reader only.

**Files:** `src/components/reader/PdfViewer.tsx`; test `src/components/reader/__tests__/PdfViewer.empty.test.tsx`.

---

## 2026-11-22 · Student Pro ₹149: Razorpay test mode set up and tested on Preview

**Owner decision (22 Nov):** ₹149 a month is final.

**Owner setup (done):** Razorpay Test mode: API keys, the ₹149 monthly plan, and a webhook to the Preview address. Vercel Preview settings `PAYMENTS_PROVIDER`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID`, `RAZORPAY_WEBHOOK_SECRET`. Preview has no sign-in protection, so Razorpay's notices reach it.

**Tested on Preview (test account `+free`):** Subscribe Now → Razorpay test checkout showing ₹149 and "charged ₹149 every month" → owner paid with test details → the account became Student Pro, paid to 22 Dec 2026 (Razorpay shows 1 active subscription, ₹149, next charge 22 Dec 2026). Stop auto-renew → "Pro stays on until …, then Free; you won't be charged again". An unsigned notice is refused.

### Change: pricing page and notice logging
- **Pricing:** shows "Back to study" instead of "Sign in" for a signed-in student; the Pro card says "Your current plan" for a Pro student instead of offering a second subscription; My plan shows Razorpay's real charge date (it showed the date two days later, with the grace days added).
- **Notices:** each Razorpay notice now writes one log line (type and outcome, no personal data), and a notice with a wrong signature writes a warning, so deliveries and a mismatched webhook secret can be seen in the Vercel logs.
- **Files:** `src/app/pricing/page.tsx`, `src/components/billing/MyPlan.tsx`, `src/app/api/billing/subscription/route.ts`, `src/lib/billing/subscription.ts` (`paidThrough`), `src/app/api/billing/razorpay/webhook/route.ts`; test `src/lib/billing/__tests__/paid-through.test.ts`.

**Not yet shown:** a monthly renewal notice arriving (the first renewal is 22 Dec in test mode). Before Production: add the Learn website in Razorpay Live mode for approval, live keys and a live plan in Vercel Production, the webhook to the Production address, and the database update on Production, with the owner's approval.

---

## 2026-11-17 · Lecture chapters tested on Preview; title fix

**Tested on Preview (merged build):** a video with YouTube chapters returned all 12 chapters with the right times and headings; videos without a chapter list correctly returned none (students then use *Mark topic*). **Bug found and fixed:** the lecture's title was read from the wrong field (a like count such as "570K"); it now comes from the page's own title tag.

---

## 2026-11-17 · Lecture topics for free: the video's own chapters + "Mark topic"; AI lecture notes switched off

**Owner decision (17 Nov):** lecture headings must be free or nearly free. YouTube blocks servers from reading subtitle files (tested on Preview, 15 Nov), so headings come from:

1. **The video's own chapter list (free).** The server reads the public YouTube page once: YouTube's chapter markers first, otherwise timestamps written in the description ("12:40 Newton's 2nd law"). Shown as *Topics in this lecture*; tap a topic to jump there. New: `/api/video/chapters`, `src/lib/video/youtube-chapters.ts`.
2. **Mark topic (free).** While watching, the student taps *Mark topic at 12:40*, types a short heading, and it's added in order (removable). Topics are kept privately with the lecture and can be saved to My Notes as an Outline note (so they also become revision material). `src/lib/video/lecture-topics.ts`, `src/components/video/LectureTopics.tsx`.
3. **AI lecture notes are OFF by default** (they cost up to ~₹10 a lecture). Turn on only by setting `LECTURE_AI_NOTES=on` in Vercel. Notes another student already made are still added free.

Cost per lecture: **₹0**.

---

## 2026-11-15 · Study essentials from competitor reviews (free to run, no AI cost)

**Owner decision (15 Nov):** after reviewing screenshots and reviews of 15+ study apps, add only what fixes complaints students repeat, in ORYZEN's own way.

1. **Download my study data** (`/me/data`, Settings): notes as a readable text file, or everything (notes + roadmap, chapter ratings, revision progress, highlights, quiz progress) as one file. Made on the device; nothing is sent. *Why:* another planner lost students' data in an update. **Rule from now on: no update may delete or reset a student's saved data.**
2. **Welcome back after missed days** (Today): from 2 missed days, a gentle card with "5 quick cards" and "Set a daily reminder" (the phone-calendar reminder already on Revise). Only the last-visit date is kept on the device.
3. **Practise any time** (Revise): Practice rounds of up to 20 cards, weakest first, shuffled, per subject, any number of times; Shuffle, Previous and Next/Skip on every card. Practice never changes when cards come back.
4. **Lecture speed**: 0.75× to 2× buttons on the lecture player, remembered on the device.
5. **Studied minutes never lost** (focus timer): finishing a block early counts the minutes actually studied (it used to count the whole block), "Extend 5 min" now counts, and "End session" keeps the minutes instead of wiping them.
6. **Ask your own AI (free)** (Where you stand): copies the student's chapter ratings and exam date as a ready question for ChatGPT or Gemini (a 7-day plan, or a quiz on the weakest chapter). No name or email in it; uses none of ORYZEN's AI.
7. **Limits shown up front**: "3 of 5 AI helps left today · saved answers are free" under the reader's AI buttons (new `/api/ai/allowance`, no AI cost); Ask My Book is marked "uses 2".

**Left out on purpose:** community/groups, app blocking, lecture recording, predicted questions, AI coach chat, mascots, ads.

---

## 2026-11-12 · Where you stand: exam readiness, "How sure were you?", and a next step for every chapter (no AI, no extra cost)

**Owner decision (12 Nov):** from two competitor app walkthroughs, take only the useful ideas, in ORYZEN's own way (no copying of design, wording or characters).

### Change: "How sure were you?" in Test me
- **What:** after picking an answer, the student says how sure they were (Guessed / Fairly sure / Certain, or Skip) before the answer is shown; the choice is then final. The review groups questions as *Fix first: you felt sure but it was wrong*, *Still to learn*, *Right, but by a guess* and *Solid*, with one line of advice each, and suggests a rating for the chapter.
- **Why:** a plain score hides lucky guesses and confident mistakes; confident mistakes are the ones that repeat in the exam.

### Change: Where you stand (Study Roadmap) and on Today
- **What:** the student rates each roadmap chapter: Not started / Shaky / Getting there / Exam ready. Readiness % = average of the ratings, weighted by how much the subject counts in the exam and how hard the chapter is. Shows days left, chapters exam ready, about how many days per remaining chapter, and **Do next**: the chapter that would raise readiness most, with one next step (Read and highlight → Test me and fix the misses → Revise with cards → Keep it fresh). Each chapter shows its place on Read › Test › Fix › Revise. Today shows "N% exam ready · Do next" once a chapter is rated.
- **Saved:** inside the student's existing roadmap (device and account sync); replanning keeps the ratings. No new database table, no migration, no AI call.
- **Files:** `src/lib/study/confidence.ts`, `src/lib/study/readiness.ts`, `src/components/study/ReadinessPanel.tsx`, `src/components/reader/StudyLensOutput.tsx`, `src/components/roadmap/RoadmapStudio.tsx`, `src/components/hub/TodayHome.tsx`, `src/lib/hub/continuation.ts`, `src/lib/roadmap/{types,sanitize,replan}.ts`.
- **Left out on purpose:** mascots, fake "students online" counts, empty sections, phone number at sign-up.

---

## 2026-11-12 · Student Pro renews automatically every month (Razorpay Subscriptions)

**Owner decision (11 Nov):** Pro renews automatically.

### Change: Monthly auto-renew
- **What:** with a ₹149 monthly plan set up in Razorpay (`RAZORPAY_PLAN_ID`), checkout starts a Razorpay subscription (UPI AutoPay or card; Razorpay sends the reminder before each charge and retries failed charges). The server checks the payment signature and the subscription (it must be this student's, on this plan, active), then sets Pro until the end of the paid month plus 2 days. Each monthly charge arrives as a signed notice (`/api/billing/razorpay/webhook`) and moves the date forward; each notice is applied once. "Stop auto-renew" on Pricing (My plan) cancels at the end of the paid month. When the date passes with no payment, the student returns to Free on their next visit.
- **Also fixed:** a one-off payment (if no monthly plan is set) now gives one month, not Pro forever.
- **Files:** `src/lib/billing/subscription.ts`, `src/lib/billing/pro-expiry.ts`, `src/app/api/billing/checkout/route.ts`, `src/app/api/billing/razorpay/webhook/route.ts`, `src/app/api/billing/subscription/route.ts`, `src/components/billing/SubscriptionCheckout.tsx`, `src/components/billing/MyPlan.tsx`, `src/app/pricing/page.tsx`, `src/lib/supabase/middleware.ts`.
- **Database:** `20261112000001_pro_auto_renew.sql` (profiles.pro_until, razorpay_subscription_id, subscription_status, protected from students; razorpay_events; `expire_my_pro()` which only moves the caller down to Free).
- **Tested:** unit tests (signatures, paid-until dates, subscription tagged with the student, notices applied once and for the right student, a notice about an old subscription doesn't replace the current one, cancelling keeps Pro to the paid date then expires). CI passed.
- **Observer:** CHANGES NEEDED, then fixed: opening checkout again could replace a still-charging subscription (the app then ignored its charges and couldn't stop it); a notice that failed to apply was still marked as handled; expired students now go to 'free' (not 'trial'); Pro from the browser confirm only when Razorpay shows the month as paid; a one-off payment never shortens an existing paid date.
- **Owner setup:** Razorpay account with Subscriptions on; plan ₹149 monthly; webhook URL and secret; Vercel settings `PAYMENTS_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID`, `RAZORPAY_WEBHOOK_SECRET` (test mode on Preview first).

---

## 2026-11-11 · Note formats: Cornell, Outline, Table, Flowchart, Mind map (no AI, no extra cost)

**Owner decision (11 Nov):** from the owner's note-taking guide, add what can be done free.

### Change: Note formats in My Notes
- **What:** when writing a note, choose Plain, Cornell, Outline, Table, Flowchart or Mind map. Each has its own simple editor and is drawn on the phone (Cornell with "cover answers and test yourself", tables, arrowed flowcharts, a mind map around the note title). Saved as ordinary readable text in My Notes with a "Format: …" first line, so no new storage and old notes are unchanged.
- **Cornell → revision cards:** each question with an answer becomes its own Morning revision card (question on the front, answer on the back); "Memorise this" brings all of a note's questions forward.
- **Save an answer as a note:** under Explain/Illustrate/Revise answers, "Save to My Notes as: Flowchart / Mind map / Cornell / Table / Outline" uses the answer already on screen. No new AI call.
- **Which note style for this topic?** on Study techniques, suited styles first.
- **Tested:** unit tests (save and read back every format, Cornell cards, answer-to-note conversion, style order) and screen tests (Cornell editor, cover answers, table/flowchart/mind map views). CI passed.
- **Observer:** CHANGES NEEDED, then fixed: Cornell notes with only a summary or unanswered questions never reached revision (now one card until answered); a blank table heading row was dropped; table cells too narrow on phones; signed-out save message; concept diagrams offered as flowcharts; small buttons and repeated screen-reader names.
- **Not added (cost or low value now):** sketchnoting (needs image storage), linked notes (Zettelkasten), concept maps.
- **Files:** `src/lib/notes/formats.ts`, `src/lib/notes/from-answer.ts`, `src/components/notes/NoteFormats.tsx`, `src/components/notes/SaveAnswerAsNote.tsx`, `src/components/notes/MyNotes.tsx`, `src/components/notes/StickyNotes.tsx`, `src/components/revision/MorningRevision.tsx`, `src/components/reader/StudyLensOutput.tsx`, `src/lib/study/techniques.ts`, `src/app/techniques/page.tsx`.

---

## 2026-11-11 · Parental consent (DPDP), privacy notice, Student Pro at ₹149

**Owner decisions (10 Nov):** GST is registered under the company; build parental consent now; Student Pro is ₹149 a month; group B is on hold.

### Change: Parental consent for students under 18
- **Why:** DPDP Act 2023 s.9 and DPDP Rules 2025 r.10: a parent who is an identifiable adult must agree before a child's (under 18) data is used; no tracking, behavioural monitoring or targeted ads for children. Applies from 14 May 2027; ORYZEN starts early.
- **What:** every student gives month and year of birth once (/age-check; can't be changed without support). Under 18: the account pauses; the student sends a link (WhatsApp or copy, valid 7 days). The parent signs in with their own email, confirms they're 18+ and the parent or guardian, reads what we keep and why, and agrees (/parent). The parent can withdraw any time; the account pauses again. The record of consent (who, when, notice version, how checked) is kept and only the server writes it. Study habits (adaptive memory) are not recorded for under-18s. /privacy has the notice, rights and complaints.
- **Files:** `src/lib/consent/*`, `src/app/api/consent/route.ts`, `src/components/consent/ConsentScreens.tsx`, `src/app/{age-check,parent-consent,parent,privacy}`, `src/lib/supabase/middleware.ts`, `src/lib/access/gate.ts`, `src/app/auth/page.tsx`, `src/app/api/auth/otp/route.ts`, `src/app/api/ai/memory/route.ts`.
- **Database:** `20261111000001_parental_consent.sql` (profiles.birth_month and parent_consent_at, protected from students; parental_consents table). The check stays off until this is applied.

### Change: Student Pro ₹149 a month (including GST)
- **What:** price constant, plan table, pricing page (now shows the real daily AI helps and lecture allowance, "Prices include GST"), checkout. `20261111000002_student_pro_149.sql` lets the database accept ₹149 checkouts (₹199 still accepted until the new app is live).

- **Tested:** unit tests (age and gate rules, parent return path, server consent rules with a fake database: self-approval, parent under 18, expired links, replaced links, withdrawal), price tests. CI.
- **Observer:** CHANGES NEEDED, then fixed: ₹149 checkouts were blocked by the database; parents lost the link after signing in; the consent API wasn't open to accounts without a plan; a type error; the notice understated what's stored (Subject Vault files, AI answer cache, backup AI providers, study-habit tracking, Stripe).
- **Follow-ups (before 14 May 2027):** stronger parent verification (DigiLocker or another government-authorised age token); lawyer review of the notice and flow; database-level consent checks (today only the app checks); a grievance email and company name in Vercel settings; adult students' own consent at 18.

---

## 2026-11-08 · Competitor features, group A part 3: strict mode, exam countdown wallpaper, easier diagram tools (no AI)

### Change: Strict mode for sprints
- **What:** a "Strict mode" switch before starting a sprint. While the sprint runs, the screen shows only the timer, the goal, "Open my book" and "End early" (which asks first). Full screen where the phone allows it (Android; iPhone Safari doesn't allow it for websites). In the book, the app menus are replaced by a strict bar with the timer, "Timer" and "End early". Leaving the page warns first; leaving the app is handled by the distraction guard (the timer pauses). A website can't block other apps, so the switch suggests Do Not Disturb. `src/components/sprint/StrictMode.tsx`, `src/components/sprint/SprintStudio.tsx`, `src/components/layout/AppChrome.tsx`.

### Change: Exam countdown and wallpaper
- **What:** Today shows "NEET: 175 days to go" with the exam date. When the student only picked the month in the first-run screens, it says "about 174 days to go · May 2027" and stays through the exam month. "Save as phone wallpaper" makes a phone-sized picture (exam, days left, today's thought, ORYZEN Learn) in the student's colours; on phones that can share, it opens the share sheet (Save Image to Photos), otherwise it downloads. A website can't put a live widget on the home screen, so the picture is the free equivalent; make a new one each week. `src/lib/countdown/wallpaper.ts`, `src/components/countdown/CountdownCard.tsx`, `src/lib/hub/continuation.ts`, `src/lib/onboarding/first-run.ts`.

### Change: Flowcharts, tables and mind maps easier to find
- **What:** a Practice item "Flowcharts, tables and mind maps" opens the book with a tip: press and hold a paragraph, then tap Illustrate (diagram or flowchart) or Revise (key points); in lecture notes, use Turn Into a Table. Uses the existing tools; no new AI cost.

- **Tested:** unit tests (days left, month-only exams, wallpaper drawing, strict switch, overlay focus and end-early confirm, strict bar, Today countdown with month) and the navigation test. CI passed.
- **Observer:** CHANGES NEEDED, then fixed: strict mode switched off the moment the student opened the book; the countdown showed the 1st of the month as the exam date (and disappeared on the 2nd) for students who only picked a month; the wallpaper message said "Photos" on phones that save to Files, and the link was removed too soon on iPhone; focus didn't move into the overlay; long exam names ran off the picture.
- **Follow-ups:** the wallpaper doesn't update itself (save a new one each week); in-app browsers (WhatsApp, Instagram) may not download it.

---

## 2026-11-08 · Competitor features, group A part 2: Backlog, memorisation tracker, strengths and weak spots, voice notes (no AI)

### Change: Backlog
- **What:** the plan screen lists study planned on past days and not ticked off, grouped by topic, oldest first. "I've done it" ticks a topic off (with Undo); "Replan My Studies" spreads the rest over the coming days. Today shows a Backlog card with the number of topics and time to catch up. Replan no longer places work again that was ticked off on a missed day. `src/lib/roadmap/engine.ts` (`backlogItems`), `src/components/roadmap/RoadmapStudio.tsx`, `src/lib/roadmap/replan.ts`.

### Change: Memorisation tracker, strengths and weak spots
- **What:** Morning revision shows, per subject, how many notes are Memorised (remembered three times in a row), Learning, Not yet and New, plus "Strong" and "Needs more revision" from the student's own answers. "Mark as memorised" in My Notes. Hidden while the private record is locked. `src/lib/revision/cards.ts`, `src/components/revision/MorningRevision.tsx`.

### Change: Voice notes
- **What:** `/voice-notes` (Practice) records up to 2 minutes in the student's own voice. Saved only on the phone, with the title and audio locked with the student's private key; they come up in Morning revision. `src/lib/voice-notes/store.ts`, `src/components/voice/VoiceNotes.tsx`.

- **Tested:** unit tests (backlog grouping, replan keeps ticked work, memorise stages, tracker counts, voice notes locked) and screen tests (Today backlog card). CI passed.
- **Observer:** CHANGES NEEDED, then fixed: voice notes were stored unlocked on the phone; the microphone could stay on after leaving the page (or a double tap made two recordings); Replan undid "I've done it"; voice notes and empty notes were counted in the tracker; the tracker showed 0 while locked; a subject doing well could be listed as weak; "About 1 hour" for 10 minutes; the Today link didn't scroll to the Backlog; delete had no confirm.
- **Follow-ups:** ticking several Backlog topics very fast on a slow connection may show the "changed on another device" message (same as ticking sessions today); voice notes don't move to a new phone.

---

## 2026-11-08 · Competitor features, group A part 1: Listen, voice guide, daily thought, sticky notes, study techniques (no AI)

**Owner decision (8 Nov):** from the competitor list, build group A first: features that cost nothing to run (no AI, no server storage).

### Change: Listen (text to speech) and voice guide
- **What:** a "Listen" button reads aloud My Notes, Explain/Story/Revise answers, lecture notes and Morning revision cards in the phone's own voice (Hindi or English, picked from the text). "Read each step aloud" in Personalize reads first-run steps and study-style questions as they appear. Free: the phone does the speaking.
- **Files:** `src/lib/speech/speak.ts`, `src/components/speech/ListenButton.tsx`.

### Change: Daily thought, sticky notes, study techniques
- **Daily thought:** one short line on Today, chosen for the student's study style, changing each day (India time). `src/lib/motivation/tips.ts`, `src/components/hub/DailyThought.tsx`.
- **Sticky notes:** pin up to 5 notes from My Notes to Today as coloured sticky notes; unpin from Today; deleting a note unpins it. Kept in the private record. `src/lib/notes/pins.ts`, `src/components/notes/StickyNotes.tsx`.
- **Study techniques:** `/techniques` (Practice) lists 9 methods (Pomodoro 25+5, long block 45+15, warm start, active recall, spaced revision, Feynman, story-picture, mixing topics, blurting) with the ones that suit the student's study style first. `src/lib/study/techniques.ts`.

- **Tested:** unit tests (speech chunks and language, pins, tips by style and day, techniques) and screen tests (Listen start/stop). CI passed after fixing a missing sign-in scope in My Notes.
- **Observer:** CHANGES NEEDED, then fixed: pinned notes stayed after deletion; "pinned" was shown before the private record had opened; Chrome cut off long reading (now read in short pieces); Android stop/start race; voices that load late; reading carried over between revision cards; warm-start text said 10 minutes while the timer is 15.
- **Follow-ups:** voice quality depends on the phone; Hindi needs a Hindi voice installed on the phone.

---

## 2026-11-05 (late morning) · "Me" renamed "Tools"; pricing worked out

- **Tab rename (owner):** "Me" is now **Tools** (page title "Study tools"), grouped as Highlights (YouTube lecture notes, My study style), Plan and notes, and Settings (Personalize, Plan and payment, Account). The address stays `/me`.
- **Pricing:** worked out in the doc "ORYZEN Learn pricing: students and coaching classes" (https://claude.ai/artifact/2VVuguFkZeDf3M6g4RFCAp). Recommendation: Pro ₹149 a month or ₹1,499 a year (incl. GST); coaching ₹79 / ₹69 / ₹59 per student a month + GST by size. ₹999 a year is not recommended (thin or loss-making). To confirm in the first month: Google's real bill and real usage.
- **Colleague link:** the Preview branch address is `oryzen-learn-git-feature-45518b-ayurchikitsak05-8316s-projects.vercel.app`; it is behind Vercel sign-in, so colleagues need a share link (23 hours) or Vercel Authentication turned off for the project.

---

## 2026-11-05 (morning) · Redesign, part 7: My study style (38 questions, 7 styles) and Highlights

**Owner decisions (5 Nov):** the questionnaire must be full-length, using the classical body-type questions without calling them Prakriti, plus our own study questions; most people are a mix, so there are 7 types (three single, three two-type mixes, and all three even), each with its own combined plan. YouTube lecture notes must be easy to find, with a clear heading on the first page.

### Change: My study style
- **What:** 38 questions, one per screen with a back button: 26 about the student (body build, skin, hair, eyes, temperature, weather, sweat, appetite, eating, thirst, digestion, food, sleep, dreams, energy, movement, speech, voice, learning, stress, decisions, routine, money, friendships) and 12 about studying (focus span, breaks, daily hours, best time, starting, distractions, understanding, notes, memory, exam nerves, sound, help). Plain English; no Sanskrit and no "Prakriti" on screen.
- **Result:** one of 7 styles (Spark & Sprint, Laser & Logic, Anchor & Endurance, Spark with Structure, Clear and Steady, Warm Lift, Even Blend) with the mix, strengths, watch-outs, "Your study day", study settings and tips. "Use these settings" sets the sprint timer, break, daily goal, focus sound, Take My Study helper and the distraction guard. Mix rule: top two within 15 points; all three within 15 points = Even Blend (same rule as the saved profile).
- **Files:** `src/lib/study/style-quiz.ts`, `src/components/study/StudyStyleQuiz.tsx`, `src/app/onboarding/page.tsx`, `src/app/body-type/page.tsx`. The old 45-question flow is no longer shown.
- **Owner review:** all questions and the 7 plans are in the doc "My study style: questions for review" (https://claude.ai/artifact/GUvDkFVGLZzwfDjKgsiDrv).
- **Owner review done (5 Nov):** answers confirmed; every question counts the same; no questions removed for under-18s, but every question now has "I'm not sure, skip this question" (skips aren't counted; skipping more than half of Part 1 shows a rough-guide note); no nails or teeth; a hunger-tolerance question added (now 27 + 12 = 39); names and descriptions confirmed.

### Change: Highlights
- Today and Me now start with a "Highlights" heading: YouTube lecture notes (larger card) and My study style.

- **Tested:** unit tests (38 questions, no Sanskrit on screen, scoring, all 7 styles, settings and tips) and a screen test answering all 38 questions. CI passed.
- **Observer:** APPROVE WITH FOLLOW-UPS. Fixed: the mix cut-off differed from the saved profile (reader and plan disagreed); save messages claimed success when the private record was locked or the student was signed out; a double tap could answer the next question; "Take it again" kept old answers.

---

## 2026-11-05 · Redesign, part 6: morning revision and the distraction guard (no AI)

### Change: Morning revision
- **What:** `/revise` shows 5 quick cards a day from the student's own My Notes (title on the front, the note on the back). "I remembered" brings a card back after 1, 3, 7, then 14 days; "Not yet" brings it back tomorrow. Today's "Revise" button now opens this free screen instead of AI questions (Test me stays under Practice). Files: `src/lib/revision/cards.ts`, `src/components/revision/MorningRevision.tsx`.
- **Daily reminder ("alarm"):** added to the phone's own calendar, so it rings with the app closed and needs no server or push service: a calendar file for iPhone and other calendars, and a Google Calendar button for Android.

### Change: Distraction guard
- **What:** if a student leaves the app for more than a minute during a sprint, the timer pauses from the moment they left. On return a "Welcome back" box says how long they were away and how much is left, and offers Continue, "I was studying (count that time)" for paper books, Stay paused, or End sprint. Works on the sprint screen and in the reader; time in another ORYZEN tab doesn't count. On/off in Personalize. Files: `src/lib/sprint/guard.ts`, `src/components/sprint/FocusGuard.tsx`.

- **Tested:** unit tests (card spacing, calendar file, pause timing, credit, other tabs) and screen tests (revision round, welcome-back flow, guard off, short trips). CI passed (one database-job setup flake, re-run green).
- **Observer:** APPROVE WITH FOLLOW-UPS. Fixed: a reload while away lost the away time; studying in a second tab caused false pauses; the dialog didn't take focus or close with Escape; re-adding the reminder stacked a second one; Android couldn't open the calendar file; reloading started a new round; locked record lost progress silently.
- **Follow-ups:** picking a PDF or using the camera for over a minute can pause a sprint ("I was studying" fixes it); My Notes and the plan screen don't run the guard; reminders not yet tried on real phones.

---

## 2026-11-04 (night) · First real lecture-notes test on Preview

- **Owner actions done:** migrations `20261104000001` (lecture notes) applied to Learn Preview; Preview keys confirmed set; owner's Preview account set to Pro for testing.
- **First tries:** the first showed the "monthly limit" message with nothing counted (two requests at once cancelled each other). The second got a Google server error. Fixed in PR #8: the earlier request wins; one retry at Google's default picture rate; errors are logged and shown as a short code.
- **Third try (PR #8 Preview): notes made.** Yale lecture `KOKnWaLiL8w` (72 minutes): 168,320 prompt tokens, 1,596 output tokens, **₹5.14** at the price in our code (about ₹9 at Google's higher listed price). About 31 tokens a second, so the one-picture-every-5-seconds setting was accepted. **Real cost: about ₹4.3 per hour of lecture.**
- **Timestamps were wrong:** the AI's times in seconds ran past the end of the video (an opening topic showed 1:30:00), and sorting by them shuffled the notes. Fixed in PR #8: times are written as MM:SS like the video shows, and the notes keep the lecture's order.
- **Retest (5 Nov, owner deleted the old notes and made them again):** times correct and in order (00:00 course overview, 03:08 course organisation, 38:34 constant acceleration). Only 5 sections for 72 minutes, so the AI is now asked for a section about every 5 minutes (output is a small part of the cost).

---

## 2026-11-04 · Redesign, part 5: notes from YouTube lectures

**Owner decision (4 Nov):** go ahead with YouTube lecture notes, with costs shown first. Estimated cost: about ₹5 per hour of lecture (₹7 for the 90-minute cap) at the price in our code, about 1.8× if Google charges its higher listed price.

### Change: "Notes from this lecture"
- **What:** on the video screen, a student pastes a public YouTube link and taps "Make notes". Google's Gemini watches the first 90 minutes (low detail, one picture every 5 seconds plus the audio) and returns timed notes: headings, study points and the likely exam point, each with a timestamp.
- **Cost controls:** notes are made once per video and shared, so the next student gets them free. New lectures a month: Free 1, Pro 8 (one file: `src/lib/video/lecture-notes.ts`). Not counted in daily AI helps or the reading AI limit; this is its own budget. Students can't see or change the shared table, and can't reset their count. A second tap on the same video is refused for 10 minutes. Failed or private videos aren't counted; a timed-out call is counted at the worst-case cost, because Google may still bill it.
- **Share with a friend (owner idea, 4 Nov):** after notes are made, a "Share with a friend" button opens the phone's share sheet (or WhatsApp) with a link to the same lecture. The friend's copy is free and doesn't use their lectures, so sharing saves us money and brings in new students.
- **Files:** `src/lib/video/lecture-notes.ts`, `src/lib/video/lecture-notes-server.ts`, `src/app/api/video/notes/route.ts`, `src/components/video/LectureNotesCard.tsx`; migration `20261104000001_lecture_notes.sql` with database test `supabase/tests/lecture_notes.sql`.
- **Needs to work:** the migration applied, `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` set. Without them the card says "not switched on yet" and nothing is spent.
- **Tested:** unit tests (parsing, limits, sharing, private videos, timeouts, cut-short answers, double taps) with a fake database; database test for the access rules. **Not tested:** a real Gemini call (needs owner approval, about ₹5 on Preview). Whether Google accepts "one picture every 5 seconds" for YouTube links is unconfirmed; if not, costs are about 2×.
- **Observer:** CHANGES NEEDED on the first pass. Fixed: timed-out calls could be repeated for free while Google still billed them; answers cut short were charged to the student; a double tap paid twice; any student could read who added which video and what it cost; non-entitled accounts could use the free lecture.

### Owner decisions
- Monthly lecture numbers, and whether to sell a "Lecture Pack" (about 30 new lectures for ₹149 a month) for coaching students. One student using it for every class alone costs ₹130–900 a month; sharing in a batch brings that to about ₹25.
- Approve one real test on Preview (about ₹5).
- Legal check: notes made from YouTube videos (already on the list).

---

## 2026-11-03 (night) · Redesign, part 4: Personalize my space

### Change: a simpler Personalize screen
- **Problem:** Personalize offered three "experiences" (Focus, Studio, Momentum) with previews of hidden features (stickers, garden, badges), plus accent, rewards and decoration switches. Focus sounds only played on that screen.
- **Fix:** four sections, as on the design board: **Colours** (Beige, Clay, Teal, Peach and Night; the study style suggests one), **Reading text** size, **Focus sound** (now plays while a study sprint runs), and the **Take My Study helper** (Meera, Teacher · Aarav, Friend · Kabir, Coach). File: `src/components/experience/PersonalizeSpace.tsx`, `src/lib/experience/colours.ts`.
- **Tested:** colour tests (theme switch, Night, shared phone) and a screen test for colours and the helper. CI passed.
- **Observer:** APPROVE WITH FOLLOW-UPS. Fixed: a sound could start after a sprint was paused (when the browser held the audio); one student's light colour erased another student's Night on a shared phone; sound choices were lost while the private record was locked; the older Focus look was wrongly shown as "Beige"; blocked storage could crash the colour change. Changing the helper starts a fresh chat; the screen says so.
- **Follow-ups:** the light colour itself is shared by everyone on one browser; the old Focus/Studio/Momentum dashboards are now unused code to clean up; arrow-key movement inside the colour and helper choices.

---

## 2026-11-03 (night) · Redesign, part 3: first-run screens

### Change: one-minute setup for new students
- **Problem:** a new student landed on Today with "No plan yet" and a seven-step plan form (chapters, commitments, sleep times) before anything useful happened.
- **Fix:** a new `/welcome` screen. Step 1: tap the class or exam (Class 10, 11, 12, NEET, JEE, College), subjects and exam month; this becomes a plan of about 2 hours a day. Step 2: upload a first PDF (the reader opens with a "press and hold a line, tap Explain" tip) or add a book later. Today's "Make my exam plan" now opens this screen; the full form stays on the plan screen.
- **How the plan is made:** chapters are named "Chapter 1, 2, …" using rough NCERT chapter counts (for example Class 12 Physics 14, NEET Biology 32); students rename or remove them on the plan. Boards default to February so the plan finishes before mid-February exams. The plan is created on the plan screen once it knows the student has none, so it syncs to the account like any other plan.
- **Left out on purpose:** the "From my syllabus" NCERT books on the design (needs the NCERT precompute and a legal check) and the age question with parent approval (needs the DPDP decision below).
- **Tested:** unit tests for months, suggestions, subject cleaning, Hindi subject names and the planner accepting the result; screen tests for the welcome flow and Today. CI passed.
- **Observer:** CHANGES NEEDED on the first pass. Fixed: on a shared phone one student's answers could become another student's plan (answers are now tied to the student and expire after a day); offline, a plan could be made that then clashed with the account's plan; Hindi subject names merged into one; exam dates could be a day away; an existing plan silently ignored the new answers. Second pass: APPROVE WITH FOLLOW-UPS; its two points (students close to the exam couldn't pick this year's month; a slow sign-in check could freeze the buttons) are fixed.

### Owner decisions
- **Under-18 students (DPDP Act):** collecting data from minors needs verifiable parent consent. Decide how (parent email or phone OTP) before public launch; the screen is ready to add the question.
- **Chapter counts** are approximate and can be replaced with real chapter names per class later.

---

## 2026-11-03 (evening) · Redesign, part 2: "My Notes", and a daily AI-help allowance

**Owner decision (3 Nov):** don't use the word "notebook" anywhere students see it, so the app isn't confused with Google's product. Chosen word: **My Notes**.

### Change: "Notebook" is now "My Notes"
- Every student-visible label, button and message now says My Notes ("Save to My Notes", "Open My Notes"). Saved data keys, routes and the API are unchanged, so nobody loses notes.

### Change: daily AI helps
- **Problem:** AI calls had no per-day limit, only a ₹70 monthly wallet per student, and Free got the same as Pro.
- **Fix:** Free gets 5 new AI helps a day, Pro (paid or class-sponsored) 40. Saved answers never count. Illustrate, Story and Ask My Book count as two. The day resets at midnight India time. When the helps are used, the reader says so plainly ("Saved answers, reading, notes and practice still work") and no paid call is made. Monthly safety net: Free ₹25, Pro ₹70; reaching it now shows a message too instead of a silent basic answer. Files: `src/lib/ai/daily-allowance.ts`, `src/lib/ai/gateway.ts`, `src/app/api/ai/lens/route.ts`.
- **Tested:** unit tests for the counting rules and India day; gateway tests that a used-up allowance makes no paid call, saved answers still come back, a double help is refused when one is left, and the next day gets the real answer.
- **Observer:** CHANGES NEEDED on the first pass. Fixed: a blocked request was being saved as that passage's answer (the student would never get the real one); the first monthly cap (₹5) would have run out after about a week; a monthly cap gave a silent fallback; one leftover "notebook". Left as follow-ups: two requests sent at the same instant can both use the last help (the monthly cap still limits money); if the usage table can't be read, the daily limit doesn't apply (monthly cap still does).

### Owner decision
- Daily helps (5 / 40) and monthly safety nets (₹25 / ₹70) can be changed in one file. At about ₹0.17 a help, a Free student who uses every help every day costs about ₹25 a month; most will use far less.

---

## 2026-11-03 (afternoon) · Redesign, part 1: four tabs, Today screen, Take My Study replies

**Owner decisions (3 Nov):** keep the study style (optional, renamed Spark, Laser, Anchor, with a disclaimer); Take My Study uses written replies, no AI; YouTube lecture notes, Master Study Book, Personalize, alarm quiz and distraction guard stay; studio, garden, badges, passport, museum and Study Universe are hidden. Screens were agreed on the design canvas first.

### Change: four tabs and a Today screen
- **Problem:** home was eight equal tiles and six tabs; nothing said what to do next.
- **Fix:** tabs are now Today, Books, Practice and Me. Today shows one Start button for the day's plan (or "Make my exam plan"), revision, "Can't get started?", progress and the last book. Practice and Me list the kept features. Studio, Study Universe and the institute dashboard redirect to Today; their code is kept. Files: `src/components/hub/TodayHome.tsx`, `src/lib/navigation/tabs.ts`, `src/lib/access/gate.ts`.
- **Correction to the earlier review:** new students already get the free plan at sign-up, so they normally land on home, not the price page.

### Change: Take My Study written replies
- **What:** six starting buttons ("I can't get started", "I'm too tired", ...) answered from the reply library doc in Teacher, Friend or Coach tone, with follow-up buttons that lead to a sprint, the reader or questions. File: `src/lib/companion/library.ts`.
- **Safety:** worrying words in English, Hinglish, Hindi or Marathi always get the Tele-MANAS 14416 reply and a Call button, before anything else. The list is deliberately broad ("this exam will kill me" also gets it). Owner to review the word list before launch.

- **Tested:** CI 86 test files, 495 tests passed; type check clean; build passed. Preview deployment built; signed-in screens not yet checked in a browser (needs a test login).
- **Observer:** CHANGES NEEDED on the first pass (safety words missed common phrasings such as "i wanna die", curly apostrophes and Hinglish). Fixed and re-tested with every phrase it listed. Other follow-ups fixed: double taps, old labels, links into hidden screens.

### Still to build (next slices)
- First-run screens (exam setup, first book, first win), reader AI-help allowance and cost tags, Personalize with the Universe themes and sounds, YouTube lecture notes via Gemini, alarm quiz, distraction guard, study style 10-question version, prices and Razorpay webhook.

---

## 2026-11-03 · Checks on every change, and paid access locked to real payments

**Starting point:** `main` is what Production runs (21 Oct). Most of the work since then lives on `feature/soft-beige-premium-ui` (58 commits, the Soft Beige study app on Preview). The password hotfix (PR #1) was open and not in that branch. Nothing ran the tests automatically.

### Change 1: automatic checks on every PR
- **Problem:** nobody could prove the app still builds or passes its tests after a change.
- **Fix:** a GitHub workflow (`.github/workflows/ci.yml`) runs the unit tests, type check and production build, plus a lint report. A second job starts a throwaway Supabase database, applies every migration and runs the database tests in `supabase/tests/`.
- **Found along the way:** the lockfile was made on a Mac and misses Linux parts of three packages, so a clean Linux install failed. CI adds the missing parts at the same versions; the lockfile itself is unchanged.
- **Result on the branch:** 81 test files, 451 tests passed; type check clean; build succeeded. Lint reports 32 older React-rule errors (lint is skipped during Vercel builds, so they don't block deploys; recorded as an open item).

### Change 2: the password-takeover hotfix brought into the study app
- **Problem:** the study app branch still let a failed sign-in replace the account's password. The database part was already removed; this removes the app part.
- **Fix:** merged PR #1's branch. Failed sign-in now says to use an email link; recovery goes through `/auth/reset-password`.

### Change 3: paid access only after a verified payment
- **Problems (launch audit, 3 Nov):**
  1. Any signed-in student could call the database's checkout function directly and become a paid member without paying.
  2. If the payment setting on Vercel was missing or misspelled, the app silently switched to "placeholder" mode, where pressing Confirm granted paid access for free.
  3. A student could make themselves an admin or paid on their first profile save, add themselves to any coaching institute (and read its files), or raise their own plan and booster balance.
  4. The quota page accepted "upgrade plan" and "buy booster" with no payment.
- **Fix:**
  - Migration `20261103000001_lock_paid_access_and_profile_columns.sql`: payment completion now only runs for the server, after Razorpay or Stripe confirms; the old student-callable function is switched off; profile role, access and institute, and the plan and booster balance, can't be set by a student.
  - App: `src/lib/supabase/admin.ts` completes a checkout with the server key after verification; Production refuses checkout instead of using placeholder mode; quota route only meters; profile save no longer touches the institute.
  - Also: the in-browser institute demo and the Gemini model diagnostic are hidden on Production; checkout refuses to start if the server key is missing, so a student is never charged without getting access; two scratch test scripts that contained a demo account password were removed.
- **Tested:** database tests on a real local Supabase (all 10 pass: the old function and the new one are refused for a student; self-upgrades are ignored; a privileged first profile is reset; usage counting still works; the server path grants access, refuses the wrong provider or student, and is safe to retry). Unit tests for the payment-mode rule and source guards.
- **Observer:** APPROVE WITH FOLLOW-UPS. Its one pre-merge point (a vault change that would have permanently locked away another student's notes on a shared browser) was reverted; the original issue it addressed is low-risk and stays as an open item. Its other points were fixed: checkout now refuses when the server key is missing, and a production server outside Vercel also counts as Production.
- **Not tested:** a real Razorpay or Stripe payment on Preview. That needs the Preview keys and a test purchase.

### Owner decisions and actions
- **Apply the migration** to Learn Preview (`gxthbneiryvdrsduktza`) first, then Production (`mazzciufouqcxmwaacyu`), **together with the deploy** of this code. Old code can't complete checkouts once the migration runs.
- **Set `SUPABASE_SERVICE_ROLE_KEY`** in Vercel (Preview and Production) if it isn't there. Checkout needs it.
- **Change the password** of the demo account `oryzen.owner.demo@example.com`: it was in two scratch files in the repo history, and the repo is public.

## Open items
- [ ] Apply `20261103000001` to Preview, then Production with the deploy (owner)
- [ ] Apply the three files in `supabase/pending/` to Production (AI cache isolation, roadmaps, reader sync). The study app already uses them; without the cache one, cached AI answers are readable by every student.
- [ ] Stripe and Razorpay webhooks: access is granted once and never ends; a monthly plan should lapse when renewal fails or the student cancels. Needs an owner decision on renewals.
- [x] Daily AI helps enforced on the reader (Free 5, Pro 40) — 3 Nov
- [ ] Daily helps: two simultaneous requests can both use the last help; usage-table read errors skip the daily limit
- [ ] Index `ai_usage_logs (user_id, created_at)` when usage grows
- [ ] Institute dashboard: connect to real instructor data (hidden on Production until then)
- [ ] 32 lint errors (React rules) to clean up
- [ ] Commit a lockfile that includes Linux builds
- [ ] Reader-vault wraps keys for any owner id a signed-in user names (low risk: affects only that user's own browser); redesign the legacy-migration flow
- [ ] Students can still reset their own daily usage counters; move metering server-side
- [ ] Pin the Supabase CLI version in CI
- [ ] Owner: review the Take My Study safety word list
- [ ] Owner: decide parent consent for under-18 students (DPDP) before public launch
- [ ] Apply `20261104000001` (lecture notes) to Preview, then Production
- [ ] Lecture notes: a way to redo bad shared notes for a video
- [ ] Live end-to-end testing on Preview with a test student account

## 17 Nov 2026 — Fixes from the first manual test (Scenario 1, light student)

Claude used the Preview app in Chrome as a student: uploaded a PDF, used Explain, saved a note, highlighted, revised, practised, and downloaded the study data.

- **Revision progress was lost on every reload (fixed).** A card marked "I remembered" went back to "New" after the page was reloaded. Cause: revision progress, sticky notes and the study profile were saved on the device but were missing from the list of records the app reads back. The saved data was never deleted, so students get their progress back once this is live. A new test checks that every saved record is on that list.
- **"Add your first book" / "Open a document" shown while loading (fixed).** For about 10 seconds after a reload, Today and the reader said there was no book. They now say "Your books · Opening…" and "Opening your books…".
- **Wording:** Today and Tools now say "YouTube lecture topics" (AI lecture notes are off). The pricing page says "YouTube lecture topics: unlimited" instead of "1 / 8 lectures' notes a month". Fixed "Saved to My Notes as a outline".
- **Checked and working:** Explain (under 10 s), AI-helps-left counter, My Notes, highlight kept after reload, Morning revision, Practice, Download my notes and Download everything.
- **Lecture title still showed "Your lecture" (fixed).** On Preview the server got all 12 chapters of a test video but no title: YouTube sends our server a page without the title tags. The app now also tries the title inside the video details and the page's `<title>`, and if both are missing asks YouTube's free public oEmbed address for it.
- **A student's YouTube lecture disappeared after reload (fixed).** Topics were saved, but the Videos page read them before the account's private storage had opened, so it found nothing. It now waits for the account first.
- **Focus timer and Sprint screens could start from an empty record after a reload (fixed).** Same cause: they read before the account's private record had opened. The focus timer could then save its empty timer over the real one, losing that session's studied minutes. Both now wait for the account first.
- **Today took about 20 seconds to show the study plan (fixed).** Each page load sent about 12 "who is signed in?" requests at once; each took ~3.5 s and they queued. Now the page sends one and shares the answer.
- **Sprint history showed the planned length, not the time studied (fixed).** A 15-min sprint completed after 2 minutes read "Completed · 15 min" while Today counted 2. It now reads "Completed · 2 of 15 min studied".
- **Mark topic now uses the moment it was tapped** (typing the heading took ~5 s, so topics landed late), and lecture notes show bold/italic instead of raw `**` marks.
- **Chapter study book showed only sample books (fixed).** It read the student's saved passages before the account opened. It now waits. Open question for the owner: it still offers only the two demo lectures, because student lectures now have topic headings but no transcript.
- **One fix for the whole "read too early" family.** The shared helper that tells screens who is signed in now answers only after the student's private record is open. My Notes, Sprint dock, Strict mode, Focus guard, the coach, Universe and the companion bubble all use it or now wait the same way.

## 18 Nov 2026 — Faster sign-in check (after re-testing PR #24 on Preview)

PR #24 cut the "who is signed in?" requests from 12 to 4, but each still took 3–4 s and they ran one after another, so Today still took ~14 s to show the plan.
- The answer is now reused for 15 seconds and forgotten on sign-in and sign-out.
- Server functions now run in Tokyo (`hnd1`), next to the database (`ap-northeast-1`). Before, they ran in the default US East region, so each database trip crossed the Pacific. This setting also applies to Production when this branch reaches it.
- PR #24 re-checked on Preview: revision progress came back ("Learning 1"), the saved YouTube lecture and its marked topic survive a reload, and the server now returns real video titles. Lectures saved earlier as "Your lecture" now look up their real name once when restored.

## 18 Nov 2026 — Heavy AI test (Scenario 3) and word pop-up fix

- All seven AI tools (Explain, Illustrate, Story, Test me, Revise, Learning-profile lens, Ask My Book) answered on Preview in 8–11 s on a full textbook paragraph, at ₹0.08–0.21 per request (about ₹0.14 on average). Illustrate, Story and Ask My Book count as 2 helps, as labelled. A Revise answer saved as Cornell became 2 revision cards.
- **Fixed:** triple-clicking to select a paragraph opened the word-meaning pop-up on top of the selection toolbar, so the next tap missed. The meaning now opens after a short pause and not at all when the click is part of a double or triple click.

## 18 Nov 2026 — Owner decisions after the manual test

- **New accounts keep Pro limits (40 AI helps a day)** — owner's decision; no change.
- **Focus timer is back:** new Focus timer page (`/focus`) with study/break blocks, End session (saves minutes studied) and Extend, linked from Today and Tools. Study Sprint stays.
- **"My PDFs by subject" now includes the books from Books.** Under "My books, by subject", each book gets a subject chosen from the library's subjects (now added with "Add subject"); books are grouped by subject, and tapping one opens it in the reader. Sample books are grouped separately. The subject choice is a private study record (`oryzen_book_subjects_v1`).
- **Chapter study book offers the student's own YouTube lectures** first (with their topics), the two demo lectures below, marked Demo. Topic-only lectures use the topic heading where AI notes would have given a key point.
- **Duplicate "Hindi" subjects explained and prevented.** The test account had three "Hindi" subjects created in the same second on 8 Nov: adding a subject in My Notes saved a new one on every tap. The server now reuses an existing subject with the same name (ignoring capitals), and the Add button is disabled while it works. The three existing duplicates are left as they are (test data).
- **Tools → Account and privacy opened the sign-in form for a signed-in student, with no way to sign out there (fixed).** It now opens an account page with the email, Sign out, "Email me a link to change my password" and the privacy links.
- Re-checked after sign-out and sign-in on Preview (18 Nov): notes, subjects, revision progress and today's AI-help count all came back exactly. Focus timer page works ("Session saved: 1 min studied"). "My books, by subject" lists both books plus the samples.
- **A subject's own page now shows "Your books in <subject>"** (tap to open) with a picker to add a book from Books. Before, adding a subject opened a page that didn't show the books filed under it. The uploads list there is now labelled as the subject's AI-chat textbooks.
