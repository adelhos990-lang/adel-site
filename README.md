# منصة م. عادل حسام — الثاني والثالث الثانوي

Static site. Two grades (الثالث الثانوي and الثاني الثانوي), each with its own
lecture list and its own exams. One lecture = one page holding the session
video (one part or several titled parts) + the PDF. One exam = one page of multiple-choice questions with an
instant score. Exams are reached from inside the grade, not from a separate
section: the grade page holds the lectures and then that grade's exams.
No build step, no framework, no server. Host it free on GitHub Pages.

**Flat layout on purpose:** every file sits in the repo root, no subfolders.
GitHub's upload page on a phone cannot take folders, so the teacher can extract
the zip on Android, select all files in the picker and upload them in one go.

## Files

```
index.html              homepage (name, photo, the two grade cards)
secondary-three.html    lecture list — الثالث الثانوي
secondary-two.html      lecture list — الثاني الثانوي
lecture.html            one lecture page, reads ?id=lec-1
exam.html               one exam, reads ?id=exam-1 (questions + score)
admin.html              control panel (lectures, exams, site data)
manifest.webmanifest    makes the site installable as an app
sw.js                   service worker (offline + fast repeat loads)
style.css               light theme (the bright turquoise/coral look)
theme-dark.css          dark theme (the original navy + gold look)
theme.js                the light/dark switch in the header
admin.css               admin page only (not affected by the switch)
site.js    exams.js    admin.js     scripts
site.json               name, titles, tagline, phone, whatsapp, photo
lectures.json           the lecture list
exams.json              the exams and their questions
adel-hossam.jpg         photo
icon-192.png  icon-512.png  icon-maskable-512.png  apple-touch-icon.png  favicon.svg
README.md
```

Uploaded PDFs and a replacement photo also land in the repo root
(`lec-01-....pdf`, `photo-<timestamp>.jpg`), because there are no subfolders.

## Grades

Two grades share one codebase. Every lecture and every exam carries a `grade`:
`"three"` (الثالث الثانوي) or `"two"` (الثاني الثانوي). Anything without a
`grade` counts as `"three"`, so older entries keep working.

- `secondary-three.html` lists `grade: "three"` lectures, `secondary-two.html`
  lists `grade: "two"`.
- Each grade page ends with its own exams section (`#gradeExams`), rendered by
  `exams.js` from the exams whose `grade` matches the page's `data-grade`.
  There is no separate all-exams page.
- `lecture.html` follows the lecture's own grade for its breadcrumbs and its
  previous/next links, so the two grades never mix.
- The admin page has a `الصف` select on both forms.

Adding a third grade later means one more list page (copy `secondary-two.html`,
change `data-grade` and the wording) plus a label in `site.js`/`exams.js`/
`admin.js` and the select options.

## Adding a lecture

Open `https://USERNAME.github.io/adel-site/admin.html`, fill:

- الصف — الثالث الثانوي or الثاني الثانوي
- عنوان المحاضرة — e.g. `Lec.1 — Unit 1: Present Perfect`
- التاريخ
- أجزاء الحصة — one or more parts. Each part has an optional title (e.g.
  `الجزء الأول: النطق`) and a link (YouTube plays inside the page, Drive opens
  in a new tab). One part with no title behaves exactly like the old single
  video link.
- وصف قصير — optional
- ملف الـ PDF — upload, max 25 MB

Save. GitHub Pages redeploys in 30–60 seconds.

The admin page talks straight to the GitHub Contents API with a fine-grained
token (Contents: Read and write on this repo only). No Decap, no Netlify
Identity — that stack is deprecated and its GitHub backend needs an OAuth relay
that would have to be hosted somewhere. The token lives in the browser's
localStorage on the teacher's device only.

## Adding an exam

Tab `الامتحانات` in the admin page:

- عنوان الامتحان — e.g. `امتحان Unit 1`
- الصف — picks up the linked lecture's grade automatically
- مرتبط بمحاضرة — optional; if picked, the exam also shows on that lecture page
- وصف قصير — optional
- questions: `+ أضيف سؤال`, type the question, 2–4 options, tick the radio of the
  correct one, optional `توضيح الإجابة` shown to the student after submitting
- `حفظ الامتحان` (or `حفظ التعديل` when editing)

Bulk paste (`الصق أسئلة كتير مرة واحدة`) takes one question per line:

```
She ___ to school. | go | goes | going | gone | 2
```

`|` separates the question from its options; a trailing 1-based number is the
correct option. Instead of the number you can put `*` before the correct option.
Max 4 options per question.

The student opens a grade page, scrolls to `امتحانات الصف`, picks an exam,
answers, presses `سلّم الامتحان`
and sees the score plus the right answer for each question. Everything is graded
in the browser: nothing is sent anywhere, and the teacher does not see who took
an exam or what they scored. The correct answers live in `exams.json` in the
public repo, so treat these as practice/revision quizzes, not exams that carry
marks.

## Data shape

`lectures.json`

```json
{
  "lectures": [
    {
      "id": "lec-1",
      "grade": "three",
      "title": "Lec.1 — Unit 1: Present Perfect",
      "date": "2026-12-17",
      "video": "https://www.youtube.com/watch?v=...",
      "videos": [
        { "title": "الجزء الأول: النطق", "url": "https://www.youtube.com/watch?v=..." },
        { "title": "الجزء الثاني: الحل", "url": "https://drive.google.com/file/d/.../view" }
      ],
      "pdf": "lec-01-unit-1-present-perfect.pdf",
      "desc": "الشرح كامل + ملخص في آخر الملف."
    }
  ]
}
```

`grade` is `"three"` or `"two"` (missing = `"three"`). Order in the file = order
on the page. `pdf` is a bare filename in the repo root.

Video comes in two shapes and both work:

- `videos`: a list of parts, each `{ "title", "url" }`. The lecture page shows
  every part in order under its title, so one session can be «نطق» then «حل».
- `video`: a single link, for older lectures. Used only when `videos` is empty,
  so an existing lecture keeps rendering exactly as before.

Each url accepts YouTube, Drive, Vimeo, or any link (anything unknown renders as
an "open this part" card). The admin page writes `videos` when a part has a
title or when there is more than one part, and keeps the plain `video` field for
a single untitled part.

`exams.json`

```json
{
  "exams": [
    {
      "id": "exam-1",
      "grade": "three",
      "title": "امتحان Unit 1",
      "lecture": "lec-1",
      "desc": "6 أسئلة اختيار من متعدد على أول محاضرة",
      "questions": [
        {
          "q": "Choose the correct answer: She ______ to school every day.",
          "options": ["go", "goes", "going", "gone"],
          "answer": 1,
          "why": "مع he / she / it بنزود s في المضارع البسيط."
        }
      ]
    }
  ]
}
```

`answer` is the 0-based index of the correct option. `lecture` is optional and
matches a `lectures.json` id. `why` is optional.

## Video

Never upload video files to the repo. YouTube (Unlisted is fine) or Drive, and
put the link in the lecture.

## Install as an app (PWA)

`manifest.webmanifest` + `sw.js` + the icons make the site installable from
Chrome on Android ("Install app" / "Add to Home screen"). It opens full screen
with its own icon. Works over https only, so test it on the deployed URL, not
from `file://`. Bump `CACHE` in `sw.js` when you change CSS or JS so phones pick
up the new files.

## Local preview

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Design — two themes

The site ships two complete stylesheets and a switch in the header.

- `style.css` — the light theme: cream background (#FFF8ED), turquoise
  (#0F9D8A) and coral (#FF7A55) accents, white rounded cards. This is what a
  first-time visitor sees.
- `theme-dark.css` — the dark theme: navy (#060A12) + gold (#F2C879). It is the
  site's original look, kept byte-for-byte.

Every public page loads both, with `theme-dark.css` disabled:

```html
<link id="cssLight" rel="stylesheet" href="style.css">
<link id="cssDark" rel="stylesheet" href="theme-dark.css" disabled>
```

`theme.js` does the rest:

- the header button (moon in light, sun in dark, `.themebtn`) flips the two
  stylesheets and sets `data-theme` on `<html>`;
- the choice is stored in `localStorage["ah-theme"]` (`"light"` or `"dark"`), so
  it survives reloads and revisits on that device;
- it also swaps `<meta name="theme-color">` (#FFF8ED / #060A12) so the phone's
  browser bar matches.

A four-line inline script in each page's `<head>` applies the stored theme
before paint, so a visitor who picked dark never sees a white flash.

Default is light. Nothing is stored server-side; each device remembers its own
choice. `admin.html` is not public (`noindex`) and keeps `admin.css` only, so
the switch does not appear there.

Arabic RTL with English section labels, mobile first. Fonts: Baloo Bhaijaan 2 +
Tajawal (headings) + IBM Plex Sans Arabic (body) + Space Grotesk (English
labels).

---

## Accounts, part locks, view limits (v17)

The site now has student accounts. Everything is client-side on the free Spark
plan: Firebase Auth for sign-in, Firestore for profiles, view counts and exam
results. No Cloud Functions, no server.

### One-time setup (the teacher does this once)

1. **Firebase project** — <https://console.firebase.google.com> → add project.
2. **Authentication → Sign-in method → Email/Password → Enable.** Without this
   every sign-up fails with `auth/operation-not-allowed`.
3. **Firestore Database → Create database** (production mode, region
   `eur3` or the nearest one).
4. **Project settings → Your apps → Web app** — copy the config object into
   `firebase-config.js` and set `adminEmail` to the teacher's own email.
5. **Firestore → Rules** — paste all of `firestore.rules`, change
   `PASTE_YOUR_EMAIL` to the same email, press Publish.
6. Open the site, go to `login.html`, press `حساب جديد` and sign up with that
   same email. That account is the teacher: it is auto-approved and it is the
   only account that can approve anybody else.

Until step 4 is done the site keeps working exactly as before (no gate, no
locks): `AH_CONFIG` still holds the `PASTE_...` placeholders, so `auth.js`
switches itself off.

### How it behaves

- **The exam comes first.** A lesson that has an exam linked to it (`lecture` in
  `exams.json`) is gated by that exam: opening the lesson sends the student
  straight to the exam, and the lesson stays shut, with no video and no parts,
  until their best score on it reaches the exam's pass mark. Failing keeps them
  on the exam; retakes are allowed and the best attempt counts. A lesson with no
  linked exam stays open, so link an exam to every lesson that should be gated.
- **Pass mark** is `pass` on the exam, a percentage, default 50 (= half the
  total). The teacher sets it in `admin.html` → `الامتحانات` → `درجة النجاح (%)`.
- A student opens any lecture → gate → `حساب جديد` → the account is created
  with `status: "pending"` and they see only «حسابك مستني موافقة المستر».
  The page listens to their own document, so it unlocks by itself the moment the
  teacher approves.
- The teacher's `admin.html` gets a `الطلاب` tab: the pending queue with
  `موافق` / `ارفض`, then every student with their views per part and their exam
  results (score, start, finish, duration).
- Part 2 stays locked until part 1 has one counted view. The lock says
  «اتفرج على «<part title>» الأول».
- A view counts after 3 minutes of real playback (`viewSeconds` in
  `firebase-config.js`), tracked with the YouTube IFrame API: the timer only
  runs while the player reports `PLAYING`. Pausing, seeking and buffering do not
  count, and a reload starts that part's 3 minutes again.
- After `maxViews` (3) the part shows «خلصت مشاهداتك، كلّم المستر».
- Every exam attempt is one document: score, total, start, finish. Attempts are
  append-only; retakes are allowed and each one is recorded.
- Video links live in Firestore (`lectures/{id}`), not in `lectures.json`, so
  the public repo does not hand out the YouTube URLs. `admin.html` →
  `الطلاب` → `تأمين لينكات الحصص` moves the existing links over in one click
  and rewrites `lectures.json` without them.

### Data shape

```
users/{uid}                       name, email, status(pending|approved|rejected), createdAt, approvedAt
users/{uid}/views/{lectureId}__{part}[__r{round}]   lectureId, part, round, lectureTitle, partTitle, count, firstAt, lastAt
users/{uid}/results/{autoId}      examId, examTitle, correct, total, startedAt, finishedAt
users/{uid}/unlocks/{lectureId}   lectureId, lectureTitle, code, round, at
codes/{CODE}                      code, lectureId, lectureTitle, note, shared, usedBy, usedByName, usedAt, revoked, createdAt
lectures/{lectureId}              videos[], video, access(open|code), updatedAt
```

### Known limits (be honest with the teacher)

- The repo is public, so before the links are moved to Firestore anyone could
  read the YouTube URLs from `lectures.json` on GitHub. After the move they are
  behind the rules.
- Scores and view counts are written by the browser, because there is no server
  on the free plan. The rules stop a student from touching anyone else's data
  and cap a part at `maxViews`, but a student who opens the browser console can
  still fake their own count or score. This is a deterrent for normal use, not
  an exam-proof system.
- One Google account can always sign up a second time with another email.

## أكواد فتح الحصص (v18)

Every lecture now has an access mode, set in the admin page (`الحصة دي تتفتح إزاي؟`):

- **مفتوحة** — any approved student opens it, exactly as before.
- **بالكود** — the lesson stays shut until the student types a code the teacher
  made for them. One code = one student, one use, then it is spent. A second
  viewing needs a new code from the teacher.

### How the teacher uses it

1. `admin.html` → `المحاضرات` → set the lecture to `بالكود` and save. The lesson
   page now shows a code box instead of the video. The save requires being
   signed in with the teacher's Firebase account (`الطلاب` tab), because the
   video links have to live in Firestore, not in the public `lectures.json`.
2. In the lecture list press `الأكواد` → type the student's name (optional) →
   `اعمل كود جديد`. Each code looks like `K7M2-9QXR`.
3. `نسخ` copies the code, `واتساب` opens WhatsApp with a ready message holding
   the code and the lecture name.
4. The list under the codes shows `متاح` / `اتستخدم — <student> · <date>` /
   `ملغي`, plus `إلغاء` (kills an unused code) and `حذف`.

The `الطلاب` tab also shows, per student, every lesson they opened with a code,
the code itself and when. `فتحة 2` means it is their second paid opening.

### How the student sees it

The lecture page shows `الحصة دي بالكود` with one field and `افتح الحصة`. A wrong
code, a code used by someone else, or a revoked code each get their own message.
After a correct code the page reloads itself and the lesson opens normally
(exam gate first, then parts and views).

### Codes and the view limit

Each code is one paid opening. Redeeming a new code for the same lecture starts
a fresh round: the part order resets and each part gets its `maxViews` again
(the counters are stored per round, `__r{round}` in the view doc id). Old rounds
stay in Firestore as history.

### Rules to publish

`firestore.rules` changed for this: it now has `codes/` and
`users/{uid}/unlocks/`, and it carries the teacher's email already filled in.
Paste the whole file in Firebase Console → Firestore → Rules → Publish. Without
that publish the code box answers «مش قادر أفتح الحصة».

### Known limits of the codes

- The video URLs are protected by the rules, but the PDF is still a normal file
  in the public repo, so its direct link works for anyone who has it. The lesson
  page hides it until the code is redeemed; the file itself is not protected.
- A student can pass their account (not the code) to a friend after redeeming.
  The code itself cannot be reused.

## فقاعة المساعد الذكي (v18)

The chat button now carries a small persistent bubble above it:
«أنا مساعد ذكي 🤖 اسألني أي حاجة». It tells whoever lands on the site that the
assistant is an AI, not the teacher.

- It stays visible while the page is idle, hides the instant the screen is
  touched (`pointerdown` / `touchstart` / `mousedown` anywhere), and comes back
  when the finger or mouse is lifted.
- `pointer-events:none`: it can never take the tap that opens the chat, and it
  does not move the layout.
- Same visibility rules as the button: approved students (and the teacher),
  never on exam pages, never on the admin page.
- It hides while the chat panel is open and returns when the panel is closed.
- Wording and on/off live in `ai-chat-config.js` (`introBubble`, `introText`).

## سطر بينوّر مع النزول (v18)

The bio block on `index.html` — «منصة مستر عادل حسام... الحلم مش بعيد» — is now
scroll-driven: the whole paragraph sits dim, and lights up word by word as the
page scrolls down, with a soft glow on the lit words, until every word is lit.
Scrolling back up dims it again. One continuous cascade over the whole block, in
reading order.

- The engine is `hero-glow.js`. `site.js` calls `AHGlow.enhance()` right after
  the bio is filled from `site.json`, so editing the bio in the admin page keeps
  working: whatever he writes in `bio_ar` gets the effect, line breaks included.
- Every word is rendered twice (a dim copy and a lit copy stacked on top), so
  Arabic letter joining is never broken. Only whole words are wrapped.
- Progress is a pure function of `scrollY` for that section, updated on
  `scroll` / `touchmove` / `resize` through `requestAnimationFrame`. Touch
  scrolling works because the `scroll` event is the trigger, not the mouse.
- `prefers-reduced-motion: reduce` or no JS: nothing is wrapped, the line stays
  plain text, fully readable.
- The glow CSS is injected by the script (not in `style.css`), because the site
  swaps stylesheets between the light and dark themes; the dark colours hang off
  `html[data-theme="dark"]`.
- Nothing else moves: the lit copy is absolutely positioned, so the paragraph
  keeps exactly the same height and line breaks.

### Exam protection (v20)

`exam.html` loads `exam-lock.js`, which works on that page only:

- no text selection, no copy/cut, no right-click or long-press menu, no drag
- Ctrl/Cmd + C, X, A, P, S, U are swallowed
- printing and "save as PDF" produce a blank page with a notice
- the page blurs when the tab loses focus or the app goes to the background
- a faint watermark with the student's name and email sits over the page
- on Windows Chrome, PrintScreen clears the clipboard

Per exam, in `admin.html` → `الامتحانات`:

- **`سؤال واحد في الصفحة + وقت`** (`strict`, on by default): one question at a
  time with previous/next and a numbered strip, a countdown that defaults to one
  minute per question (`minutes` overrides it), and an automatic submit when it
  reaches zero. The deadline is kept in `localStorage`, so reloading does not
  restart the clock.
- **`ترتيب مختلف لكل طالب`** (`shuffle`, on by default): question order and
  option order come from a seeded shuffle of the student id + exam id + attempt
  number, so a reload keeps the same paper and a retake gets a new one.
- The teacher's own account always sees the whole exam at once, with no timer.

What it cannot do: a phone screenshot, a second phone photographing the screen,
the browser console, and `exams.json` itself, which is a public file in a public
repo. The blocks stop copying and make a screenshot of one question useless
(the next student sees a different order), but they are not a wall.


### Exam questions in Firestore (v21)

`exams.json` now carries only the exam metadata (id, title, grade, lecture,
desc, pass, minutes, strict, shuffle, qCount). The questions themselves live in
Firestore at `exams/{id}`, readable by approved students only and writable by the
admin only:

```
match /exams/{examId} {
  allow get: if isApproved();
  allow list: if isAdmin();
  allow write: if isAdmin();
}
```

- The exam page reads the doc and merges it over the metadata, so a student
  only ever gets the questions after signing in and being approved.
- The admin page loads the docs on sign-in, so editing works exactly as before.
- `admin.html` -> `الطلاب` -> `تأمين المحتوى` -> `انقل أسئلة الامتحانات للفايربيز`
  moves every existing exam into Firestore in one click and rewrites
  `exams.json` without the questions.
- If the Firestore write fails, the questions stay in `exams.json` so nothing is
  lost.


### أكثر من PDF للمحاضرة (v22)

المحاضرة بقى ليها قايمة ملفات بدل ملف واحد:

```json
{ "id": "lec-...", "pdfs": [
  { "name": "الملخص", "path": "lec-03-summary.pdf" },
  { "name": "الواجب", "path": "lec-03-homework.pdf" }
] }
```

- المحاضرات القديمة اللي ليها `pdf` واحد شغالة زي ما هي — الكود بيعتبرها قايمة
  من ملف واحد.
- صفحة المحاضرة بتعرض كل ملف في سطر: اسمه، واسم الملف، وزرار «افتح» وزرار
  «تحميل»، و«اعرض هنا» على اللاب.
- فورم المحاضرة في اللوحة بياخد أكتر من ملف مرة واحدة، وكل ملف ليه خانة اسم،
  وزرار حذف بيشيله من المحاضرة من غير ما يمس التانيين.
- الملف نفسه بيفضل مرفوع في الريبو لو اتشال من المحاضرة (مش بيتمسح)، بس الطالب
  مش هيشوفه.
- أقصى حجم 25 ميجا للملف الواحد.
