# NoteHire

AI interview notes for recruiters. Audio comes in from Zoom, Microsoft Teams, Slack, a browser tab, the mic, or a file. It is transcribed with speaker labels (Deepgram) and summarized (Gemini).

## How audio gets in

| Source | How | Needs |
|---|---|---|
| Meeting tab | Browser captures the tab audio plus your mic | Nothing. Works today in Chrome and Edge |
| Mic / file | Upload or record, any length, via Supabase Storage | Migration + service key |
| Zoom | OAuth. `recording.completed` webhook auto-imports; manual import list too | Zoom app |
| Teams | OAuth (Microsoft Graph). Imports from the user's OneDrive `/Recordings` folder | Entra app |
| Slack | OAuth. Audio/video file dropped in a channel gets a threaded summary. Notes from other sources post to the channel chosen at install | Slack app |

Every source goes through the same pipeline (`src/lib/notes.ts` `runNote`): transcribe, summarize, store, post to Slack.

## Setup

1. `npm install`
2. Run `supabase/migrations/001_accounts_integrations_notes.sql` in the Supabase SQL editor.
3. Supabase > Authentication > URL Configuration: add your site URL and `{APP_URL}/app` as redirect URLs (magic-link sign-in).
4. Copy `.env.example` to `.env.local` and fill it in. The file lists the exact redirect URLs, scopes and webhook URLs for each provider.
5. `npm run dev` (Node 20.9 or newer).

An integration with no credentials shows "Coming soon" in the app and its connect route returns 501. Nothing else breaks.

## Limits worth knowing

- **Teams** recordings live in the meeting organizer's OneDrive, so the import list only shows meetings the user organized. Auto-import for Teams needs Graph change notifications and tenant admin consent. Not built.
- **Zoom** needs a general app with the `recording.completed` event. Publishing it to other accounts needs Zoom Marketplace review. Until then only accounts in your own Zoom org can connect.
- **Slack** distribution to other workspaces needs the app to be public or approved. Your own workspace works immediately.
- Webhook handlers answer immediately and do the work with `after()`. Long recordings need a Vercel plan whose function limit covers the processing time (`maxDuration = 300`).

## Tests

With the dev server running: `node --conditions=react-server --experimental-strip-types scripts/selftest.mts`. It checks token encryption, OAuth state signing, Zoom and Slack signature verification, and that protected routes reject anonymous requests.
