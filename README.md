# ApplyTrack

ApplyTrack is a MERN application for students managing campus placements. It keeps each job application, interview time, compensation figure and preparation note together. The dashboard answers two questions at a glance. Which applications are moving forward? What interview should I prepare for next?

[Run the demo](#quick-start) · [Save data between sessions](#persistent-setup) · [API](#api-reference) · [Testing](#testing-and-debugging) · [Code0 experience](#ai-development-experience)

![ApplyTrack dashboard showing applications, stages, compensation and interviews in date order](docs/dashboard.png)

## Quick start

Use **Node.js 24** and npm. Download and extract the repository or clone it with Git. Open a terminal in the project root, where `package.json` and `package-lock.json` are located.

```sh
npm ci
npm run demo
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) once the terminal prints the demo URL.

| Demo email | Demo password |
| --- | --- |
| `demo@example.com` | `applytrack` |

The demo builds the React client, starts a temporary MongoDB process and loads 12 fictional applications. The first run downloads MongoDB 7.0.24, which can take several minutes. No Atlas account or environment file is required.

**Demo data is temporary.** Refreshing the browser keeps your changes. Stopping the server with Ctrl+C and starting another demo creates a fresh database. Use [persistent setup](#persistent-setup) for real applications.

## Try the main workflow

1. Select **Add application**. Enter a company, role and application date. Optionally add annual CTC in lakhs of rupees. For example, enter `8.5` for ₹8.5 lakh per year.
2. Search by company or role. Open the matching row, select **Interview**, choose a future time and add a preparation note.
3. Save the record. It appears under **Upcoming interviews** in chronological order. Refresh the page and reopen the appointment to check the saved time and notes.
4. Change the stage to **Offer** and save. The offer count increases and the interview disappears from the schedule.
5. Filter by **Offer** to find the record. Open it and select **Delete** to test the confirmation step.

Search and stage filters narrow the table. Summary cards and the stage breakdown continue to reflect all applications belonging to the signed-in user.

<details>
<summary>Mobile screenshot of the application editor</summary>

<img src="docs/editor.png" width="330" alt="Mobile application editor showing salary, interview time and interview preparation notes">

</details>

## Persistent setup

Stop the demo first to free port 3000. Run `npm ci` if you have not already installed dependencies. Start a local MongoDB service or create an Atlas database with a database user and network access for your current IP.

1. Copy `.env.example` to `.env` in the **project root**. In Windows Command Prompt, run `copy .env.example .env`. On macOS or Linux, run `cp .env.example .env`. Skip this step if you already have a configured file.
2. Generate a signing secret locally.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

3. Set the following values in `.env`. Paste the generated secret after `JWT_SECRET=`. For Atlas, replace the local URI with the driver connection string and specify the `applytrack` database.

   ```dotenv
   MONGODB_URI=mongodb://127.0.0.1:27017/applytrack
   JWT_SECRET=
   PORT=3000
   ```

4. Run `npm start`, open [http://localhost:3000](http://localhost:3000) and create an account. The demo login is only seeded in demo mode.

The server requires a signing secret of at least 32 characters. It accepts `MONGO_URI` as a fallback when `MONGODB_URI` is unset. Keep credentials in the ignored `.env` file. Only commit the example file with placeholders. Production mode sets the Secure cookie flag and requires HTTPS.

## Architecture

Express serves the Vite build and the JSON API from the same origin. One npm package manages the client and server. Both start commands rebuild the frontend automatically.

```mermaid
flowchart TD
    A["React dashboard and editor"] -->|"JSON requests with session cookie"| B["Express API"]
    B --> C["Session and ownership checks"]
    C --> D["Mongoose models and validation"]
    D --> E[("MongoDB")]
    B --> F["Health endpoint"]
```

| Component | Technology and responsibility |
| --- | --- |
| [Dashboard](src/main.jsx) | React 19, CSS and Lucide icons render the sign-in form, application list, stage counts and interview schedule. |
| [Editor](src/Editor.jsx) | A shared form creates and edits applications, converts local interview times to UTC and confirms deletion. |
| [Client utilities](src/helpers.js) | Fetch wrapper, API errors and date formatting. |
| [API](server/api.js) | Node.js and Express 5 handle authentication, validation, ownership checks and JSON responses. |
| [Models](server/models.js) | Mongoose 8 defines the user and application documents and their indexes. |
| [Entry points](server/index.js) | The persistent server connects before listening. The [demo](server/demo.js) seeds an isolated MongoDB instance. |
| [Shared stages](stages.js) | The editor and database schema use the same list of allowed stages. |

### Data model and design choices

- **User** stores a unique, lowercased email and a salted scrypt password hash. Registration and login accept passwords of 8–128 characters and share a rate limit of 30 attempts per IP over ten minutes.
- **Application** stores an owner reference, company, role, application date, stage, optional CTC, interview timestamp, notes and creation/update timestamps. The compound index on owner and descending application date supports the dashboard query.
- **Account isolation** uses an eight-hour signed JWT in an HttpOnly, SameSite=Strict cookie. The server derives the owner from the verified session. Updates and deletions match both the record ID and owner, so another account receives the same 404 response as it would for an unknown ID.
- **Dates** have two meanings. An application date is a calendar day stored as `YYYY-MM-DD`. An interview represents an instant stored in UTC and displayed in the viewer’s local time. This keeps an application date from shifting across time zones.

## API reference

All routes return JSON except successful logout and deletion, which return an empty response. Registration and login set the session cookie. The application routes require that cookie.

| Method | Endpoint | Success | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | 200 | Report database connection state, uptime in seconds and UTC timestamp. |
| POST | `/api/register` | 200 | Create an account with email and password, then sign in. |
| POST | `/api/login` | 200 | Verify credentials and start a session. |
| GET | `/api/me` | 200 | Return the signed-in user’s email. |
| POST | `/api/logout` | 204 | Clear the session cookie. |
| GET | `/api/applications` | 200 | List the user’s records by application date, newest first. |
| POST | `/api/applications` | 201 | Save and return a new record. |
| PUT | `/api/applications/:id` | 200 | Replace editable fields on an owned record. |
| DELETE | `/api/applications/:id` | 204 | Delete an owned record. |

### Example application request

Send this JSON to `POST /api/applications` with an authenticated session and `Content-Type: application/json`.

```json
{
  "company": "Sample Labs",
  "role": "Software Developer Intern",
  "applied": "2026-12-20",
  "stage": "Interview",
  "ctc": 8.5,
  "interview": "2030-05-01T05:00:00.000Z",
  "notes": "Review REST APIs and explain the project architecture."
}
```

Company and role are required and limited to 100 characters each. Allowed stages are **Applied**, **Assessment**, **Interview**, **Offer** and **Rejected**. An interview time is optional and can only be set in the Interview stage. CTC must be between 0 and 10,000 LPA when supplied. Notes are limited to 3,000 characters.

Send the full editable record on PUT. Omitted optional fields reset to their defaults. When moving away from Interview, omit `interview` or set it to `null`.

### Error handling

The API returns an error message such as `{"error":"Application not found."}`. Common responses include 400 for invalid input, 401 for invalid credentials or an expired session, 404 for missing or inaccessible records, 409 for duplicate email addresses, 413 for oversized requests and 429 for too many authentication attempts.

The health endpoint reports 503 when the running app has no MongoDB connection. If the initial database connection fails, persistent mode exits before opening the HTTP port.

## Testing and debugging

Run the following commands from the project root. The tests start their own temporary database and do not need Atlas or a running application server.

```sh
npm test
npm run build
```

**Verified in the development environment** — the frontend build succeeded and all eight tests passed with Node.js 24. Connected database tests used MongoDB 7.0.24. The [API tests](server/api.test.js) use Node’s test runner and Supertest. The [offline test](server/offline.test.js) checks readiness without a database connection.

| Area | Checks |
| --- | --- |
| Authentication | Registration, duplicate email, password validation, invalid login, logout and session restoration |
| Data integrity | Create, update, read back from MongoDB, delete and confirm removal |
| Privacy | Ignore a supplied owner ID and reject cross-account listing, edits and deletion |
| Validation | Reject malformed fields, impossible dates, negative CTC and excessive notes |
| Reliability | Check connected and disconnected health responses, malformed JSON and unknown API routes |

A Chromium walkthrough also covered desktop sign-in and a 390-pixel-wide mobile workflow for creating, reloading, editing, filtering and deleting an application before signing out.

**Bug fixed during testing.** JavaScript can interpret 30 February as a date in March. The API now compares the parsed timestamp with its UTC representation. A regression test rejects the invalid date and checks that moving a valid interview to Offer clears the appointment.

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| npm reports a missing script | Run `npm run` from the folder containing the root `package.json`. There is no separate server install. |
| The first demo or test run pauses during download | Allow the MongoDB binary download to finish. If an appropriate local binary is available, set `MONGOMS_SYSTEM_BINARY` to its absolute path. |
| The server reports a database connection failure | Check the local MongoDB service or the Atlas credentials and IP access list. Confirm that `.env` is in the project root. |
| Port 3000 is busy | Stop the previous server. Persistent mode also supports a different `PORT` in `.env`. |

## AI development experience

I used [Frigga Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) in VS Code to plan ApplyTrack and inspect the repository. OpenAI Codex assisted with the final implementation, tests, debugging and documentation. The results below distinguish Code0’s proposals from the checks run on the finished application.

### 1. Planning the MERN application

I asked Code0 to separate React and Express, configure MongoDB, handle errors centrally and expose a health endpoint. I kept authentication and application tracking outside this first request so I could check the foundation separately.

Code0 produced an architecture plan using OpenRouter. I approved it on the `code0/applytrack-initial-architecture` branch. The captured task panel showed **0 of 4 tasks complete** at that point. The plan identified the following implementation decisions.

| Code0 proposal | Check on the finished project | Result |
| --- | --- | --- |
| Separate React and Express entry points | Build with Vite, start the demo and load the dashboard. | The build and browser walkthrough passed. The final layout uses `src/` and `server/` with a single root package. |
| Put database settings in environment variables | Inspect `server/index.js` and `.env.example`, then check `git check-ignore .env`. | The server reads the URI at startup and Git ignores the local secrets file. |
| Add a health handler and shared error handling | Exercise `GET /api/health`, malformed JSON and an unknown route with Supertest. | Health returned 200 when connected and 503 when disconnected. Invalid requests and missing routes returned 400 and 404. |

<details>
<summary>Code0 approach with proposed files and responsibilities</summary>

![Code0 approach with proposed files and responsibilities](docs/code0/02-approach.webp)

</details>

### 2. Planning MongoDB Atlas integration

I asked Code0 how to handle database startup, connection failures and schema validation. Its Atlas plan split the work into four tasks.

1. Inspect the checkout and prepare dependencies and offline tests.
2. Configure the environment, connection lifecycle and health responses.
3. Implement and validate User and Application models.
4. Document Atlas setup and verify connectivity.

The first task was active in the screenshot, with **0 of 4 complete**. The final API tests verified that temporary MongoDB stored, updated and deleted records and kept accounts separate. **Live Atlas connectivity remains unverified.** The demo uses its own MongoDB process.

### 3. Investigating the empty dependency graph

I selected the ApplyTrackFresh repository in Code0’s Graph view, switched to Files and enabled the third-party and data filters. The result was **0 nodes and 0 edges**. The panel mentioned indexing as a possible reason. The capture does not establish why the graph was empty.

The imports in [server/api.js](server/api.js) show that the API uses [the Mongoose models](server/models.js) and [the health handler](server/health.js). The frontend and backend also share [the stage list](stages.js). The architecture diagram above follows those source files. Code0 did not produce a usable graph in this capture.

### 4. Troubleshooting AI provider errors

The following issues interrupted development. They are recorded here to explain which results could be verified.

| Observation | Outcome |
| --- | --- |
| Code0 could not find the Copilot CLI on PATH. | The initial architecture plan was obtained through OpenRouter. |
| Codex reported a Windows sandbox failure while loading AGENTS.md. | The diagnostic named the restricted-token sandbox. It did not establish that the instructions file was missing. |
| Codex rejected `gpt-5.4-mini` during compaction and later rejected `gpt-5.5` with ChatGPT authentication. | The captured selector showed a different default model from the error message. The underlying cause was not confirmed. |
| Other connection attempts failed and the OpenRouter usage limit was reached. | The final implementation was checked through the build, API tests and browser workflow independently of the failed requests. |

<details>
<summary>Codex model warning and rejected request inside Code0</summary>

![Codex model warning and rejected request inside Code0](docs/code0/03-model-error.webp)

</details>

### Application result

In my local dashboard, three applications appeared in the table. Two were in Assessment and one was in Interview. The summary cards and stage breakdown agreed with the rows, and the scheduled interview appeared in Upcoming interviews. This checks the visible dashboard counts. A server restart and a live Atlas connection require separate checks.

See [the verification guide](docs/code0.md) for the commands and expected results.

The public screenshots show the Code0 plan, provider error and fictional demo data. Captures containing personal account details or local user paths are excluded.

## Known limitations

- Each application supports one scheduled interview. Changing stages clears the appointment, and past rounds have no separate history.
- Reminders appear on the dashboard only. Email, push notifications and calendar sync are outside the current scope.
- The browser loads and filters all of the signed-in user’s records. Large accounts would benefit from server-side pagination.
- Password recovery and central session revocation are not implemented. This version is intended for local evaluation.

## Author

**Ravi Shankar Srivastwa** · [GitHub](https://github.com/ravi1116)
