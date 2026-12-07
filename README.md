# Hometown Match

A free web app that connects local charities, schools and teams with local businesses that want to help.

- **Events** with a wish list (gift baskets, food vendors, a venue, sponsors) that businesses pledge against
- **Season sponsorships** with Gold, Silver and Bronze levels, prices, benefits and limited spots
- **Family volunteers**: only families an organizer approves can sign up for volunteer jobs
- **Thank-you wall** advertising businesses once the organizer confirms their gift
- **Needs and offers** for everything else, with suggested matches

Anyone can browse. People sign in with an email and password to post, pledge or volunteer.

## How it is built

| Part | Where it runs |
|---|---|
| The pages (`index.html`, `app.js`) | GitHub Pages |
| Data and sign-in | Supabase (free plan) |

There is no server to run. `config.js` holds the Supabase Project URL and public key; both are meant to be public. What people can read or change is enforced by the database rules in `supabase/schema.sql`.

## Setup

1. **Supabase project**: create a project at supabase.com (free plan, US East).
2. **Database**: in Supabase, open **SQL Editor › New query**, paste all of `supabase/schema.sql`, and click **Run**.
3. **Sign-in settings**: in **Authentication › Sign In / Providers › Email**, keep Email enabled and turn **Confirm email** off. Supabase's built-in email service only sends a few emails an hour, so confirmation emails would fail for most people until you add your own email provider (Authentication › Emails › SMTP Settings).
4. **Connect**: put the Project URL and anon (or publishable) key in `config.js`.
5. **Publish**: make the repository public, then in **Settings › Pages** choose *Deploy from a branch*, branch `main`, folder `/ (root)`. The app appears at `https://hometownmatch.org/`.

## Moderation

- The **Report** button on any post adds a row to the `reports` table (Supabase › Table Editor › reports).
- To remove a post, delete its row in Table Editor › listings. Pledges, confirmations and sign-ups attached to it are removed with it.
- To remove a user, use Authentication › Users. Everything they posted is removed with them.

## Email alerts for businesses

Businesses tap **Get alerts** (About section) to choose their town, the kinds of help they like to give and their usual gift. When an organizer posts a fundraiser, sponsorship or need that matches, the database emails them through [Brevo](https://www.brevo.com) (free: 300 emails a day). The email's **Help with one tap** button opens the pledge already filled in.

Setup:

1. Create a free Brevo account. Under **Senders, Domains & Dedicated IPs › Senders**, add and verify the email address alerts come from. Under **SMTP & API › API Keys**, generate a key.
2. In Supabase **SQL Editor**, run `supabase/alerts.sql`.
3. In a new SQL Editor query, store the settings (type your real key; never commit it):
   ```sql
   select vault.create_secret('YOUR-BREVO-API-KEY', 'brevo_api_key');
   select vault.create_secret('you@example.com', 'alert_sender_email');
   select vault.create_secret('https://hometownmatch.org/', 'site_url');
   ```
4. Check deliveries in **Table Editor › alert_log**. Brevo's reply to each one is in the `net._http_response` table.

Until the Brevo key is stored, posting works normally and no emails are sent.

## Roles

Everyone picks a role when they create an account: **Organizer**, **Business** or **Family / volunteer**. People who signed up before roles existed are asked once, the next time they sign in. The role shows next to their email in the top bar and decides the welcome tip they see.

Setup: run `supabase/roles.sql` in the SQL Editor. To see everyone, run:

```sql
select * from admin.people order by joined desc;
```

The `admin` list is private: it cannot be reached from the app or the public API.

## Text alerts (SMS)

Businesses can add a mobile number and tick **Text me too** under **Get alerts**. Texts go through Brevo, like the emails.

Setup:

1. In Brevo, buy SMS credits and complete US sender registration (toll-free verification). US carriers block business texts from unregistered senders; approval can take days to weeks.
2. In Supabase **SQL Editor**, run `supabase/sms.sql`.
3. Store the sender Brevo approves (for the US, your registered number, digits only):
   ```sql
   select vault.create_secret('15555550123', 'brevo_sms_sender');
   ```

Until the sender is stored, no texts are sent. Each text is about 200 characters (2 SMS segments) because it includes the one-tap link.

## What each role can do

| Role | Sees | Can do |
|---|---|---|
| Organizer | **Your fundraisers** dashboard | Post fundraisers, season sponsorships and other needs; confirm gifts; approve families; invite businesses |
| Business | **Invitations for you**, opportunities, Get alerts | Pledge; choose whether organizers can find and invite them |
| Family / volunteer | **Your volunteering** | Ask to join an organization; sign up for volunteer jobs |

The rules are enforced by the database. Run `supabase/permissions.sql` after `roles.sql` (and again whenever `schema.sql` is re-run). Business offers are retired: nobody can post new ones and old ones are hidden.

## Forgotten passwords

**Forgot password?** on the sign-in box emails a reset link; the link opens the site with a **Choose a new password** box.

For these emails to send reliably, point Supabase at Brevo's mail server (Supabase's built-in email only sends a few per hour):

1. Brevo › **Settings › SMTP & API › SMTP**: note the **Login** and click **Generate a new SMTP key**.
2. Supabase › **Authentication › Emails › SMTP Settings**: turn on custom SMTP and enter host `smtp-relay.brevo.com`, port `587`, the Brevo login as username, the SMTP key as password, your verified sender email, and sender name `Hometown Match`.
3. Supabase › **Authentication › URL Configuration**: Site URL `https://hometownmatch.org/` (and the same under Redirect URLs).

## Company profiles

Businesses tap **Create profile** (top of their page) to add a logo, About us, address, phone, website, hours, Facebook and Instagram. The public page opens at `#biz-<id>` from the thank-you wall, the top-supporters strip, pledge lists and organizers' invite lists, and shows the business's trophy and the causes it has supported.

Setup: run `supabase/business_profile.sql` after `permissions.sql`. It creates the `business_profiles` table and a public `logos` storage bucket (each business can only upload into its own folder).

## Accepting pledges

Each pledge goes **Needs your answer → Accepted → Received** (or **Declined**). Organizers use the buttons under each pledge; the business is emailed at each step. Declined pledges are hidden from the public and don't count toward totals, wish lists or trophies; only received gifts count toward trophies and the thank-you wall.

Setup: run `supabase/decisions.sql` after `business_profile.sql`.

## Changing the sender email address

1. Brevo › **Senders**: add and verify the new address.
2. Supabase › **Authentication › Emails › SMTP Settings**: change **Sender email address**.
3. Supabase › **SQL Editor**:
   ```sql
   select vault.update_secret((select id from vault.secrets where name = 'alert_sender_email'), 'new-address@example.com');
   ```
4. Remove the old sender in Brevo.

Account logins (Brevo, Supabase, GitHub) are changed in each service's own account settings.

## Family requests

Organizers approve or decline families in the **Families** card on their dashboard (and can remove an approved family later). The organizer is emailed when a family asks to join, and the family is emailed when approved or declined.

Setup: run `supabase/families.sql` after `decisions.sql`.

## Inviting businesses that aren't on Hometown Match yet

In **Invite businesses**, organizers can email a business that hasn't joined (name, email, optional note; up to 20 a day, once per address per fundraiser). The email's **Join and help** link opens sign-up with Business selected. When the business signs up with that email, the invitation appears in **Invitations for you**.

Setup: run `supabase/email_invites.sql` after `families.sql`.

## Inviting families

In the **Families** card, organizers can email a family an invitation (up to 30 a day, once per address). The email's **Join and volunteer** link opens sign-up with Family / volunteer selected. When the family signs up or signs in with that email, it is added to the organization already approved.

Setup: run `supabase/family_invites.sql` after `email_invites.sql`.

## Co-organizers

The **chair** (the organizer account that runs the organization) adds co-organizers by email in the **Co-organizers** card. When the person signs up or signs in as an Organizer with that email, they can post and edit the organization's fundraisers, accept pledges, approve families and invite businesses and families. Only the chair can add or remove co-organizers; a co-organizer can leave at any time.

Setup: run `supabase/co_organizers.sql` LAST, and again after re-running any earlier setup file (it updates the ownership rules those files create).

## Organizer approval and admins

New organizers can't post until a site admin approves them. Admins see an **Admin** section with waiting organizers (Approve / Decline / Revoke) and reported posts (Remove post / Dismiss), and are emailed about new organizers and reports. Organizers who existed when this was first set up are approved automatically; co-organizers post under their approved chair.

Setup: run `supabase/organizer_approval.sql` LAST (after `co_organizers.sql`), then make yourself an admin with the email you sign in with:

```sql
insert into site_admins (user_id) select id from auth.users where email = 'you@example.com';
```

## Event and organization logos

Organizers can add a logo or photo when posting or editing. New fundraisers for the same organization reuse its latest logo. The dashboard groups fundraisers by organization.

Setup: run `supabase/event_images.sql` (any time after `schema.sql`).

## Organization pages and sponsorship levels

Organizers create their organization's public page from the dashboard (**Create page**): name, page link (`hometownmatch.org/#org-your-name`), town, about, logo, cover photo, contact and social links, and the organization's standard **sponsorship levels** (name, price, spots, what each level gets). The page lists upcoming and past fundraisers, sponsorship levels, supporters and a "Join as a family" form. Saved levels pre-fill new season sponsor levels. The chair and co-organizers can edit it.

Setup: run `supabase/org_pages.sql` after `organizer_approval.sql`.

## Hometown users (admin page)

Run `supabase/admin_users.sql` after `organizer_org.sql`. The admin page then has a **Hometown users** card listing every account grouped by type (Organizers, Businesses, Families / volunteers, No type chosen yet) with their email, organizations, invite, approval, when they joined and last signed in, and a search box. Use the type menu and **Save** to change an account's type; changing someone to Organizer also approves them and connects any organizer invite for their email.

## Organizers added with an organization name

Run `supabase/organizer_org.sql` after `multi_org.sql` (and again after re-running `admin_invites.sql`). When an admin adds an organizer and fills in the organization, that organization is created for them, with them as chair, as soon as they sign up. Their dashboard opens straight into it. Running the file also fixes organizers who already signed up from such an invite, and makes the sign-up button in every invite email (organizer, co-organizer, business, family) fill in the email and name for the person.

## Admin page

Admins click the dark **Admin** button at the top (on a phone: the menu, then **Admin**) to open hometownmatch.org/#admin. It shows only the admin tools: site totals, organizers to approve, reported posts, pending invitations and the form to add organizers. **Back to the site** returns to the normal page.

## Adding organizers (admins)

In **Admin › Add an organizer**, admins enter a person's name, email, organization and an optional note. The person is emailed an invitation; when they sign up (or sign in) as an **Organizer** with that email they are approved automatically, so admins aren't asked to approve them again. Pending invitations can be cancelled.

**Pending invitations** (Admin) lists everyone invited who hasn't joined yet across all organizations (organizers, co-organizers, businesses, families) and families waiting for an organizer's approval.

Setup: run `supabase/admin_invites.sql` after `org_pages.sql` (and again after re-running `organizer_approval.sql`).

## Running more than one organization

Run `supabase/multi_org.sql` last (and again after re-running any earlier file). An approved organizer can then click **+ New organization** above their dashboard and switch between organizations with the **Organization** menu. Each organization has its own fundraisers, page, families and co-organizers. Co-organizers see the organizations they help with in the same menu. Up to 10 organizations per login.

## Thank-you emails

Run `supabase/thank_yous.sql` after `multi_org.sql`. On the dashboard, **Thank supporters** on a fundraiser opens a note (ready to edit) and a checklist of the businesses that pledged. Businesses whose gift was marked received are checked and haven't been thanked yet. Each business gets the note from the organization's name, with `{business}` replaced by its name and its gift listed underneath. Replies go to the organization page's contact email (or the chair's email). Thanked pledges show "Thanked ✓".

## Removing pending invitations

Run `supabase/pending_cleanup.sql` (after `multi_org.sql`). Every row in the admin **Pending invitations** card then has a **Remove** button. Removing an organizer invitation means that person is no longer approved automatically if they sign up later.

## Weekly summary email

Run `supabase/weekly_summary.sql` after `thank_yous.sql`. If it says it couldn't schedule, turn on **pg_cron** under Database > Extensions in Supabase and run it again. Every Monday at 13:13 UTC (8:13 am Eastern in winter, 9:13 am in summer) each organizer gets **one** email covering every organization they chair or help run: new pledges, pledges waiting for an answer, gifts to collect, businesses not thanked yet, families asking to join, and events in the next 30 days with open volunteer spots. Nothing is sent when there's no news. Organizers can turn it off with the **Weekly summary email** switch on their dashboard. To send a test to just one person, run `select public.send_weekly_summaries('their@email.com');` (with no email it sends to every organizer).

## Flyers and documents

Run `supabase/event_docs.sql`. When posting or editing a fundraiser, organizers can add up to 5 PDFs or images (10 MB each), such as a flyer or a sponsor form. They appear on the post as links anyone can open and share.

## Day-of-event sheet

On the dashboard, **Day-of sheet** opens a one-page printout for the event: details and a QR code, every gift and sponsor with what they're giving, contact and status (with a "Here" checkbox), volunteer jobs with the families signed up and their phone numbers, a thank-you list to read aloud, a checklist and space for notes.

## Find

The **Find** section lets anyone search organizations and businesses by town or name. Organizations come from organization pages and posted fundraisers; businesses from company profiles and the thank-you wall. Organizers also see businesses that allow organizers to find them, and can filter by what they like to give.

### Search by ZIP code

Typing a 5-digit ZIP in **Find** shows organizations and businesses within 5, 10, 25 or 50 miles, nearest first. Each one is placed by the ZIP on its organization page or company profile, or else by its town name. ZIP locations come from `zips.txt` (built from the `zipcodes` npm package, BSD license; data from federalgovernmentzipcodes.us), loaded only when someone searches by ZIP.

Setup: run `supabase/zip_codes.sql` (any time after `org_pages.sql`) to add the ZIP field.

## Branded sign-in emails

`supabase/email-templates/` holds Hometown Match versions of the emails Supabase sends. In Supabase › **Authentication › Emails › Templates**, open each one, set the subject, paste the file's contents into the message body, and save:

| Template | Subject | File |
|---|---|---|
| Reset password | Reset your Hometown Match password | `reset-password.html` |
| Confirm signup | Confirm your Hometown Match email | `confirm-signup.html` |
| Change email address | Confirm your new email for Hometown Match | `change-email.html` |
| Magic link | Your Hometown Match sign-in link | `magic-link.html` |

## Gifts given offline

Run `supabase/manual_gifts.sql` after `thank_yous.sql` and `organizer_org.sql`. Each fundraiser on the organizer dashboard then has an **Add a gift given offline** button for sponsors who gave in person, by check or cash, or dropped something off. The organizer picks what they gave from the same choices as the pledge form (a wish-list item such as gift baskets with how many, a category, a sponsor level, or Other), adds the value, and can tick **Already received** so the business shows on the thank-you wall right away.

Add the business's email to send them an invitation to join. When they sign up (or sign in) as a business with that email, the gift moves into their account and counts toward their trophy. On the fundraiser's page these gifts are marked "Added by organizer" with **Email invite to join**, **Add email and invite** and **Remove** buttons. Thank-you emails for them go to the email the organizer entered.

The form starts with **Pick a business already on Hometown Match**, a list of every business on the site: choose one and the gift goes straight into their account (no invite needed). If you type a name instead and the business is already on Hometown Match, the form also spots it as you type the name or email ("Already on Hometown Match?") and adds the gift straight to their account, so the business doesn't appear twice. A gift whose email matches a business account goes to that account automatically. For gifts entered before this, use **Link to a business on the site** on the fundraiser's page to move the gift into the right account.

## Gifts, not dollars

Fundraisers here collect items (gift baskets, gift cards, food, a venue, cash gifts); the money is raised at the event. So the site doesn't show dollar totals publicly:

- Fundraiser cards show progress by wish-list items ("14 of 20 wish-list items pledged") instead of a dollar goal, and the post form no longer asks for a goal.
- The home page shows **Gifts pledged so far** (a count).
- Trophies are earned by the number of confirmed gifts: Helping Hand (1), Good Neighbor (3+), Champion (6+), Hometown Hero (10+).
- A gift's value is optional. Only the fundraiser's organizers (and the business itself) see it. Sponsorship package prices still show, since that's what a business is choosing.

## Organizer dashboard page

Organizers have their own dashboard page at `#dash`, opened from **Dashboard** in the menu, by tapping their name at the top, or with **Open your dashboard** on the home page. Signing in as an organizer lands there. It shows only the organizer's tools: the organization picker at the top (it stays pinned while scrolling on a computer), the organization page card, each fundraiser with all its actions (pledges to accept or decline, invite businesses, add a gift given offline, edit, copy, QR code, print day-of sheet, send thank-yous), families and the organizing team. **← Back to the site** returns to the public page.

## Mailing addresses and thank-you cards

Groundwork for mailed thank-you cards (run `supabase/mailing.sql` after `manual_gifts.sql`).

- Every organization must add a mailing address (on the dashboard) before posting. It is the return address on thank-you cards.
- A business is asked for its mailing address once, the first time it offers a gift.
- Offline gifts can carry a mailing address for businesses that aren't on the site yet.
- Addresses are private: an organization's is seen by its organizers; a business's by the business, the organizers of fundraisers it gave to (through the mailing list) and site admins.
- On a fundraiser's thank-you panel, organizers can **Download mailing list (CSV)**: every business that gave (not declined), its address, the gift, and the organization's return address. Ready for a mail merge now, and for a print-and-mail partner later (see TODO).
- The public page **/thank-you-cards/** explains the feature to organizers (linked from "how it works", About and the footer). Links to `/#join` and `/#signin` open sign-up and sign-in on the home page.

## Email functions are locked

`supabase/lock_email_functions.sql` stops anyone calling the email helpers (`send_simple_email`, `email_admins`, `email_pledge_update`) through the API. Only other database functions can send email. Run it again after re-running any older SQL file that recreates those functions.

## Mailed thank-you cards (paid service)

Run `supabase/card_orders.sql` after `mailing.sql`.

- On a fundraiser's thank-you panel, organizers click **Have Hometown Match mail our cards**, choose folded cards ($3.50) or postcards ($2.50), write the message and send the order. Minimum order $25. Prices are in `card_prices()` (SQL) and `CARD_PRICE` (app.js); change both together.
- The order is saved in `card_orders` and emailed to site admins; the organizer gets a confirmation email.
- Fulfilment is by hand for now: send a Square payment link, download the mailing list (CSV), send it to the print-and-mail company, then set the order's `status` to `invoiced`, `paid` and `mailed` (the organizer sees it on the panel).
- One open order per fundraiser.

## Welcome emails

`supabase/welcome.sql` (run after `organizer_approval.sql` and `lock_email_functions.sql`) sends each person a "getting started" email for their role, once:

- Businesses and families: when their email is confirmed and they have a role.
- Organizers: when they're approved (replaces the old "You're approved" email). Invited organizers are approved automatically.
- Accounts that existed when it was installed are marked as already welcomed.
- The wording is in `welcome_html()`. To check changes, run `select public.preview_welcome_emails();` to email the site admins a preview of all three.

## For businesses page and flyer

- `/for-businesses/` explains why businesses join (free ads, alerts, trophies, thank-you cards). Linked from the home page footer, the business alerts box and the invite panel.
- `/for-businesses/flyer/` is a printable one-page Letter flyer with a QR code to `/for-businesses/`. Add `?org=Name` (or type a name on the page) to print "Name invites you to join us on Hometown Match". The invite panel links to it with the organization's name filled in. The QR code is built into the page, so it prints without loading anything else.

## Declining invitations

`supabase/invitation_decline.sql` adds `invitations.declined_at` and `decline_invitation(id, decline)`. A business taps **Not this time** on an invitation; it moves to **Declined** at the bottom of its invitations, where **Bring back** restores it. Declined invitations don't count toward the badge. The organizer's invite list shows the business as "Declined".

## Admin: hide or remove accounts and organizations

Run `supabase/admin_moderation.sql` (installed). On the Admin page, every account in **Hometown users** and every organization in **Organizations** has:
- **Hide**: takes it off the site (profile, fundraisers, offers, pledges) and blocks posting, pledging and signing up. Nothing is deleted; **Restore** brings it back.
- **Remove**: permanent. You type the name to confirm. An account takes everything it owns with it; an organization removes its page, fundraisers, team and families but keeps the chair's account. Admins get an email record.

## Businesses: how far they'll give

Run `supabase/radius.sql`, then `supabase/zip_codes_data.sql` (every US ZIP; installed). In **Get alerts**, a business adds its ZIP and picks *Just my town* or *Within 10–100 miles*. Alerts then go out for fundraisers inside that distance (a fundraiser in the business's own town always counts), and businesses get a **distance filter** next to the search box. A fundraiser is placed by its organization's ZIP (organization page, else mailing address), else by its town name.

## Volunteer sign-ups need an organizer's OK

Run `supabase/volunteer_approval.sql` (installed). A family's sign-up starts as **Waiting**; the organizer and co-organizers get an email and see "N volunteers to approve" on the dashboard. On the fundraiser's volunteer jobs they tap **Approve** or **Decline** (and can change their mind). The family is emailed either way and sees the status on Your volunteering. Waiting and approved sign-ups hold a spot; declined ones free it. Organizers who sign themselves up are approved automatically.

## Mailing list: $19.99 per fundraiser

Run `supabase/mailing_list_purchase.sql` (installed). Organizers see **Mailing list (CSV) · $19.99** under Send thank-yous. Tapping **Buy** emails the admins; send a Square link, then on Admin → **Thank-you card orders** tap **Mark paid** (or **Give free**). The organizer is emailed and the download unlocks. It's free with a paid mailed-card order. The database hides street addresses until it's unlocked, so it can't be bypassed from the browser.
Optional: save a fixed Square payment link so organizers can pay right away: `select vault.create_secret('https://square.link/u/XXXX', 'csv_payment_link');`

## Letters through Lob

Run `supabase/lob.sql` (installed). The Lob key is in Vault as `lob_api_key` (test key now). On Admin → **Thank-you card orders**, set an order to **Paid**, then tap **Send with Lob**. Each business gets a one-page black-and-white letter, USPS Standard mail, in Lob's window envelope. The letter has the organization's logo and name, the organizer's message with `{business}`/`{gift}` filled in, and a "Your gift: …" box. **Lob results** shows accepted (with expected delivery) or failed (with Lob's reason). Pressing Send again skips letters already sent. With a live key the order is marked Mailed. **Letters CSV** is still there for uploading by hand.
Go live: `select vault.update_secret((select id from vault.secrets where name='lob_api_key'), 'live_...');`
Optional: `select vault.create_secret('usps_first_class', 'lob_mail_type');` for faster First Class postage.

## Pricing: letters $3.50, mailing list $19.99

Run `supabase/card_letters.sql` (installed). Organizers order **thank-you letters at $3.50 each** (printing, envelope and postage; $25 minimum), or buy the **mailing list for $19.99** to mail their own. Older postcard/folded orders keep their price.

## Auto-approve volunteers

Run `supabase/volunteer_auto.sql` (installed). In the dashboard's **Families** section, organizers can turn on **Automatically approve volunteers**. Turning it on also approves everyone currently waiting. Off (the default) means each sign-up waits for an organizer or co-organizer.

## Paying with Square
Organizers pay on the site for the mailing list ($19.99) and for mailed letters. Files: `supabase/square.sql`, `supabase/functions/square-checkout`, `supabase/functions/square-webhook`.
- **Pay with Square** calls `square-checkout`, which makes a Square payment link (Checkout API) for exactly what's owed and sends the organizer to Square's checkout page. Afterward they come back to the dashboard.
- Square calls `square-webhook` (event `payment.updated`). It checks Square's signature, then `square_mark_paid()` unlocks the mailing list (and emails the organizer) or marks the letter order Paid and emails the admins. Letters still wait for an admin to press **Send with Lob**.
- Edge Function secrets: `SQUARE_ACCESS_TOKEN`, `SQUARE_ENV` (`sandbox` or `production`), `SQUARE_LOCATION_ID`, `SQUARE_WEBHOOK_SIGNATURE_KEY`. Deploy `square-webhook` with JWT verification off.
- Webhook URL: `https://lrnxhfgtumqhgzgjpagw.supabase.co/functions/v1/square-webhook`. Payments are logged in the `square_payments` table. Admins can still mark things paid by hand.

## Admin: add people to an organization
Admin > Hometown users > **Organizations** on any account shows what they belong to, lets you add them to any organization as a **co-organizer** (their account becomes an approved Organizer) or a **volunteer family** (approved right away), and remove them. They get an email. File: `supabase/admin_org_members.sql`.
The Admin page also has **Square checkout test** ($1) to check Square end to end.

## Invite reminders
Invitations nobody has answered (organizers, co-organizers, businesses, families) get a reminder email after 48 hours, then every 48 hours, at most 3 (`supabase/invite_reminders.sql`, checked hourly by pg_cron). Admins can also press **Remind** on any pending invite; the list shows how many reminders each has had.

## Event reminders
Every morning at 7:07 am Eastern (`supabase/event_reminders.sql`, pg_cron):
- **Families** with approved sign-ups get an email 7 days before and the morning of the event: date, time, place and each job they signed up for.
- **Organizers** (chair and co-organizers) get an email 7 days before: items still to pick up from businesses (pledged, not yet marked received) with each business's contact and address, and the volunteer roster with open spots and sign-ups waiting for approval.
Each email goes once per person per event (`event_reminders` table).
