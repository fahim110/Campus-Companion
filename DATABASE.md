# Campus Companion: Central Database

Group 08, CSE471 Section 04, Fall 2026. Stack: MariaDB + Prisma 6 (pin `prisma` and `@prisma/client` to **6.19.3**).

## What goes on GitHub (and what does not)
The database itself (the data) is never uploaded. What the whole group shares through GitHub is the **definition** of the database, so everyone can build an identical one:

| In the repo | NOT in the repo |
|---|---|
| `prisma/schema.prisma` (all tables) | `.env` (passwords) |
| `prisma/migrations/` (generated SQL history) | local database files / XAMPP data |
| `prisma/seed.js` (demo data) | any real user data |
| `.env.example` (variable names only) | |

## Who owns which tables
Add or change models only inside your own section of `schema.prisma`. If you need to change a table that belongs to someone else, open a Pull Request and tag the owner.

| Section | Tables |
|---|---|
| Common (login owner, agree as a group) | User, OrganizerProfile, Course, UserCourse, Report, AuditLog |
| Member 1 (Mohimanul) | Resource, ResourceBookmark, ResourceFeedback, ResourceView |
| Member 2 (Fahim) | TutorProfile, TutoringRequest, TutorRating, Question, Answer |
| Member 3 (Mehul) | Opportunity, OpportunityEngagement, SavedOpportunity |
| Member 4 (Robin) | Task, CalendarEvent, Reminder, GoogleCalendarAccount, Achievement |

## First-time setup: ONE person does this (the database owner)
1. In phpMyAdmin, drop the old `campus_companion` database if it exists, then create a new empty one with the same name.
2. Copy `prisma/schema.prisma` and `prisma/seed.js` into the project. Delete the old `prisma/migrations` folder if there is one.
3. Install the seed dependency: `npm i -D bcryptjs`
4. Add this to the project's `package.json`:
   ```json
   "prisma": { "seed": "node prisma/seed.js" }
   ```
5. Create the first migration and the tables:
   ```
   npx prisma migrate dev --name init
   ```
6. Load demo data: `npx prisma db seed`
7. Commit and push: `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.js`, `.env.example`, `package.json`, `package-lock.json`.

## Setup for everyone else
1. `git pull` (or clone), then `npm install`.
2. Copy `.env.example` to `.env` and check `DATABASE_URL`.
3. In phpMyAdmin, make sure `campus_companion` exists and is **empty** (drop old tables from earlier assignments).
4. `npx prisma migrate dev` (applies the committed migrations), then `npx prisma db seed`.

Demo accounts (all use the password `Password123!`): `admin@example.com`, `organizer@example.com`, `student1@example.com` to `student4@example.com`.

## Changing the schema later
1. Create a branch, edit only your section of `schema.prisma`.
2. Run `npx prisma migrate dev --name short_description`. Commit the new folder it creates in `prisma/migrations/`.
3. Open a Pull Request. After it is merged, everyone runs `git pull` then `npx prisma migrate dev`.
4. If two people change the schema in different branches: merge one first, then the other pulls, re-runs `migrate dev` and re-creates the migration if needed.
5. Never edit tables by hand in phpMyAdmin on a shared database, and never edit a migration that has already been merged.

## Hosted database (demo / Vercel)
The database owner creates it, puts the exact connection string in Vercel's environment variables as `DATABASE_URL`, and runs `npx prisma migrate deploy` (not `migrate dev`) against it after each merged schema change. Share the string privately. If it ever reaches GitHub, change the password at once.

## Notes on specific design choices
- `User.passwordHash`: passwords are never stored in plain text. The login owner decides the hashing library (the seed uses `bcryptjs`). If the group uses Auth.js with a database adapter, extra tables (Account, Session) may be needed. Add them in the Common section.
- `TutoringRequest.status` is an enum: PENDING, ACCEPTED, REJECTED, CANCELLED, COMPLETED. COMPLETED is what allows a `TutorRating` (one rating per completed request).
- Ratings (`rating` fields) must be 1 to 5. MariaDB here does not enforce this, so validate it in the API.
- Admin hide/moderation uses `isHidden` flags on Resource, Question and Answer, and every important admin action should write an `AuditLog` row.
- Google Calendar tokens must be stored **encrypted** (`accessTokenEncrypted`, `refreshTokenEncrypted`).
- Deleting a tutor who has requests fails on purpose (the earlier API relies on this). Deactivate users with `isActive = false` instead of deleting them.
