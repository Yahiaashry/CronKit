# CronKit API

Cron Expression Parser & Builder API — turn plain English into cron, cron into
plain English, calculate next run times, validate expressions, and list timezones.

## Stack

- Next.js (App Router) + TypeScript, deployed on Vercel
- Supabase: API keys + usage tracking
- `cron-parser` for schedule math, `Intl` for timezone offsets
- Deterministic rule-based natural-language parser (no LLM calls)

## Endpoints

| Method | Endpoint            | What it does                        |
| ------ | ------------------- | ----------------------------------- |
| POST   | `/api/v1/parse`     | Plain language → cron               |
| POST   | `/api/v1/describe`  | Cron → plain language               |
| POST   | `/api/v1/next`      | Cron → next N run times             |
| POST   | `/api/v1/validate`  | Check if a cron expression is valid |
| GET    | `/api/v1/timezones` | List supported IANA timezones       |

## Auth

Every request needs a key (either header works):

```
Authorization: Bearer cron_live_xxxxxxxxxxxxxxxx
x-api-key: cron_live_xxxxxxxxxxxxxxxx
```

Keys are stored **hashed** (SHA-256) in Supabase; the raw key is shown once at creation.

## Local setup

```bash
npm install
cp .env.example .env.local   # fill in SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
```

1. Create the tables: run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL editor.
2. Create an API key:

   ```bash
   # generate the raw key
   node -e "console.log('cron_live_' + require('crypto').randomBytes(16).toString('hex'))"
   # hash it
   node -e "console.log(require('crypto').createHash('sha256').update('PASTE_RAW_KEY').digest('hex'))"
   ```

   Then insert a row using the template at the bottom of `supabase/schema.sql`.

3. Run:

   ```bash
   npm run dev      # http://localhost:3000
   npm test         # 36 unit tests (parser, describer, next-runs, timezones)
   npm run build    # production build
   ```

## Example

```bash
curl -X POST http://localhost:3000/api/v1/parse \
  -H "Authorization: Bearer cron_live_xxxxxxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{"text": "Every weekday at 9am", "timezone": "Africa/Cairo"}'
```

```json
{
  "cron": "0 9 * * 1-5",
  "timezone": "Africa/Cairo",
  "explanation": "At 09:00, Monday through Friday",
  "next_runs": ["2026-09-30T09:00:00+03:00", "..."],
  "warnings": [],
  "meta": { "request_id": "req_...", "version": "1.0" }
}
```

## Error codes

| HTTP | Error              | Meaning                       |
| ---- | ------------------ | ----------------------------- |
| 400  | MALFORMED_REQUEST  | Body is not valid JSON        |
| 401  | UNAUTHORIZED       | Missing or invalid API key    |
| 403  | INSUFFICIENT_SCOPE | Key revoked                   |
| 422  | UNPARSEABLE_TEXT   | Could not understand the text |
| 422  | INVALID_CRON       | Cron expression is invalid    |
| 422  | INVALID_TIMEZONE   | Unknown IANA timezone         |
| 429  | RATE_LIMITED       | Monthly quota exceeded        |
| 500  | INTERNAL_ERROR     | Server error                  |

Every response includes `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and
`X-RateLimit-Reset` headers.

## Project layout

```
src/
├── app/api/v1/{parse,describe,next,validate,timezones}/route.ts   # endpoints
├── app/page.tsx                                                    # landing page
├── proxy.ts                 # request-id echo for /api/*
├── lib/                     # auth, usage logging, errors, request wrapper
├── core/
│   ├── cron/                # fields, parse, describe, nextRuns, timezones
│   └── nl/                  # rule-based text → cron parser
├── schemas/                 # Zod request schemas
└── types/                   # shared API types
```

## Deploying to Vercel

1. Push to a Git repo and import it in Vercel.
2. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as environment variables.
3. Deploy — API routes run on the Node runtime automatically.

## Publishing on RapidAPI

RapidAPI acts as the gateway and forwards requests to the deployed Vercel URL.
Use the Vercel deployment URL as the API base URL, for example:

```
https://your-project.vercel.app/api/v1
```

Configure these five POST/GET resources in the RapidAPI provider dashboard:

| Method | Resource     | Request body or parameters                                                                       |
| ------ | ------------ | ------------------------------------------------------------------------------------------------ |
| POST   | `/parse`     | `{ "text": "Every weekday at 9am", "timezone": "UTC", "locale": "en" }`                          |
| POST   | `/describe`  | `{ "cron": "0 9 * * 1-5", "timezone": "UTC" }`                                                   |
| POST   | `/next`      | `{ "cron": "0 9 * * 1-5", "timezone": "UTC", "count": 5, "start_from": "2026-10-01T00:00:00Z" }` |
| POST   | `/validate`  | `{ "cron": "0 9 * * 1-5" }`                                                                      |
| GET    | `/timezones` | no body                                                                                          |

RapidAPI authenticates subscribers with its own `X-RapidAPI-Key`, but this
application does not read that header. Configure the RapidAPI provider to add
a server-side `x-api-key` header containing a CronKit key created in Supabase
(or configure the equivalent `Authorization: Bearer ...` header). Do not ask
customers to provide the CronKit key. Set `Content-Type: application/json` on
POST requests.

Example RapidAPI client request:

```bash
curl --request POST \
  --url https://your-project.vercel.app/api/v1/parse \
  --header 'Content-Type: application/json' \
  --header 'x-api-key: cron_live_xxxxxxxxxxxxxxxx' \
  --data '{"text":"Every weekday at 9am","timezone":"Africa/Cairo"}'
```

Successful responses contain the normalized result plus `meta.request_id` and
`meta.version`. Responses also include `X-Request-Id` and the three
`X-RateLimit-*` headers. Error responses use the documented `error`, `message`,
and `meta.request_id` fields.

Before going live, schedule the monthly `requests_used` reset in Supabase (the
SQL file includes the reset statement), and verify that the production
deployment can reach Supabase using the service-role environment variables.
