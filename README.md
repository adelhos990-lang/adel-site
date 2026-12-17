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
