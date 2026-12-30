# Gymkellu

A private workout planner and tracker for a group of three. It runs in the browser, installs on iPhone and Android like a normal app, and uses free plans only.

**What it does**

- A dashboard with today's workout, this week's progress and your streak.
- A Monday to Sunday planner, with shared plans for everyone and personal plans for one person.
- 84 exercises with pictures. Press play on an exercise to see its movement. The admin can add, replace and delete pictures.
- A workout mode with sets, weights, reps, notes, skipping and a rest timer.
- History, statistics, a group page and a friendly weekly leaderboard.

**Built with** Next.js, TypeScript, Tailwind CSS and Supabase (database, login and picture storage). It is made to be hosted on Vercel.

---

## Setup guide

Follow the steps in order. Plan about an hour the first time. You need a computer for this part, not a phone.

| Part | Steps |
| --- | --- |
| Get the code on your computer | 1, 2 |
| Create the database | 3 to 8 |
| Put it online | 9, 10 |
| Bring in your friends and phones | 11 to 13 |

### 1. Install Node.js

Node.js runs the app on your computer.

1. Open [nodejs.org](https://nodejs.org) and download the version marked **LTS**.
2. Open the downloaded file and accept the defaults.
3. Open a terminal. On a Mac it's the **Terminal** app. On Windows it's **PowerShell**.
4. Type `node -v` and press Enter. You should see version 22 or higher.

### 2. Download the code and install its packages

1. On the GitHub page of this repository, click the green **Code** button, then **Download ZIP**, and unzip it. If you use Git, `git clone` works too.
2. In the terminal, go into the folder. Type `cd ` with a space after it, drag the folder onto the terminal window, and press Enter.
3. Run:

   ```bash
   npm install
   ```

### 3. Create a Supabase project

Supabase holds your accounts, workouts and pictures.

1. Sign up at [supabase.com](https://supabase.com). The Free plan is enough.
2. Click **New project**.
3. Enter the name `gymkellu`, generate a database password and save it in your password manager, and pick the region closest to you.
4. Create the project and wait until it's ready, usually a minute or two.

### 4. Create the database tables

1. In your Supabase project, open **SQL Editor** in the left menu and start a new query.
2. Open the file `supabase/setup.sql` from the code folder in any text editor. Select everything and copy it.
3. Paste it into the SQL Editor and click **Run**. Supabase may warn that the query changes or removes things. That is expected on a new, empty project, so confirm.
4. You should see a success message. Run this file **once**, on a new project only.

This one file creates the tables, the security rules, the picture storage and the exercise texts. It is the same as running all files in `supabase/migrations/` in order.

<details>
<summary>Prefer the command line?</summary>

```bash
npx supabase login
npx supabase init
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

Use either this or the SQL Editor, not both.

</details>

### 5. Set up login

**Close public registration.** Only people the admin invites should have an account.

1. In Supabase, open **Authentication**, then the page for sign in and providers ([direct link](https://supabase.com/dashboard/project/_/auth/providers)).
2. Turn **off** "Allow new users to sign up" and save.
3. Leave the **Email** provider turned on.

The app stays private even if you forget this, because an account outside the group can't read anything. Turning it off is still the right setting.

You set the web address for password reset emails in step 10, once you know it.

### 6. Picture storage

There is nothing to do here. Step 4 already created two storage folders, which Supabase calls buckets:

| Bucket | Who can see it | Who can change it |
| --- | --- | --- |
| `exercise-images` | Anyone with the link, as they are only exercise drawings | Admins |
| `avatars` (profile photos) | Your group | Each person, their own photo |

Both accept only JPEG files. You can check them under **Storage** in Supabase.

### 7. Add your keys

The keys tell the app which Supabase project to use.

1. In the code folder, make a copy of `.env.example` and name the copy `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

2. In Supabase, open **Settings**, then **API Keys** ([direct link](https://supabase.com/dashboard/project/_/settings/api-keys)). If there are no publishable and secret keys yet, create them there.
3. Open `.env.local` in a text editor and fill in:

| Name | What to paste |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | The project URL, like `https://abcdefgh.supabase.co`. The **Connect** button at the top of Supabase shows it. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The key that starts with `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | The key that starts with `sb_secret_` |
| `NEXT_PUBLIC_SITE_URL` | Leave empty for now |

> **Keep the secret key secret.** It skips every security rule. Never put it in a chat, a screenshot or GitHub. Git ignores `.env.local`, so it won't be uploaded. If the key ever leaks, delete it in Supabase and create a new one.

### 8. Create your admin account and add the pictures

Run:

```bash
npm run setup
```

It asks for your name, email and a password, makes you the admin, and uploads the exercise pictures. You can run it again safely if it stops halfway.

Now try the app on your computer:

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000) and log in. Press `Ctrl` and `C` in the terminal to stop it.

### 9. Connect GitHub and deploy to Vercel

Vercel puts the app online and updates it whenever the code on GitHub changes.

1. Sign up at [vercel.com](https://vercel.com) with **Continue with GitHub** and choose the **Hobby** plan. Use the GitHub account that owns this repository. If someone else owns it, fork the repository to your own account first.
2. Click **Add New**, then **Project**.
3. Find the repository and click **Import**. If it isn't listed, use the link there to adjust the GitHub permissions and allow this repository.
4. Leave the build settings as they are.
5. Open **Environment Variables** and add the same three values as in `.env.local`. If Vercel asks for a type:

   | Name | Type |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Config |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Config |
   | `SUPABASE_SECRET_KEY` | **Secret** |

6. Click **Deploy** and wait a few minutes. Vercel then shows your address, for example `https://gymkellu.vercel.app`.

If you change a value later, open **Deployments** and redeploy. Changes only count from the next deployment.

### 10. Tell Supabase the address

Without this, password reset emails point to the wrong place.

1. In Supabase, open **Authentication**, then **URL Configuration**.
2. Set **Site URL** to your Vercel address, for example `https://gymkellu.vercel.app`.
3. Under **Redirect URLs**, add the same address with `/auth/callback` at the end, for example `https://gymkellu.vercel.app/auth/callback`.
4. Save.

### 11. Invite your two friends

Do this on the **online** app, not on localhost, because the link contains the address you're using.

1. Log in and open **Group**, then **Members**.
2. Enter your friend's name and email and create the invite.
3. Send the link only to that friend, for example on WhatsApp. No email is sent, so this doesn't depend on any mail service.
4. Your friend opens it, presses **Continue** and picks a password.

The link works once, for about an hour. If it expires, click **New sign-in link** next to their name. The group is limited to three people, and the database enforces that.

### 12. Install on an iPhone or iPad

1. Open your address in **Safari**.
2. Tap the **Share** button.
3. Tap **Add to Home Screen**, then **Add**.

### 13. Install on Android

1. Open your address in **Chrome**.
2. Open the menu with the three dots.
3. Tap **Install app** or **Add to Home screen**.

---

## Using the app

- **Make a plan:** Schedule, then **New plan**. Pick everyone or one person, start from a template or from scratch, and choose how many weeks to add. The push, pull, legs template ends each training day with 20 minutes of cardio, and everyone picks the kind they did during the workout. Cardio exercises you add to the library show up in that list too.
- **Change a day:** open a planned day, or look at today's card on the home page, and press **Change this day**. Pick what the day should be, for example Push. The days after it follow in the plan's order, up to the end of the plan. Members change their own schedule only. The admin can do it for everyone or for one person. Someone who changed their own days has a personal plan from then on, and the admin can delete it under **Plans** to put them back on the shared one. Past days and workouts someone has started stay as they are.
  If you set up the database before this button existed, run `supabase/migrations/20261230000600_members_plan_own_days.sql` once in Supabase's SQL Editor. Without it, only the admin can use the button.
- **Personal and shared on the same day:** the personal workout replaces the shared one for that person.
- **Streak:** the number of planned workouts you finished in a row. Rest days don't break it.
- **Privacy:** friends see which workouts you finished and their totals, such as time and number of sets. The weight and reps of each set and your notes are visible only to you.
- **Bad signal at the gym:** sets you tick off are kept on your phone and sent when you're back online. Keep the workout open until it shows "Saved". You need a connection to start or finish a workout.
- **See the movement:** tap the play button on an exercise's picture, in the library or during a workout. It loops through the start, movement and finish pictures until you tap again. Exercises with one picture, such as planks and most cardio, have no play button.
- **Pictures:** open an exercise as the admin and press **Edit**. Photos are cropped and compressed to JPEG before upload.

### Forgotten passwords

**The easy way:** the admin opens Members, clicks **New sign-in link** and sends it. This always works.

**By email:** the "Forgot your password?" link uses Supabase's built-in mail service. That service only delivers to people in your Supabase organization and allows about 2 emails an hour, so in practice it works for the owner and not for friends. To send to everyone, connect your own mail account under custom SMTP in Supabase ([guide](https://supabase.com/docs/guides/auth/auth-smtp)). It is optional.

---

## What "free" means here

All services below have a free plan. These were the limits in December 2026. Providers can change them, so nobody can promise the app stays free forever or whatever you use.

**[Supabase Free](https://supabase.com/pricing)**

| Limit | Amount | What to expect with three people |
| --- | --- | --- |
| Database | 500 MB | Years of workouts |
| File storage | 1 GB | The starter pictures take about 3 MB |
| Data transfer | 5 GB, plus 5 GB cached, a month | Far more than needed |
| Active users | 50,000 a month | You have 3 |
| Projects | 2 active | You need 1 |
| **Inactivity** | **Paused after about 1 week without use** | See below |
| **Backups** | **None on the Free plan** | See below |

**[Vercel Hobby](https://vercel.com/docs/plans/hobby)**

| Limit | Amount |
| --- | --- |
| Data transfer | 100 GB a month |
| Function calls | 1 million a month |
| Active CPU time | 4 hours a month |
| Deployments | 100 a day |
| Allowed use | Personal and non-commercial only |

**When the app could stop working**

- **Nobody uses it for a week.** Supabase pauses the project and the app shows an error. Open the Supabase dashboard and click to restore it. Your data is kept, but don't leave it paused for months.
- **You go over a limit.** Supabase may restrict the project. Vercel may pause the app until the limit resets, which can take up to 30 days. If you haven't added a payment method, you aren't billed.
- **Something is deleted by accident.** There is no automatic backup. Now and then, open **Table Editor** in Supabase and export `workout_sessions`, `session_exercises` and `completed_sets` as CSV.

Next.js, the other packages and the GitHub repository cost nothing.

---

## If something goes wrong

| What you see | What to do |
| --- | --- |
| "Connect Supabase" page | A key is missing. Check `.env.local` on your computer, or Environment Variables on Vercel, then restart or redeploy. |
| `npm run setup` says there is no group yet | Step 4 didn't finish. Run `supabase/setup.sql` again on a new project. |
| "already exists" in the SQL Editor | The file was already run. Continue with step 5. |
| Login works on your computer but not online | Compare the three values on Vercel with `.env.local`, then redeploy. |
| Everything fails after a quiet week | The Supabase project is paused. Restore it in the dashboard. |
| An invite link starts with `localhost` | You made it on your computer. Create a new sign-in link in the online app. |
| Exercises have no pictures | Run `npm run images`. |

---

## For developers

```
app/                  pages (App Router)
components/           interface, with basic parts in components/ui
hooks/                timer, saving sets, keeping the screen on
lib/actions/          everything that changes data (server actions)
lib/data/             everything that reads data
lib/supabase/         database connections: browser, server, admin
lib/                  business rules, dates, units
types/                shared types
public/               icons, splash screens, service worker
scripts/              setup, picture upload, SQL and icon generation
supabase/migrations/  database structure, security rules, exercises
tests/                unit, security and browser tests
```

**Security in short**

- Row Level Security is on for every table. The rules live in `supabase/migrations/20261230000200_security.sql`, not only in the interface.
- The secret key is read in one server-only file, `lib/supabase/admin.ts`, and used for invites and account management after checking that the person is an admin.
- The service worker stores app files and exercise pictures. It never stores pages or personal data.

**Commands**

| Command | What it does |
| --- | --- |
| `npm run dev` | Start for development |
| `npm run build` | Production build |
| `npm run lint`, `npm run typecheck`, `npm test` | Checks and unit tests |
| `npm run test:e2e` | Security and browser tests |
| `npm run db:bundle` | Rebuild `supabase/setup.sql` after changing a migration or `scripts/data/exercises.mjs` |

The browser tests **delete all accounts and workouts** in the database they use, so they refuse to run on anything but a local Supabase. To run them, install Docker, run `npx supabase init` and `npx supabase start`, run the SQL file there, point `.env.local` to it, then run `npm run images` and `npx playwright install chromium`.

## Credits

Starter exercise pictures: [Exercise data by RepDB (repdb.co)](https://repdb.co), used under its free licence. The licence requires the visible credit on the Profile page, so keep it while you use these pictures. It doesn't allow sharing the pictures as a separate collection, which is why they aren't in this repository. `npm run setup` copies them straight into your own storage.

Gymkellu gives general information, not medical advice.
