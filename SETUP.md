# Sadeq BYD Connect
Private, read-only telemetry for BYD Seal 06 DM-i.
1. Create a separate Supabase project; check plan and cost first.
2. Apply supabase/schema.sql once. Create a confirmed owner user via Authentication > Users. Disable public signup.
3. Set Edge Function secrets BYD_OWNER_ID (the auth user's UUID) and BYD_WEBHOOK_SECRET (random 32+ character value). Never commit either secret or the service role key.
4. Deploy byd-webhook with gateway JWT verification disabled; the handler checks its own Bearer secret.
5. Set URL and sb_publishable_ key in config.js. Enable GitHub Pages from main / root.
6. Configure BYDMate with the function URL and webhook secret; enable GPS only if desired.
7. Verify actual webhook field names, timestamp and units using a real payload. Test unauthorized requests and RLS isolation. Dashboard polls every 5 seconds, history stores one sample per minute, and UI shows last 24 hours. Retention cleanup is not yet configured. Monitor function invocation quotas. No remote vehicle controls.
