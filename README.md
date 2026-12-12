# Course Finder — IIT Bombay Spring 2026–27

Live: **https://2kri5h.github.io/Course-Finder-Spring/**

A course finder and timetable planner with the ResoBin interface, running entirely in the browser on the
Spring 2026–27 ASC course list. No login, no server.

## What's added on top of ResoBin
- Course data from the ASC running-courses spreadsheet (1004 courses, all divisions, slots, rooms, instructors)
- **Description** toggle on every course card, plus the course's slot shown inline
- Click any empty cell in the Week timetable to see every course running then and add it (optionally only ones that fit)
- "Avoid slot clash" filter checks real overlaps (e.g. L-slots vs lecture slots), not just identical slot names
- Timetable, favourites and planner events saved in your browser (localStorage)
- Grading history since Autumn 2022 on every course (grade strip, average, per-semester runs with professors)
- Eligibility tab: prerequisites, equivalents, instructor consent, who can register, pre-registration criteria
- Professors page: what each professor teaches now and how their past courses were graded
- "Usually offered" pattern (Spring only / both semesters / usually Autumn / new) from the 2022–26 record
- Past semesters: browse every course that ran in any semester since Autumn 2022, with professors and grading
- Quick search (Ctrl K, `/`, or the search icon on mobile): jump to any course, professor, page or saved search
- Recently viewed courses and saved searches on Home
- Compare up to 4 courses side by side (slot, timing, fit with your timetable, grades, seats, consent, prerequisites)
- Backups per timetable course: "Find backup" shows only courses that fit if that course is dropped; one-tap swap; backups included in the pre-reg list
- "Fill a free slot": lists your empty slots and how many courses fit each
- Pre-registration priority: reorder timetable courses, copy the list or download CSV
- Filters for average grade, grading history, instructor consent and prerequisites; grade-weighted sorting

The simple earlier version is at `/classic/`.

## How it works
`src/config/mockServer.js` is an axios adapter that answers every ResoBin API call from `public/courses.json`
and localStorage, so the original UI runs unchanged without DevCom's backend.

## Update the data
```
python3 scripts/build_data.py path/to/spreadsheet.xlsx public/courses.json
npm install --legacy-peer-deps
CI=false DISABLE_ESLINT_PLUGIN=true npx react-scripts build
```
Then publish `build/` (plus `404.html` = `index.html`) to the `gh-pages` branch.

Grading/eligibility data: `python3 scripts/merge_extra.py public/courses.json <catalog.json> <grades.json> public/courses.json public/grades.json`
(catalog/grades from [Courses-Spring-27](https://github.com/tommy-sheth/Courses-Spring-27)).

## Credits
Interface from [ResoBin](https://github.com/DevCom-IITB/ResoBin) by DevCom, IIT Bombay, used under the MIT
License (see `LICENSE`). Grading history and eligibility collected from ASC by Tommy Sheth
([Courses-Spring-27](https://github.com/tommy-sheth/Courses-Spring-27)). Unofficial student tool — always confirm slots on ASC before registering.
