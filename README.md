# Garland Orders

A Next.js App Router application with a public daily dashboard, public monthly reports, and a restricted admin order-entry workspace, backed by MongoDB.

## Public report access

The home page shows daily/monthly order counts, total client count, and the five most recent orders across all accounts. The Clients card can be opened to see saved client names. The dashboard refreshes its public summary every three seconds while visible so admin changes appear without a manual reload. `/reports` provides monthly PDFs across all accounts. These pages are public; saved client names, recent order names, quantities, timestamps, and monthly report details can be seen by anyone who can reach the app. Do not deploy unless this information is intended to be public.

Administrators can sign in at `/admin` using either the server-configured `ADMIN_EMAIL` and `ADMIN_PASSWORD` or an existing account with the `admin` role. A successful environment-credential sign-in creates or promotes that email's admin record. Admins can add clients, save client contacts, and record orders; saved client names are suggested in the order form. The public dashboard is read-only. Public account creation is disabled, and all client/order API requests require an administrator account.

The public dashboard API is `GET /api/daily-summary`; it returns aggregate counts, saved client names, the current day's customer names, quantities, and timestamps, and the five most recent orders. The monthly report API is `GET /api/monthly-report?month=YYYY-MM`; it returns only report fields for the selected month. Public APIs do not include account identifiers, notes, employee names, or account settings.

## Set up MongoDB

1. Create a MongoDB database (MongoDB Atlas or a self-managed deployment) and copy its connection string.
2. Set `MONGO_URI` in the server environment and, if desired, set `MONGO_DB_NAME`. If `MONGO_DB_NAME` is omitted, the API uses the database named in the URI. You can also set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to enable environment-based admin sign-in. Set both together; keep them server-only and do not prefix them with `NEXT_PUBLIC_`. The password must be 6-72 UTF-8 bytes.
3. If your MongoDB password contains reserved URI characters, percent-encode them in the connection string. For Atlas, allow the server's IP address in the project's network access settings.
4. Install dependencies and start the app:

   ```sh
   npm install
   npm run dev
   ```

The app runs on `http://localhost:3000`. The API creates its collections and indexes when it connects. Without environment credentials, only pre-existing administrator accounts can use `/admin`; promote an account through the database before deploying if necessary.

## Production

Build and start the Next.js app with the server-side environment variables set:

```sh
npm run build
npm start
```
