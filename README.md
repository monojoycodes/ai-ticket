# AI Ticket Assistant

A support ticket API built with Node.js, Express and MongoDB. Customers submit issues and track their status. Inngest runs triage in the background, using Gemini to estimate priority, suggest troubleshooting steps and identify the skills needed to help.

[Manual testing guide](docs/API-testing.md) · [Postman collection ZIP](docs/AI-Ticket-Postman.zip) · [API reference](#api-reference) · [Architecture](#architecture)

## What happens to a ticket?

Suppose a customer reports a CORS error between a browser and an Express API.

1. **Submit.** Express saves the ticket as `TODO` and publishes `ticket/created`. The customer receives `201 Created` with the ticket ID.
2. **Analyze.** Gemini reads the title and description. It might suggest `medium` priority and skills such as `CORS` and `Express`. The worker saves the priority, helpful notes and related skills, then sets `IN_PROGRESS`.
3. **Assign.** The worker looks for one moderator with a matching skill. If none matches, it looks for an admin. If neither is available, the ticket stays unassigned.
4. **Notify.** Nodemailer sends the assignee an email with the ticket title. Customers can refresh the ticket to see its current status.

**A ticket can be `IN_PROGRESS` and still have no assignee.** The status changes when the analysis is saved. Assignment happens afterward.

## Run locally

Use Node.js with npm, a MongoDB instance, a Gemini API key and Mailtrap SMTP credentials. The repository currently provides a backend API. You can use Postman as the client.

### 1. Install dependencies

From the repository root, run the following commands.

```sh
cd backend
npm ci
```

### 2. Configure the backend

Create `backend/.env` or update the existing file. Replace the placeholder values with your own. Keep this file private.

```dotenv
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/ai_ticket
JWT_SECRET=replace_with_a_random_secret

GEMINI_API_KEY=replace_with_your_api_key
GEMINI_MODEL=gemini-3.5-flash-lite

MAILTRAP_SMTP_HOST=replace_with_your_smtp_host
MAILTRAP_SMTP_PORT=2525
MAILTRAP_SMTP_USER=replace_with_your_smtp_user
MAILTRAP_SMTP_PASS=replace_with_your_smtp_password
```

- **MongoDB Atlas** — use your cluster URI with `/ai_ticket` before the query string. An unnamed database can default to `test` and share another project's indexes.
- **JWT** — generate a secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
- **Gemini** — `GEMINI_MODEL` is optional. The example shows the default. Choose a model available to your account.
- **Mailtrap** — use the host and port shown in your test inbox's SMTP settings.

### 3. Start both processes

In the first terminal, stay in `backend/` and start Express.

```sh
npm run dev
```

In a second terminal, start from the repository root and run Inngest.

```sh
cd backend
npm run inngest-dev -- -u http://localhost:3000/api/inngest
```

Open [the API](http://localhost:3000/) and look for **Welcome to the AI Ticketing System API**. Then open [Inngest](http://localhost:8288/) and check that `on-user-signup` and `on-ticket-created` are registered. If you change `PORT`, update the callback URL and Postman base URL too.

### 4. Submit your first ticket

Extract the [Postman ZIP](docs/AI-Ticket-Postman.zip), import the JSON file into Postman and send requests **01–06** in order. The collection saves the customer token and ticket ID automatically.

| Requests | What to verify |
| --- | --- |
| 01–03 | The API responds, signup creates a customer and login returns a JWT. |
| 04 | Ticket creation returns `201` and a new `ticket._id`. |
| 05–06 | The customer's list includes the ticket. Repeat 06 to see its status change. |
| 07–11 | Missing credentials, invalid input and unauthorized access produce the expected errors. |
| 12–18 | A second customer cannot read the first ticket until an admin promotes them. |
| 19 | Logout succeeds and the collection clears its customer token. |

The [manual guide](docs/API-testing.md) includes request bodies, expected responses and instructions for running each check without the collection. Use fictional ticket data because the workflow sends the title and description to Gemini.

## Permissions

| Action | User | Moderator | Admin |
| --- | :---: | :---: | :---: |
| Create tickets | Yes | Yes | Yes |
| Read tickets | Own only | All | All |
| Read priority, AI notes, skills and assignment | No | Yes | Yes |
| List accounts and update roles or skills | No | No | Yes |

Customer reads return `_id`, `title`, `description`, `status` and `createdAt`. The description stays as submitted. Staff can read the AI guidance in `helpfulNotes`. The AI summary is not stored.

### Approve a moderator

Signup creates a regular user. To set up the first admin in a new development database, register a dedicated account, find that account by email in `ai_ticket.users` and change its `role` to `admin`.

An admin can then send `POST /api/auth/update-user` with their Bearer token and the existing user's email.

```json
{
  "email": "moderator@example.com",
  "role": "moderator",
  "skills": ["Node.js", "Express", "CORS"]
}
```

Set `role` to `user` to revoke moderator access. The [authentication middleware](backend/middlewares/auth.js) checks the current database role on every protected request, so the next request reflects the change.

## API reference

The default base URL is `http://localhost:3000`. Send JSON bodies with `Content-Type: application/json`. For protected routes, use `Authorization: Bearer <token>` with the token from signup or login.

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| GET | `/` | Public | Welcome message |
| POST | `/api/auth/signup` | Public | Register with email and password, return a JWT and trigger a welcome email |
| POST | `/api/auth/login` | Public | Return the account and JWT |
| POST | `/api/auth/logout` | Signed in | Verify the token. The client must discard it because the server does not revoke it |
| GET | `/api/auth/users` | Admin | List accounts without password hashes |
| POST | `/api/auth/update-user` | Admin | Update role or skills by email |
| POST | `/api/tickets` | Signed in | Create a ticket with `title` and `description` |
| GET | `/api/tickets` | Signed in | List visible tickets, newest first |
| GET | `/api/tickets/:id` | Signed in | Return one visible ticket or `404` |

The backend currently supports creating and reading tickets. It has no endpoint for closing or deleting them.

## Architecture

![Express serves the HTTP API and Inngest callbacks. Both access MongoDB. Background jobs use Gemini and Mailtrap.](docs/diagrams/architecture.svg)

| Diagram | Implementation |
| --- | --- |
| [Request sequence](docs/diagrams/creation.svg) | [Ticket controller](backend/controllers/ticket.js) saves the record and publishes the event before returning `201`. |
| [Triage pipeline](docs/diagrams/triage.svg) | [Ticket workflow](backend/inngest/functions/on-ticket-created.js) calls the [Gemini agent](backend/utils/ai.js), updates MongoDB and selects an assignee. |
| [Data model](docs/diagrams/schema.svg) | [Ticket](backend/models/ticket.model.js) references [User](backend/models/user.model.js) separately for the creator and assignee. |
| [Identity and access](docs/diagrams/identity.svg) | [Account controller](backend/controllers/user.js) handles credentials and roles. The [signup workflow](backend/inngest/functions/on-signup.js) sends the welcome email. |

## Troubleshooting

| Symptom | First check |
| --- | --- |
| The API won't start | Express waits for MongoDB. Check the connection error in the first terminal and verify `MONGODB_URI`. |
| Signup reports a duplicate `username_1` key | Check the database name. This app uses a unique email index and has no username field. |
| A protected request returns `401` | Log in again. In Postman's Bearer Token field, paste only the token value. |
| A ticket stays at `TODO` | Find its `ticket/created` event in [Inngest Runs](http://localhost:8288/runs). Check the AI step, model access and response parsing. |
| Priority or AI notes are missing | Check the account role. Customer responses omit staff fields even after triage succeeds. |
| Creation returns `500` | Check for an existing record before retrying. The database write can succeed even if event publication fails. |
| No assignment email arrives | Check `assignedTo` as a staff member. If populated, inspect the notification step and SMTP settings. |
