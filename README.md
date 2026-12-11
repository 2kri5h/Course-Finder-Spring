# IITB Spring Course Finder

A minimal course finder and timetable planner for the IIT Bombay Spring semester (2026–27).

**Live site:** https://2kri5h.github.io/Course-Finder-Spring/

## Features

- Search by course code, title, instructor or syllabus topic (`/` focuses search)
- Filter by department, type, credits, level, slot, Minor (M) divisions and half-semester
- Course details: description, L-T-P, every division with timings, room, seat limit, instructor, ASC link
- Description button on every course to read just the description
- Timetable tab: full week grid with the IITB slot chart (1A–12C, X1–X3) and lunch band
- Click any slot on the grid to see every course running then and add it directly
- Add courses by code, add your own blocks (clubs, TA hours, unlisted courses) by slot
- Clash detection from actual meeting times (half-semester aware), credit total
- Clash tags in the list and a "Fits my plan" filter
- Click an empty spot on the timetable to find courses running at that time
- Plan saved in the browser; copy/import a plan code to move it between devices
- Light and dark mode, mobile layout

## Files

- `index.html` — the whole app (no build step, no dependencies)
- `courses.json` — course data generated from the ASC running-courses spreadsheet

## Run locally

```
python3 -m http.server
```

Then open http://localhost:8000 (opening the file directly won't load `courses.json`).

Data is from ASC and may change — always confirm on ASC before registering. Unofficial student tool.
