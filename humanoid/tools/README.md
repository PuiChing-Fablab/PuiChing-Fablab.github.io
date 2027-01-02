# Translation pipeline

The site is written in English. The other three languages are applied in the
browser from dictionaries in `assets/i18n/`, so there is only ever **one** copy
of each page to maintain.

```
pages/*.html            English source, with data-i18n="<hash>" markers
assets/i18n/en.json     the English strings, keyed by hash  (generated)
assets/i18n/de.js       German dictionary                   (generated)
assets/i18n/it.js       Italian dictionary                  (generated)
assets/i18n/zh-Hant.js  Traditional Chinese dictionary      (generated)
tools/translations/     the translations you edit           (source of truth)
tools/ui_strings.json   English labels used by live controls and the game
```

Keys are a hash of the English text, so a string is translated once and reused
everywhere it appears — "Home" in the nav is one entry, not six.

## After you edit English text on a page

1. Re-key the pages and refresh the English string list:

   ```
   python3 tools/i18n_extract.py
   ```

   Existing `data-i18n` markers are refreshed when their English text changes.
   New text gets a new hash. A string with no translation simply
   shows in English.

2. Rebuild the dictionaries and see what is missing:

   ```
   python3 tools/i18n_build.py
   ```

   It prints a coverage percentage per language and lists untranslated strings.

3. Add the missing entries to `tools/translations/<lang>.py` — each is a plain
   `"English": "translation"` pair — and run step 2 again.

For runtime labels, add the English string to `tools/ui_strings.json`, then
use `window.PCMSI18n.text(english, values)` in JavaScript. Placeholders such as
`{score}` are substituted from `values`; refresh live labels on `i18n:applied`.
Mark names and live display containers with `data-i18n-skip` so extraction
does not translate or replace them.

## Rules for translations

- Keep HTML tags and entities exactly as they appear in the English:
  `<strong>`, `<i class="bi …"></i>`, `&mdash;`, `&nbsp;`.
- Do not translate people's names, `PCMS-HRG`, `Booster T1`/`K1`, or the
  glossary head-words — `tools/i18n_build.py` already skips those.
- Patterned strings compose automatically. "View photo: <caption>" is built
  from the `view_photo` template plus the translated caption, so captions are
  translated once. Same for "Illustrated portrait of <name>".

## Filling gaps with a machine translator

`i18n_build.py` reports exactly which strings lack a translation. To draft them
with a service such as DeepL, feed it that list and paste the results into the
matching `tools/translations/<lang>.py` — the file is a plain dict, so the
output can be pasted in directly. Always read the result before shipping:
machine output tends to mangle the inline HTML and the robotics terminology.

## Reading fonts

The site serves the variable fonts and their licences from `assets/fonts/`.
The Latin WOFF2 files come from the following Fontsource packages.

| Package | File in the package's `files/` directory |
| --- | --- |
| `@fontsource-variable/source-serif-4@5.3.2` | `source-serif-4-latin-standard-normal.woff2` |
| `@fontsource-variable/source-serif-4@5.3.2` | `source-serif-4-latin-standard-italic.woff2` |
| `@fontsource-variable/fraunces@6.0.0` | `fraunces-latin-full-normal.woff2` |
| `@fontsource-variable/inter@5.3.2` | `inter-latin-wght-normal.woff2` |
| `@fontsource-variable/space-grotesk@5.3.1` | `space-grotesk-latin-wght-normal.woff2` |

After updating Traditional Chinese text, rebuild the dictionaries first.
Run these commands from `humanoid/` in a Python 3.12 virtual environment.
The subsetter checks the source SHA-256 and reports missing characters.
Keep the original TTF outside the site. Commit the updated WOFF2 together
with the dictionaries. Existing deployments need no Python dependencies.

```sh
python3 -m pip install fonttools==4.69.1 brotli==1.2.0
curl -fsSL 'https://raw.githubusercontent.com/google/fonts/main/ofl/notoseriftc/NotoSerifTC%5Bwght%5D.ttf' -o "$VIRTUAL_ENV/NotoSerifTC.ttf"
python3 tools/subset_serif.py "$VIRTUAL_ENV/NotoSerifTC.ttf"
```

## Code Kick

Serve the site over HTTP or HTTPS. The module worker and runtime assets need a
same-origin web server. Running a program starts a fresh CPython interpreter in
a worker with a 3 second execution budget and 96 MiB of WebAssembly memory.
The pitch plays back up to 64 simulated steps. Only best scores persist on the
device. The Python definitions visible under the program heading are also the
source used by the worker and by the tests.

The movement helper follows lesson 05 and advances a virtual clock in ticks of
up to 0.1 seconds. It stops the robot in a finally block. Pitch movement uses
one axis at a time, whole 0.1 m cells or quarter turns, a maximum linear speed
of 0.5 m/s, a maximum angular speed of pi rad/s and durations up to 10 seconds.
The simulation records the course SDK call robot.Shoot(). The extra pass_ball()
function passes to the first teammate in the direction of play. No real robot
or SDK connection is involved.

Run the same CPython binary and helpers as the browser with Node 22.12+.

```sh
node --test tests/game.test.cjs
```

To recreate the runtime assets, use the [CPython 3.14.11 WASI build](https://github.com/brettcannon/cpython-wasi-build/releases/tag/v3.14.11).
The packer verifies the ZIP digest, strips WebAssembly debug sections, limits
memory and bundles a selection of standard modules. Both .bin files use gzip.
The MIT-licensed WASI interface under assets/vendor/wasi contains debug.js,
fd.js, fs_mem.js, wasi.js and wasi_defs.js from the dist directory of
@bjorn3/browser_wasi_shim 0.4.2.

```sh
python3 tools/pack_python.py /path/to/python-3.14.11-wasi_sdk-24.zip
```

## Reusing the PCMS-HRG wordmark

Copy `assets/img/brand/PCMS-HRG_Wordmark.svg` to the destination site. Its
1500 × 254 viewBox matches the full lettering inside the white crest, including
the hyphen and the original spacing. Set only the width and use automatic
height. At 300 CSS pixels wide the letters are 50.8 pixels high.

```html
<img src="PCMS-HRG_Wordmark.svg" alt="PCMS-HRG" width="1500" height="254"
     style="width: 300px; max-width: 100%; height: auto">
```

## Updating team photos and members

The homepage carousel uses a single numbered set of WebP images in
`assets/img/brand/banners/`. Keep the active slide's `src` and the other
slides' `data-src`, dimensions, alt text and vertical crop (`--focus`) in
`pages/home.html` in sync. The first photo is also the social preview.

- Edit the public directory in `assets/js/roster.js` only. Keep each person's
  `id` stable for existing links. Change a student's `status` from `active`
  to `former` to move them to Former Members while keeping their name, avatar,
  `joined` year and `lines`. Use `active` to restore them. Set `lines` to an
  array of programme codes, e.g. `["T1", "K1"]`. Coaches use a `role` of
  `head` or `technical` and a public email. Avatar filenames are relative to
  `assets/img/avatars/thumb/`.
- Reload after publishing. Home, About and Contact read this file directly.
  Counts, filters, portraits and the globe update together. Historical reports
  and group photos keep their original participants. The optional check
  `node tools/roster.mjs` validates the directory without writing any files.
- After replacing avatar JPGs or updating the galleries in
  `pages/activities.html`, run `node tools/photos.mjs` with ImageMagick and
  cwebp installed. Use `data-full` on an anchor or `data-original` on the
  image for the full-size source. Use its corresponding `thumb/*.webp` file
  for the inline image. The tool also builds the pool of heading photos and
  one `thumb/strip.webp` per multi-photo event in gallery order. Rerun it
  when reordering photos, even when all the original files stay the same.
- Run `node --test tests/*.test.cjs` from the humanoid directory and commit
  generated scripts and previews alongside the source pages.
