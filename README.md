# Campus Companion

A web platform that brings academic resources, peer tutoring, opportunities (competitions, scholarships, internships) and personal planning tools together for university students.

CSE471 System Analysis and Design, Group 08, Section 04, Fall 2026.

## Team
| Member | Name | Features |
|---|---|---|
| 1 | Md. Mohimanul Islam | Resource repository, search, bookmarks and feedback, recommendations |
| 2 | Fahim Shahriar Hossain | Tutoring directory, tutoring requests, discussion board, tutor ratings |
| 3 | Mehul Haque Audri | Opportunity management, search, engagement analytics, saved opportunities |
| 4 | Md. Misbahul Mokar Robin | Task manager, calendar, reminders, achievement portfolio |

## Tech stack
Next.js (API Route Handlers), JavaScript, Tailwind CSS, MariaDB, Prisma 6.19.3, deployed on Vercel.
External APIs: Open Library, Resend, OpenStreetMap Nominatim, Google Calendar.

## Getting started (Windows)
1. Install Node.js (LTS), Git and XAMPP. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. In phpMyAdmin (`http://localhost/phpmyadmin`) create an empty database named `campus_companion`.
3. Clone and install:
   ```
   git clone <repo-url>
   cd campus-companion
   npm install
   ```
4. Copy `.env.example` to `.env` and check the `DATABASE_URL` line.
5. Create the tables and demo data:
   ```
   npx prisma migrate dev
   npx prisma db seed
   ```
6. Start the app: `npm run dev`, then open `http://localhost:3000`.

Demo accounts (password `Password123!`): `admin@example.com`, `organizer@example.com`, `student1@example.com` to `student4@example.com`.

## Working together
- Never push directly to `main`. Create a branch (for example `feature/tutoring-fahim`), push it, and open a Pull Request. Another member reviews it before it is merged.
- Run `git pull` on `main` before starting new work.
- Each member works inside their own feature folders under `app/api/` and `app/`.
- Database changes: edit only your section of `prisma/schema.prisma`, run `npx prisma migrate dev --name short_description`, and commit the new migration folder. See `DATABASE.md`.
- Never commit `.env`, passwords or API keys.

## Project layout
```
app/api/        API route handlers, one folder per feature
app/            pages, one folder per feature
lib/prisma.js   the one shared database client
prisma/         schema.prisma, migrations/, seed.js
```