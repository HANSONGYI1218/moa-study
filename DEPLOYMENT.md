# Deployment state

- GitHub private repository: https://github.com/HANSONGYI1218/moa-study
- Vercel Hobby project: https://vercel.com/roses-projects-93b096e7/moa-study
- Assigned production domain: https://moa-study.vercel.app
- Supabase resource: moa-study-db, Free, Seoul (ap-northeast-2)
- Supabase project: ajyqwlwuxsluhegxvkfs
- Vercel integration connected to moa-study (Production and Preview)
- Schema, RLS, private storage bucket, realtime publication applied successfully through Vercel SQL editor
- Supabase Auth Site URL saved as https://moa-study.vercel.app

## Production status

Vercel showed Deployed to Production. The production domain serves the Supabase-connected login screen. An email magic-link request to the account owner returned the successful sent state. Actual mailbox delivery and completing the login are still user verification steps.

After deployment, verify an actual email login, two-member realtime messages, member isolation, and file uploads/downloads. Default Supabase SMTP is for testing with limited recipients/rate limits; configure custom SMTP for other study members before broader use. AI credentials are intentionally unset. External autonomous agents/MCP connections are not included in this initial implementation.

## Verified locally

- Production build and TypeScript passed.
- Job creation and deadline storage, persistence across reload.
- Document v2 creation preserves v1; v1 loads into editor.
- Chat creation and local persistence.
- Desktop and 390px mobile layout visually checked.
- POST /api/agent without configured credentials returns 503 and makes no AI call.

No production multiuser behavior is claimed tested yet.
