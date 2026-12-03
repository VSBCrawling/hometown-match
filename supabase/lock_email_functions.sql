-- Hometown Match: only the database itself may send email. Safe to run again.
-- These helpers send email through Brevo. They are called by other database functions (which run as the owner),
-- never by the website directly, so nobody signed in or out should be able to call them through the API.
revoke execute on function public.send_simple_email(text, text, text, text, uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.email_admins(text, text, text) from public, anon, authenticated;
revoke execute on function public.email_pledge_update(uuid, text) from public, anon, authenticated;
