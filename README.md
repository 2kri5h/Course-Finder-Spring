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

## Credits
Interface from [ResoBin](https://github.com/DevCom-IITB/ResoBin) by DevCom, IIT Bombay, used under the MIT
License (see `LICENSE`). Unofficial student tool — always confirm slots on ASC before registering.
