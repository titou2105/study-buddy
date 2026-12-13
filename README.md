# Study Buddy

A terminal AI tutor that answers questions and builds step-by-step learning paths — grounded in **official documentation** only (git-scm.com, AWS docs, …), with sources cited on every answer.

**Live demo:** https://study-buddy-ten-neon.vercel.app (mock mode: sample answers, no API key, free to try)

## Features
- Ask anything about a supported subject (Git, AWS, maths, history): the agent reads the relevant official page, explains it simply and cites the URL.
- `/parcours <subject>`: switch to a guided course of 5 progressive lessons, one at a time, with check questions. In the terminal, progress is saved locally: run `/parcours <subject>` again to resume where you left off, or `/recommencer <subject>` to start over.
- `/progres` (terminal): see all your learning paths at a glance, with the lesson reached, last activity date and a total.
- Domain allowlist: the agent can only read pages from approved official sites (`src/config/subjects.ts`).
- Fully runnable offline in **mock mode**, no API key required.

## Reliability
Every change can be measured with `npm run eval`: 20 reference questions, automatic checks (sources cited, allowlisted and actually read) and a second model that judges whether each answer is faithful to the pages it cites.
`npm run eval -- --report` writes the published report: **[docs/reliability-report.md](docs/reliability-report.md)** (currently a mock run; the real Claude run will replace it).

## Stack
TypeScript · Node.js · Next.js + Tailwind CSS + shadcn/ui (web) · [Claude API](https://platform.claude.com) (`@anthropic-ai/sdk`, tool use)

## Run locally
```bash
npm install
npm run setup     # creates .env from .env.example, in mock mode (never overwrites)
npm start         # terminal tutor
npm run web       # web UI on http://localhost:3000 (Next.js, see web/README.md)
```

Switch to real mode in `.env`:
- `SOURCE_PROVIDER=real`: fetch the real official pages (free)
- `LLM_PROVIDER=claude` + `ANTHROPIC_API_KEY`: use Claude (pay-as-you-go)

## Deployment
The web app (`web/`) is deployed on Vercel (Hobby, free): every push to `main` redeploys the demo. No environment variable is set there, so it always runs in mock mode.

## Roadmap
Real tutor online with a daily quota · learning paths on the web · progress tracking · more subjects
