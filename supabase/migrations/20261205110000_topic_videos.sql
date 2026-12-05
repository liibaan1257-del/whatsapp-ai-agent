-- Topic / course videos: a list of {title, url, caption} the bot can send
-- during a conversation. When a customer asks for a topic that matches a
-- video's title, the AI sets that title and the webhook sends the video (as a
-- WhatsApp video message) after its text reply. Owners manage the list on
-- /dashboard/knowledge; the webhook reads it with the service role.
alter table public.business_knowledge
  add column if not exists topic_videos jsonb not null default '[]'::jsonb
    check (jsonb_typeof(topic_videos) = 'array' and jsonb_array_length(topic_videos) <= 50);

grant update (topic_videos) on public.business_knowledge to authenticated;
