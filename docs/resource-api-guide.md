# Resource API guide

This guide describes the resource repository and search routes for Module 1 Feature 1 and Module 2 Feature 1. The routes use the existing `Resource`, `Course`, and `User` models in `prisma/schema.prisma`; they do not add or change database fields.

The browser page at `/` lets users register or sign in, browse shared resources, upload and manage their own resources, search resources and Open Library books together, and manage their private saved-book list.

## Before making requests

Sign in through the existing authentication API first. Resource routes read the `campus_companion_session` cookie created by login. Do not send an uploader name or user ID as proof of identity; the server gets the uploader from that session.

Resource types must match the Prisma enum:

`LECTURE_NOTE`, `SLIDES`, `PAST_PAPER`, `LAB_REPORT`, `STUDY_GUIDE`, `BOOK_REFERENCE`, `OTHER`

## Routes

| Method and path | Purpose |
| --- | --- |
| `GET /api/resources` | Browse, search, filter, sort, and paginate resources |
| `POST /api/resources` | Upload a resource as `multipart/form-data` |
| `GET /api/resources/filters` | Get course and resource-type filter values |
| `GET /api/resources/{id}` | View a resource's details |
| `PUT /api/resources/{id}` | Edit title, description, type, or course |
| `DELETE /api/resources/{id}` | Delete the resource and its uploaded file |
| `GET /api/resources/{id}/download` | Download the uploaded file |
| `GET /api/resources/{id}/bookmark` | Check whether the signed-in user saved a resource |
| `POST /api/resources/{id}/bookmark` | Save a resource for later |
| `DELETE /api/resources/{id}/bookmark` | Remove a resource from the user's saved list |
| `GET /api/resources/bookmarks` | List the signed-in user's saved resources |
| `GET /api/resources/recommendations` | Get up to eight suggestions for the signed-in student |
| `GET /api/resources/preferences` | Read the student's selected course codes and interests |
| `PATCH /api/resources/preferences` | Save course codes and interests |
| `POST /api/resources/{id}/view` | Record an eligible resource open |
| `GET /api/books/search?q=...` | Search book references through Open Library |
| `GET /api/books/saved` | List the signed-in user's saved books |
| `POST /api/books/saved` | Save a book returned by Open Library |
| `DELETE /api/books/saved/{id}` | Remove one of the signed-in user's saved books |

### Browse and search

Example:

```text
GET /api/resources?q=deadlock&courseCode=CSE321&type=LECTURE_NOTE&sort=newest&page=1&limit=10
```

All query parameters are optional. `sort` accepts `newest`, `oldest`, or `title`. `limit` is capped at 50. The response includes the total number of matches and the requested page of resources. Hidden resources are left out of other students' results; the uploader and administrators can still view them.

### Upload

Send `multipart/form-data` with:

| Field | Required | Meaning |
| --- | --- | --- |
| `file` | Yes | PDF, Word, PowerPoint, text, or image file; maximum 10 MB |
| `title` | Yes | Resource title, up to 200 characters |
| `description` | No | Description, up to 5000 characters |
| `courseCode` | No | Course name or code entered by the uploader, such as `CSE321` |
| `type` | No | One of the resource types above; defaults to `OTHER` |

Only a signed-in student can upload. The database record uses `uploaderId` from the session, creates or reuses a `Course` record from the entered course text when provided, and stores the existing file metadata fields. The API creates the resource first to get its numeric ID, stores the file under that ID, then sets `fileUrl` to its download route.

### Edit

Send JSON with one or more of these fields:

```json
{
  "title": "Operating Systems Lecture Notes",
  "description": "Week five notes",
  "type": "LECTURE_NOTE",
  "courseCode": "CSE321"
}
```

Set `courseCode` to `null` to remove the course. Only the uploader or an administrator can edit or delete the resource. The original file is not replaced by this route.

### Open Library book search

Example:

```text
GET /api/books/search?q=operating+systems&limit=5
```

The server requests book records from Open Library's Search API and returns the title, authors, first publication year, ISBN, and cover URL when available. Searching does not save results automatically. Use **Save book** to save a selected result to the signed-in user's library, then use **My saved books** to view or remove it. Open Library documents the search endpoint at <https://openlibrary.org/dev/docs/api/search>.

Saved books use the existing Resource model with type `BOOK_REFERENCE`. The Open Library URL is stored in `fileUrl`, the title in `fileName`, and author/year/ISBN details in `description`. The uploader ID comes from the session, so each user sees and deletes only their own saved books. These personal Open Library entries are excluded from the shared resource listing and detail/download routes. Uploaded book references remain shared resources. This reuses the current project schema and needs no database migration.

## How to explain the design

1. The route handler validates the request before writing to the database.
2. `requireAuth` or `requireRole` checks the existing session cookie.
3. The Prisma client reads or writes the shared project models.
4. Ownership is checked on the server before changing or downloading a resource.
5. Files are kept outside `public`; the download route checks visibility before returning file bytes.
6. Search combines optional keyword, course, and type conditions, then applies ordering and pagination.

## Academic resource recommendations

On Browse, students can open **Edit preferences** to enter course codes and comma separated interests. The preferences route saves course selections in `UserCourse` and interests on `User`. A course code is added to `Course` if it does not exist yet.

The recommendation route ranks visible uploads from other students. A selected course match adds 6 points, an interest match adds 4, a course from recent views or bookmarks adds 2, and a matching resource type adds 1. Previously viewed resources lose 3 points. Ties use the newest upload date. Resources in the recent bookmark list are excluded from suggestions. When there are no matches, newer resources appear first. Each suggestion shows its main reason.

Opening another student's resource records a `ResourceView`. Reopening it within 30 minutes normally counts once. Recommendations use up to 100 recent views and 100 recent bookmarks. Hidden resources and personal Open Library saves are excluded.

For a demo, sign in as a student, select a course matching another student's upload, and save your preferences. Check **Recommended for you** on Browse. Open or bookmark a resource and return to Browse to see activity influence the suggestions. The existing database models support this feature without a migration.

## Local storage note

For local development, uploaded files are stored in the ignored `uploads/resources/` folder. That keeps files out of Git and prevents direct public access. Local disk storage is suitable for a local demo, but it is not persistent shared object storage for a Vercel deployment. Before deploying, the group needs to select a shared storage provider and replace the small file-storage helper in `lib/resource-files.js` with that provider's upload, read, and delete operations.
