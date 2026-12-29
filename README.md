# Study Buddy

**An AI tutor that doesn't make things up, proves it, and remembers you.**

Study Buddy answers questions (Git first, then AWS, maths, history) using only **trusted official sources**: it reads the page, explains it simply and **cites the URL** on every answer. A public test set measures how faithful the answers are. On request, it switches to a guided course of 5 lessons and remembers where you stopped.

**Live demo:** https://study-buddy-ten-neon.vercel.app (mock mode: sample answers, no API key, free to try; the interface is in French)

![Study Buddy web demo: a question about git merge vs rebase, answered with its official source](docs/images/demo.png)

**Product cockpit:** https://study-buddy-ten-neon.vercel.app/cockpit (in French): vision, backlog, decisions and risks. The page is generated from the project backlog through an allowlist (`npm run cockpit:public`), so no new item is published by default.

## Features
- **Sourced answers**: ask anything about a supported subject. The agent reads the relevant official page (git-scm.com, AWS docs, …), explains it and cites the URL.
- **Domain allowlist**: the agent can only read pages from approved official sites (`src/config/subjects.ts`). An invented URL is never fetched.
- **Learning paths**: `/parcours <subject>` first shows a 5-lesson plan built from the official table of contents (a plan without a source is rejected and never saved), then teaches one lesson at a time with check questions. In the terminal, progress is saved locally: run `/parcours <subject>` again to resume, `/recommencer <subject>` to start over, `/progres` to see all your paths at a glance.
- **Two interfaces, one engine**: a terminal app and a Next.js web app share the same engine.
- **Runs fully offline in mock mode**, with no API key and no credit card.

## Reliability
`npm run eval` runs **20 reference questions** with automatic checks (at least one source cited, every source on the allowlist, every cited page actually read) and a second model that judges whether each answer is faithful to the pages it cites.

**Current score (real run, 2026-12-16, Claude Haiku 5.5 on the live official sites): 20/20 automatic checks passed; 12 answers judged faithful, 6 partial, 0 unfaithful** (the 2 off-topic questions, which the tutor must refuse, are not judged). The whole run cost about **$0.09**. The judge checks each factual claim of an answer against the cited pages: an omission never lowers the grade, only a claim the pages do not support does, and every "partial" names the claim at fault. Known gaps: the judge still flags a few analogies or illustrative examples as unsupported. The tutor never guesses a page address: it follows the links of the pages it has already read (e.g. the Pro Git table of contents), so no page returned an error in this run.

Full report: **[docs/reliability-report.md](docs/reliability-report.md)** (regenerate it with `npm run eval -- --report`).

## Architecture

```mermaid
flowchart LR
    T["Terminal app<br/>src/index.ts"] --> E
    W["Web app (Next.js)<br/>web/"] --> E
    E["Shared engine<br/>src/engine"] --> TU
    E --> P["Progress<br/>src/progress"]
    TU{"Tutor<br/>LLM_PROVIDER"} -->|mock| TM["Mock tutor<br/>src/tutor/mock.ts"]
    TU -->|claude| C["Claude API<br/>agent loop + read tool"]
    C --> S{"Sources<br/>SOURCE_PROVIDER"}
    TM --> S
    S -->|mock| SM["Sample pages<br/>src/mocks"]
    S -->|real| A["Domain allowlist<br/>src/config/subjects.ts"]
    A --> O["Official sites<br/>git-scm.com, AWS docs…"]
    EV["Eval: npm run eval"] --> E
    EV --> J["Faithfulness judge<br/>src/judge"]
```

Every external dependency (LLM, sources) sits behind one interface with a **mock** and a **real** implementation, picked by an environment variable. The app works end to end in mock mode, and switching to the real thing is a one-line change in `.env`.

## Stack
TypeScript · Node.js 24 (`tsx`) · [Claude API](https://platform.claude.com) (`@anthropic-ai/sdk`, tool use, `claude-haiku-5-5` by default) · Next.js + Tailwind CSS + shadcn/ui (web) · Vercel · GitHub Actions (CI)

## Run locally (mock mode, no API key, under 5 minutes)
Requires [Node.js 24](https://nodejs.org) and Git.

```bash
git clone https://github.com/titou2105/study-buddy.git
cd study-buddy
npm install
npm run setup     # creates .env from .env.example, in mock mode (never overwrites)
npm start         # terminal tutor: type a question, /parcours git, or /quitter
npm run web       # web UI on http://localhost:3000
```

Other commands: `npm run eval` (reliability test set) · `npm run check` (types + lint + tests, also run by CI on every push).

Switch to real mode in `.env`:
- `SOURCE_PROVIDER=real`: read the real official pages (free)
- `LLM_PROVIDER=claude` + `ANTHROPIC_API_KEY`: use Claude in the terminal (pay-as-you-go; the web app needs more settings, see Deployment)

## Deployment
The web app (`web/`) is deployed on Vercel (Hobby, free): every push to `main` redeploys the demo. No environment variable is set there, so it always runs in mock mode.

The real tutor is opt-in on the web (`ONLINE_TUTOR=on`, see `.env.example`). It is capped at 20 questions a day for all visitors, checked on the server before any model call. Past the cap, or if the counter is down, visitors get the demo with a clear notice. The daily count is shared by all server instances through [Upstash Redis](https://upstash.com) (free tier, plain REST calls, no extra dependency). It is not live yet: the database and the environment variables still have to be set on Vercel.

## Roadmap
Fewer broken deep links and a better-calibrated judge · real tutor online with a daily quota · learning paths that adapt when you get an answer wrong · more subjects
