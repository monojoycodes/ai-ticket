# Test the AI Ticket API by hand

**First goal** — create a customer, log in, submit a ticket and read it back. You only need requests **01–06** for this. The remaining requests check error messages, permissions and logout.

[Postman collection](AI-Ticket-Postman.zip) · [Customer walkthrough](#customer-walkthrough) · [Permissions](#permissions) · [Troubleshooting](#troubleshooting)

## Start the services

Use a disposable test database. Signup and ticket creation write real records and can trigger external AI and email calls. Use fictional examples and a test inbox.

1. Start MongoDB or confirm your test cluster is reachable. Check that `backend/.env` has a test `MONGODB_URI` and a local `JWT_SECRET`. For background jobs, also set `GEMINI_API_KEY`, `MAILTRAP_SMTP_HOST`, `MAILTRAP_SMTP_PORT`, `MAILTRAP_SMTP_USER` and `MAILTRAP_SMTP_PASS`.
2. Open PowerShell in the project root. Start the API in the first terminal. Run `npm ci` only if dependencies need installing.

   ```powershell
   cd backend
   npm ci
   npm run dev
   ```

3. Leave that terminal open. In a second terminal from the project root, start Inngest.

   ```powershell
   cd backend
   npm run inngest-dev -- -u http://localhost:3000/api/inngest
   ```

4. Open [the API](http://localhost:3000/) and look for **Welcome to the AI Ticketing System API**. Open [Inngest](http://localhost:8288/) and check that the signup and ticket functions appear. If you changed `PORT`, replace 3000 in the command and URLs.

## Use the collection

1. If **AI Ticket - Manual API tests** is already in your Postman workspace, open it directly. Otherwise extract `docs/AI-Ticket-Postman.zip`, choose **Import** in Postman and select the extracted JSON file.
2. Open **AI Ticket - Manual API tests → 1 - Start here**. Use no active environment. The collection already has `baseUrl` set to `http://localhost:3000`.
3. Open **01**, click **Send**, then compare the response status with the number in parentheses. Check **Test Results** for the assertions. Continue one request at a time through **06**.
4. Request **02** makes a fresh email on every send. **02** and **03** save the login token. **04** saves the new ticket ID. To reuse the customer, repeat **03**. To refresh the ticket, repeat **06**.

You can also build the requests yourself using the examples below. Use **Body → raw → JSON** for the JSON examples. Leave GET bodies empty. The base URL is `http://localhost:3000`.

## Customer walkthrough

### 01 · Check the server

Send `GET http://localhost:3000/` without authentication. Expect **200** and the welcome text. This confirms Express is responding. It does not check the background jobs.

### 02 · Create an account

Send `POST http://localhost:3000/api/auth/signup` with **No Auth**. Pick a fresh email if entering this manually.

```json
{
  "email": "customer-101@example.com",
  "password": "LocalDemo-42!"
}
```

Expect **200**. Look for `user.role` equal to `user` and a top-level `token`. The response should omit the password. The welcome email runs separately.

### 03 · Log in

Send `POST http://localhost:3000/api/auth/login` with **No Auth** and the same email and password as signup. Expect **200**.

**If building requests manually**, copy the entire value of `token` without the quotes. On each protected request, select **Authorization → Bearer Token** and paste just the token. Postman adds the word `Bearer` for you. The imported collection handles this automatically.

### 04 · Create a ticket

Send `POST http://localhost:3000/api/tickets` with the customer token.

```json
{
  "title": "MongoDB connection timeout",
  "description": "My Node.js app times out after 30 seconds when connecting to MongoDB."
}
```

Expect **201**. Here is part of an example response.

```json
{
  "message": "Ticket created and processing started",
  "ticket": {
    "_id": "675b94c6d6f1528b998c1234",
    "title": "MongoDB connection timeout",
    "status": "TODO",
    "assignedTo": null
  }
}
```

Save **`ticket._id`** from your response. The customer ID in `createdBy` is a different value.

### 05 · List your tickets

Send `GET http://localhost:3000/api/tickets` with the customer token. Expect **200** and an array starting with `[`. Find your ticket by ID. Your newest ticket appears first.

### 06 · Read one ticket

Send `GET http://localhost:3000/api/tickets/YOUR_TICKET_ID` with the customer token. Replace the final segment with the ID from **04**. Expect **200** and a single object under `ticket`. Compare its `_id` and `title` with **04**.

**The basic test passes when you can read back the ticket you created.** Customers only see ID, title, description, status and creation time on reads. Follow the staff steps to inspect AI notes or assignment.

## Expected errors

Send **07–11** after **06**. A matching error status means the check passed.

| Request | What to change | Expected result |
| --- | --- | --- |
| 07 | List tickets with No Auth | **401** · Access Denied. No token found. |
| 08 | Log in with the registered email and a wrong password | **401** · Invalid credentials |
| 09 | Create a ticket with only `{"title":"Incomplete"}` and the customer token | **400** · Title and description are required |
| 10 | Send `GET /api/auth/users` as the customer | **403** · Forbidden |
| 11 | Read ticket `000000000000000000000000` assuming it does not exist | **404** · Ticket not found |

## Permissions

Only admins can approve an existing account by sending `POST /api/auth/update-user` with the account email and `"role": "moderator"`. Send `"role": "user"` to revoke access. Users see only their own tickets. Moderators and admins can read all tickets.

These checks are optional. Use the same collection session so the original ticket ID is available.

1. **12–13** register a second customer, then try to read the first customer's ticket. Expect **404** even though the ticket exists.
2. **14** needs a dedicated test admin. Enter its email and password as local collection variables `adminEmail` and `adminPassword`. Keep credentials private. If you have no admin, follow the setup below. Send **14** and check for **200** and role `admin`.
3. **15** sends `GET /api/auth/users` with the admin token. Expect **200** and an array of accounts without passwords.
4. **16** sends `POST /api/auth/update-user` with the admin token. This changes the second customer's role. Expect **200** and `User updated successfully`. If entering the body yourself, replace `{{staffEmail}}` with the email from **12**.

   ```json
   {
     "email": "{{staffEmail}}",
     "role": "moderator",
     "skills": ["MongoDB", "Node.js"]
   }
   ```

5. **17–18** log in again as that second account and read the original ticket. Expect **200** and a full ticket including `createdBy`. The server checks the current database role on every request, so even an existing token gets the new permissions. A moderator can read tickets assigned to other people too.

### Set up the first test admin

Skip this if you already have one. Signup always creates a regular user. Only an existing admin can grant roles through the API.

In a **separate** Postman request, repeat the signup example with a third email and a different test password. In MongoDB Compass, open your **test** database's `users` collection. Filter by that exact email, edit only the new document's `role` from `user` to `admin` and save. Use those credentials for **14**. Leave both customer accounts unchanged.

## Check the background jobs

After **18**, send **04** again to create a new ticket now that a moderator exists. Reopen **18** to read the new ticket using the moderator token.

- In [Inngest](http://localhost:8288/), look for `ticket/created` and follow the `on-ticket-created` run. A **201** only confirms the insert and event send.
- After successful analysis, look for `IN_PROGRESS`, `priority`, `helpfulNotes` and `relatedSkills`. The exact AI output varies. Compare the skills with the moderator's skills.
- Check `assignedTo`. The worker tries a matching moderator, then an admin. If neither exists it saves `null` and skips email. Malformed JSON or missing helpful notes stop processing before assignment. Check the AI Ticket Triage Assistant step in Inngest. The default model is `gemini-3.5-flash-lite`. Set `GEMINI_MODEL` to override it.
- In the configured test inbox, look for **Welcome to the app** after signup and **Ticket Assigned** after assignment. The assignment email contains the ticket title.

## Finish

**19** sends `POST /api/auth/logout` with the customer token and no body. Expect **200** and `Logout successfully`. The collection clears its customer token after success. The server verifies the token without revoking it. Run **03** to log back in.

Clear local passwords and staff tokens before sharing any exported collection. Test accounts and tickets remain in MongoDB. The API has no delete endpoints.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Connection refused | Check the first terminal for MongoDB connection errors. Express starts listening only after MongoDB connects. Check the port in `baseUrl`. |
| Signup returns 500 | Check for a duplicate email or failed Inngest send. Try **03** with the same credentials because the account may already exist. |
| Ticket creation returns 500 | Check Inngest and run **05** before creating another ticket. The database insert may already have succeeded. |
| Unexpected 401 or 403 | Repeat the correct login for your role. Check the Authorization tab for a missing token or a duplicated Bearer prefix. |
| Ticket lookup returns 500 | Use a 24-character hexadecimal ticket ID. A malformed ID can cause a database cast error. |
| Ticket stays at TODO | Inspect the Inngest run, the Gemini step and the API terminal for a JSON parsing error. Check SMTP separately if only email failed. |
