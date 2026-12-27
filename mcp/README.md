# Course Finder MCP server

Lets Claude (or any MCP client) query the Course Finder data. Read-only, no login, stores nothing.
It reads `public/courses.json` and `public/grades.json` from the `main` branch and refreshes them hourly, so updating the site's data updates this too.

Tools: `analyse_transcript`, `search_courses`, `get_course`, `grade_history`, `check_timetable`, `cme_rules`, `cme_progress`, `past_courses`.

- Endpoint: `/mcp` (Streamable HTTP, stateless)
- Local run: `LOCAL_DATA=../public node dev.js`, then use `http://localhost:8787/mcp`
- Deploy: Vercel, with Root Directory set to `mcp`
