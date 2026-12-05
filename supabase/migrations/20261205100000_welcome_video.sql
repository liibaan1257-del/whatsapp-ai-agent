-- Welcome video: a video the bot sends automatically the first time a new
-- customer messages the business on WhatsApp. The owner sets a public https
-- link to the video (e.g. a hosted .mp4) and an optional caption; both are sent
-- as a WhatsApp video message before the first AI reply. Owners write these two
-- columns on /dashboard/knowledge; the webhook reads them with the service role.
alter table public.business_knowledge
  add column if not exists welcome_video_url text
    check (welcome_video_url is null or (char_length(welcome_video_url) <= 2048 and welcome_video_url ~ '^https://')),
  add column if not exists welcome_video_caption text
    check (welcome_video_caption is null or char_length(welcome_video_caption) <= 1024);

grant update (welcome_video_url, welcome_video_caption) on public.business_knowledge to authenticated;
