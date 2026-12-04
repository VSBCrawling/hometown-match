# Hometown Match to-do list

## Next up
- [ ] (Open: pick the next item from Ideas.)

## Ideas and later
- [x] Thank-you emails from organizers to supporting businesses (run supabase/thank_yous.sql).
- [x] Multi-organization accounts: one login runs several organizations, with a switcher on the dashboard (run supabase/multi_org.sql).
- [ ] Text (SMS) alerts for businesses (built, switched off until Brevo SMS sender registration).
- [ ] Supabase Pro plan once real groups use the site (no pausing, daily backups).
- [ ] App Store app (iPhone, and Android later): wrap the site in a native app (e.g. Capacitor) with push notifications for pledges, alerts and volunteer reminders. Needs an Apple Developer account ($99/year), app icons and screenshots, and App Store review.
- [ ] Organization roles: one admin per organization who controls everything (settings, organization page, the team, removing posts, handing over the admin role), with co-chairs as helpers who run fundraisers, pledges, gifts and families but can't change the organization or its team. Today the chair is effectively the admin and co-organizers can do almost everything.
- [ ] Admin powers: post in any organization, and create an organization for someone else and make them its chair.
- [ ] Automate mailed thank-you cards (orders are taken now and fulfilled by hand): send the thank-you mailing list and each personal message to a print-and-mail partner's API (e.g. Lob, PostGrid or Click2Mail; compare current prices), take the organization's payment first with Square (payment link or Checkout API; access token kept in Supabase Vault), priced as partner cost (print and postage) plus a Hometown Match service fee. Also: card design and message editor, proof preview, sales tax, refunds or credits for undeliverable cards, and address checking (CASS/NCOA) through the partner. Groundwork done: required mailing addresses and the mailing list CSV.
- [ ] Paid plans (LATER, once towns are busy, e.g. 10+ active organizations in a town). Keep the core free: posting, pledging, giving and being thanked stay free for everyone.
  - Now: earn from services (mailed thank-you cards) and learn what organizations will pay for.
  - Organizations: optional paid plan (starting guess $10–$20/month or a yearly price) with organization admin and co-chair roles, unlimited co-organizers, custom branding on pages and flyers, reports and exports, and a discount on mailed cards.
  - Businesses: pay for visibility, never to give (starting guess $15–$30/month): featured spot on the home page and Find, logo on every thank-you wall in their town, early alerts for new fundraisers, a yearly "community supporter" badge.
  - Option: a local bank, credit union or business sponsors Hometown Match for a whole town so it stays free there.
  - Before launch: talk to a few organizers and business owners about prices; bill with Square subscriptions; update every "free" mention (home page, thank-you cards page, Terms) and add payment and refund terms.
- [ ] Event photos (ON HOLD, privacy): a gallery after the event. Before building: most photos would show children, so it needs a parent photo-consent step, organizer-only uploads with review before anything is public, no names or tags on kids, location data stripped from photos, an option to keep galleries visible only to the organization's families, and a quick way to take a photo down on request.
- [ ] Have a lawyer review the Privacy Policy and Terms of Use; add the legal operator name and governing state.

## Done
- [x] Branded emails for password reset, sign-up confirmation, email change and sign-in link (supabase/email-templates).
- [x] Search by ZIP code with distance (5, 10, 25 or 50 miles): uses the ZIP on organization pages and company profiles, or the town name.
- [x] Find section: search organizations and businesses by town or name, filter by type (and, for organizers, by what businesses give).
- [x] One-page day-of-event sheet: details, QR code, gifts and sponsors with status and contacts, volunteer jobs with families and phones, thank-you list, checklist and notes.
- [x] Admins add organizers by email (approved automatically when they join), an Admin badge, and collapsible dashboard sections, organizations and page card.
- [x] QR code for every fundraiser, sponsorship and need: scan to open it, download the image, or print a flyer.
- [x] Event templates (bingo, poker night, golf outing, 5K, spaghetti dinner, trivia, basket raffle, pancake breakfast, car wash, chicken BBQ, silent auction, carnival, game day) and copying a past event (Copy button or "Start from" menu).
- [x] Organization landing pages (#org-your-name) with cover photo, logo, about, contact, upcoming and past events, supporters and family sign-up.
- [x] Saved organization sponsorship levels, shown on the organization page and pre-filled when posting season sponsor levels.
- [x] Share buttons for fundraisers and organization pages.
- [x] Fundraisers with wish lists, season sponsor levels, needs, volunteer jobs.
- [x] Roles, organizer approval, co-organizers, family and business invitations.
- [x] Pledges with accept, decline and received; trophies and supporters wall; company profiles.
- [x] Email alerts and invitations from hello@hometownmatch.org; own domain hometownmatch.org.
- [x] Event and organization logos; dashboard grouped by organization.

## Square checkout (LATER)
Pay on the spot for the $19.99 mailing list and $3.50 letters instead of emailed links.
- Square: production access token + webhook signature key (stored as Supabase secrets, never in code).
- Supabase Edge Function `square-checkout`: creates a Square payment link (Checkout API) for a csv_purchases or card_orders row, with the row id as the reference.
- Supabase Edge Function `square-webhook`: verifies Square's signature, and on a completed payment marks the row paid (unlocks the CSV / queues the letters, optionally auto-sends to Lob).
- Site: "Pay now" button opens Square's hosted checkout; returns to the dashboard.
- Before starting, from the owner: a Square Developer account (developer.squareup.com) with an app for the business; its access token and webhook signature key added to Supabase by the owner (not pasted in chat).
- Decide: paid letter orders go to Lob automatically, or wait in Admin for a manual "Send with Lob".

## Advertising one-pager for local clubs (NEXT)
A printable, emailable one-page flyer that sells Hometown Match to local clubs, schools, teams and PTAs (organizers).
- Headline + 3–4 benefits: post a fundraiser from a template in minutes; local businesses get alerts and pledge in one tap; families sign up to volunteer (organizer approves or auto-approve); thank-you letters mailed for you ($3.50) or mailing list ($19.99).
- Show the templates (basket bingo, golf outing, 5K, soccer tournament, spaghetti dinner, …).
- QR code + link to sign up as an organizer; room for the sender's name/contact (like the business flyer at /for-businesses/flyer/?org=).
- Page on the site (e.g. /for-organizers/flyer/) so it prints cleanly and can be emailed as a link or PDF.
