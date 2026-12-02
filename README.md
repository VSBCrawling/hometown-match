# Hometown Match

A free web app that connects local charities, schools and teams with local businesses that want to help.

- **Events** with a wish list (gift baskets, food vendors, a venue, sponsors) that businesses pledge against
- **Season sponsorships** with Gold, Silver and Bronze levels, prices, benefits and limited spots
- **Family volunteers**: only families an organiser approves can sign up for volunteer jobs
- **Supporters wall** advertising businesses once the organiser confirms their gift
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
5. **Publish**: make the repository public, then in **Settings › Pages** choose *Deploy from a branch*, branch `main`, folder `/ (root)`. The app appears at `https://vsbcrawling.github.io/hometown-match/`.

## Moderation

- The **Report** button on any post adds a row to the `reports` table (Supabase › Table Editor › reports).
- To remove a post, delete its row in Table Editor › listings. Pledges, confirmations and sign-ups attached to it are removed with it.
- To remove a user, use Authentication › Users. Everything they posted is removed with them.
