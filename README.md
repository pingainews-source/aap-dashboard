# AAP AI visibility dashboard

A dashboard for an AI-visibility (GEO) programme for AAP ahead of the Punjab 2027 election. It shows how AI platforms (ChatGPT, Gemini, Google AI Overview, Google AI Mode, Claude) answer a benchmark of election questions, and what content was published to improve those answers.

Live site: https://nishantmarx-lab.github.io/hosted-html/aap-dashboard/

## Screens

- **Overview**: average score, targets reached, content published, score by priority and category, biggest movers since 25 Nov.
- **Platforms**: scores per AI platform, compared with the 24 Nov benchmark or the 45- and 90-day targets.
- **Prompt explorer**: every prompt version with its scores, sortable and filterable.
- **Content**: own-site blogs and third-party articles, and their coverage of each question.
- **Negative coverage**: answers that name AAP negatively.

Filters (category, language, priority, type, status, AI platform) and search are shared across screens.

## Data

All figures come from one file, `public/data/snapshot.json`, built from the programme's Google Sheets (scores and content tracker). To refresh the dashboard, replace that file.

## Run locally

```bash
npm install
npm run dev       # development server
npm run build     # production build in dist/
npm run preview   # serve the build
```

Built with React 18, Vite, TypeScript and TanStack Query. The build uses relative paths, so `dist/` can be hosted from any folder, for example GitHub Pages.
