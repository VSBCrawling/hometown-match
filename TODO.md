# Hometown Match to-do list

## Monday (Dec 7): get Hometown Match on Google
- [x] robots.txt and sitemap.xml added (Dec 5).
- [x] Google Search Console: add Domain property hometownmatch.org, verify with the DNS TXT record at the registrar, submit `sitemap.xml`, Request indexing for the home page.
- [ ] Links: ask each club to link its Hometown Match page from its website and Facebook; list with the local chamber of commerce and township sites; pitch local news / Patch.
- [ ] Later (after the LLC): Google Business Profile as a service-area business.
- [ ] Bigger project, maybe: separate pages Google can read for each club and fundraiser.

## Around Dec 19: check Google (Search Console)
- [ ] Search Console: Pages (are the new /o/ and /fundraisers/ pages indexed?), Sitemaps (Success?), Performance (what people searched). Check if the logo shows next to hometownmatch.org on Google.
- [ ] Ask each organization to link to its Hometown Match page from its own website and Facebook (best ranking boost).

## Week of Dec 14: weekly database backup (planned)
- [ ] Create a **private** GitHub repo `VSBCrawling/hometown-match-backups` (github.com/new, Private, add a README).
- [ ] Supabase → Connect → **Session pooler** URI (with the database password; reset it under Project Settings → Database if needed) → save in that repo as Actions secret `SUPABASE_DB_URL`.
- [ ] Then Claude adds the weekly backup job (Sunday nights, keeps 12 weeks) and runs the first backup. Images in Storage aren't included yet.

## Around Dec 21: email (spam) follow-up
- [x] DMARC: in Cloudflare DNS change the `_dmarc` TXT to `v=DMARC1; p=quarantine; rua=mailto:rua@dmarc.brevo.com`. Confirmed Dec 12: email is only sent from the site, so it's safe. Then send a test invite to yourself and check the inbox; if anything goes to spam, set it back to `p=none`. Done Dec 12.
- [ ] Optional: re-test at mail-tester.com (was 8.1/10 on Dec 7, after adding the footer and slogan; DKIM, SPF and DMARC all pass).

## Outreach to businesses and organizations (kits DONE Dec 11; next: send)
- [x] Outreach kit (scripts, emails, one-pager, live organizations): https://claude.ai/artifact/2X8NZLnqPjiC4pLGHGtqsf
- [x] Email campaigns (5 emails for organizations, 5 for businesses, replies, strategy): https://claude.ai/artifact/WfFoxMU6L6HhRW62VqS2Hn
- [x] QR cards: `flyers/business-signup-qr` and `flyers/organizer-signup-qr` (PNG for the phone, PDF to print).
- [ ] Fill in the kits' brackets: your name, phone, mailing address, legal sender name; get the Warriors' details (ages, size, this season's needs) and ask each group before naming it.
- [ ] Decide how to send: one at a time from your own mailbox in waves of 10 to 25, not Brevo campaigns. If sending as @hometownmatch.org from another service, add its SPF/DKIM in Cloudflare first (and before the DMARC change).
- [ ] Build a list of about 25 local businesses and a few more organizations, and start wave 1.
- [ ] Hand your wife the business QR card (phone or printed) and the business flyer.
- [ ] Optional: a QR card with her name and number; a Warwick Fire Company page; a lawyer check of the email compliance footer.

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
- [ ] AI event planner (chat): the organizer describes the event in plain words ("bingo night Feb 19, need baskets and 8 volunteers") and Claude drafts the fundraiser (title, details, date, wish list, volunteer jobs, sponsor levels) into the normal Post form to review and edit; nothing posts by itself. Supabase Edge Function + Anthropic API key in Edge Function Secrets (added by you). About $0.10 to $0.25 per conversation on Claude Opus 5.5; daily cap per organizer. About one session to build.
- [ ] Possible paid add-on "Hometown Match Plus" (~$200/year per organization, Square): AI event planner plus other time-savers. Decide later; see notes in chat (Dec 7).
- [x] Organization logo at the top of emails sent "from" a club to businesses (invitations, reminders, thank-yous): small (~80px), alt text = organization name, falls back to the name in bold when there is no logo. About 15 minutes.
- [x] "Add to calendar" for families: a button on each volunteer job they signed up for (and in the reminder emails) that downloads an .ics file with the event, their job, time and place, so it opens in Apple Calendar, Google Calendar or Outlook. Later maybe: a personal calendar feed link that stays up to date.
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

## Legal entity: move Hometown Match out of VSB Entertainment LLC (January 2027)
- [ ] Ask the lawyer/accountant: separate LLC owned by me directly or by VSB Entertainment LLC? Tax treatment? Insurance needed (general liability, cyber/data breach)?
- [ ] Until then: register "Hometown Match" as a fictitious name (DBA) of VSB Entertainment LLC with the PA Department of State.
- [ ] Form **Hometown Match LLC** (PA Certificate of Organization, about $125; annual report each year).
- [ ] Get an EIN (irs.gov, free) and open a separate business bank account.
- [ ] Get insurance: general liability plus cyber/data breach.
- [ ] Switch over to the new LLC:
  - [ ] Square: new business, EIN, bank account (then new production token, Location ID and webhook key in Supabase secrets)
  - [ ] Lob, Brevo, Supabase and GitHub billing
  - [ ] Domain registrant for hometownmatch.org
  - [ ] Operator name in the Terms of Use and Privacy Policy (Claude can update)
- Note: VSB Entertainment is also a business on the platform (sponsor and directory listing), which is one more reason to keep them separate.

## Square checkout (LIVE since 2026-12-04)
- [x] Edge functions `square-checkout` and `square-webhook` deployed; `supabase/square.sql` installed; Pay with Square buttons on the site.
- [x] Sandbox tested end to end; webhook log table `square_webhook_log` shows each notice Square sends.
- [x] Live: production token, Location ID, `SQUARE_ENV=production`, production webhook. $1 live test paid and recorded.
- Later, maybe: paid letter orders go straight to Lob (now they wait for an admin to press Send with Lob).

## Advertising one-pager for local clubs (DONE Dec 4: PDF flyer made; next: send to local clubs)
A printable, emailable one-page flyer that sells Hometown Match to local clubs, schools, teams and PTAs (organizers).
- Headline + 3–4 benefits: post a fundraiser from a template in minutes; local businesses get alerts and pledge in one tap; families sign up to volunteer (organizer approves or auto-approve); thank-you letters mailed for you ($3.50) or mailing list ($19.99).
- Show the templates (basket bingo, golf outing, 5K, soccer tournament, spaghetti dinner, …).
- QR code + link to sign up as an organizer; room for the sender's name/contact (like the business flyer at /for-businesses/flyer/?org=).
- Page on the site (e.g. /for-organizers/flyer/) so it prints cleanly and can be emailed as a link or PDF.
