# منصة م. عادل حسام — الصف الثالث الثانوي

Static site. One lecture = one page holding the session video + the PDF.
No build step, no framework, no server. Host it free on GitHub Pages.

**Flat layout on purpose:** every file sits in the repo root, no subfolders.
GitHub's upload page on a phone cannot take folders, so the teacher can extract
the zip on Android, select all files in the picker and upload them in one go.

## Files

```
index.html              homepage (name, photo, entry to Secondary Three)
secondary-three.html    the lecture list (Lec.1, Lec.2, ...)
lecture.html            one lecture page, reads ?id=lec-1
admin.html              control panel (add / edit / delete lectures)
manifest.webmanifest    makes the site installable as an app
sw.js                   service worker (offline + fast repeat loads)
style.css  admin.css    styles
site.js    admin.js     scripts
site.json               name, titles, tagline, phone, whatsapp, photo
lectures.json           the lecture list
adel-hossam.jpg         photo
icon-192.png  icon-512.png  icon-maskable-512.png  apple-touch-icon.png  favicon.svg
README.md
```

Uploaded PDFs and a replacement photo also land in the repo root
(`lec-01-....pdf`, `photo-<timestamp>.jpg`), because there are no subfolders.

## Adding a lecture

Open `https://USERNAME.github.io/adel-site/admin.html`, fill:

- عنوان المحاضرة — e.g. `Lec.1 — Unit 1: Present Perfect`
- التاريخ
- لينك الحصة — a YouTube link (plays inside the page) or a Drive link (opens in a new tab)
- وصف قصير — optional
- ملف الـ PDF — upload, max 25 MB

Save. GitHub Pages redeploys in 30–60 seconds.

The admin page talks straight to the GitHub Contents API with a fine-grained
token (Contents: Read and write on this repo only). No Decap, no Netlify
Identity — that stack is deprecated and its GitHub backend needs an OAuth relay
that would have to be hosted somewhere. The token lives in the browser's
localStorage on the teacher's device only.

## Data shape

`lectures.json`

```json
{
  "lectures": [
    {
      "id": "lec-1",
      "title": "Lec.1 — Unit 1: Present Perfect",
      "date": "2026-12-17",
      "video": "https://www.youtube.com/watch?v=...",
      "pdf": "lec-01-unit-1-present-perfect.pdf",
      "desc": "الشرح كامل + ملخص في آخر الملف."
    }
  ]
}
```

Order in the file = order on the page. `video` accepts YouTube, Drive, Vimeo,
or any link (anything unknown renders as an "open the session" card).
`pdf` is a bare filename in the repo root.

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

## Design

Dark navy (#060A12) + gold (#F2C879), Arabic RTL with English section labels,
mobile first. Fonts: Tajawal (headings) + IBM Plex Sans Arabic (body).
