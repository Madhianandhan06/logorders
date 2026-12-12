# Garland Orders

A Next.js App Router application with a React order register and MongoDB-backed API routes. MongoDB credentials and all database access remain on the server.

## Set up MongoDB

1. Create a MongoDB database (MongoDB Atlas or a self-managed deployment) and copy its connection string.
2. Copy `.env.example` to `.env` in the project root. Set `MONGO_URI` to the connection string and, if desired, change `MONGO_DB_NAME`. If `MONGO_DB_NAME` is omitted, the API uses the database named in the URI. Do not prefix server credentials with `NEXT_PUBLIC_`.
3. If your MongoDB password contains reserved URI characters, percent-encode them in the connection string. For Atlas, allow the server's IP address in the project's network access settings.
4. Install dependencies and start the app:

   ```sh
   npm install
   npm run dev
   ```

The app runs on `http://localhost:3000`. The API creates its collections and indexes when it connects. New email/password accounts are active immediately. MongoDB starts empty; legacy records are not imported.

## Google sign-in (optional)

1. Create a Google OAuth **Web application** client.
2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the server's `.env`; keep both values private and do not use a `NEXT_PUBLIC_` prefix.
3. For local development, set `GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback` and add that exact URI to the OAuth client's **Authorized redirect URIs**. Add `http://localhost:3000` to **Authorized JavaScript origins**.
4. Set `APP_ORIGIN=http://localhost:3000` locally. In production, set it to your public HTTPS origin and use the matching `https://your-domain.com/api/auth/google/callback` for both `GOOGLE_CALLBACK_URL` and the authorized redirect URI.
5. Restart the Next.js server. The Google sign-in button is always shown; it works after all three Google OAuth variables are configured.

## Administrator access

All new accounts start with the `user` role. To bootstrap the first administrator, create the account through the app, connect `mongosh` to the same database, and promote that account explicitly:

```javascript
db.users.updateOne(
  { normalizedEmail: "admin@example.com" },
  { $set: { role: "admin" } }
)
```

Replace the example email with the account's normalized email. Reload the app after promotion. Admins can promote/demote accounts and open their workspaces to manage their data; the API enforces account ownership and roles on every request. The app prevents demoting the last administrator.

## Production

Build and start the Next.js app with the server-side environment variables set:

```sh
npm run build
npm start
```

Use HTTPS in production so session cookies are Secure.

## Features

- Server-timestamped orders displayed in Asia/Kolkata time.
- Per-account customer, employee, order and settings data.
- Email/password accounts and optional Google OAuth.
- User/admin roles with admin account management and cross-account workspaces.
- Showroom and showroom-employee management with duplicate prevention and autocomplete.
- Searchable, filterable and correctable order history.
- Month-scoped PDF summaries and detailed registers.
- Per-account business/report settings.
