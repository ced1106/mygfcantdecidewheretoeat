# WhereToEat

Social food and restaurant discovery: personalized picks, friends' check-ins, an AI craving bar and a "Decide For Me" tie-breaker.

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · PostgreSQL + Prisma 7 · Auth.js v5 · Claude (Haiku 5.5)

## Setup

```bash
npm install                 # also generates the Prisma client
cp .env.example .env        # then fill in DATABASE_URL and AUTH_SECRET
npm run db:push             # create tables
npm run db:seed             # 25 dishes/restaurants, 4 demo users (password: password123)
npm run dev
```

Optional settings in `.env`, each feature works without them:

| Variable | Turns on |
| --- | --- |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | GitHub / Google sign-in buttons |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Photo uploads in production (dev saves to `public/uploads/`) |
| `ANTHROPIC_API_KEY` | Claude parses cravings (otherwise a built-in keyword parser is used) |

## Scripts

- `npm run dev` / `npm run build` / `npm start`
- `npm test`: unit tests for the recommendation scorer and craving parser
- `npm run lint`
- `npm run db:push`, `npm run db:seed` (the seed wipes all data, including real users)

## Where things live

- `prisma/schema.prisma`, `prisma/seed.ts`: data model and demo data
- `lib/scoring.ts`: pure hybrid scoring (content, social graph, collaborative filtering)
- `lib/recommendations.ts`: loads data and ranks the feed
- `lib/ai.ts`, `lib/craving-parse.ts`: craving → filters (Claude structured output + fallback)
- `lib/auth.ts`: Auth.js config and session helpers
- `app/api/*`: food, interactions, posts, uploads, recommendations, AI parsing
