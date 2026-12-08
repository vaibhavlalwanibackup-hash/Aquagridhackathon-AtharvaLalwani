# AquaGrid — Smart Water Management

AquaGrid is a hackathon demonstration for ten simulated municipal wards. It is not connected to a municipal water system and should not be used to report real incidents. Use sample names, addresses, and photos when trying the forms.

- **Public:** Ward conditions, supply schedules, sample supply and demand trends, municipal advisories, and a household water calculator.
- **Citizen account:** Submit tanker requests or pipeline leak reports, attach an optional photo, and track your own submissions.
- **Municipal administrator:** Edit ward conditions and schedules, dispatch tankers, manage leak repairs, and publish or resolve advisories. This desk requires the Netlify Identity `admin` role. Open Manage and search for 'Identity'.

## Deployment

Netlify builds the Vite frontend with Node.js 24, publishes `dist`, and routes `/api/*` and `/uploads/*` to the Express Netlify Server. Netlify Database stores the records; the checked-in migration is applied during deployment, and the database seeds the simulated dataset on first use. Leakage photos are stored in Netlify Blobs and can only be retrieved by the owner or an administrator. Netlify Identity handles authentication and email confirmation.

After deployment, open the home page to confirm the ward overview loads. `/api/health` checks that the server is reachable; `/api/bootstrap` checks that the dashboard can load its data. Test sign-in and uploads on a deployed preview.

## Local development

With Node.js 24 and the Netlify CLI installed, run:

```sh
npm ci
netlify dev --port 8889
```

Open `http://localhost:5173` for the Vite UI. Vite proxies API and photo requests to Netlify Dev on port 8889. The API needs a Netlify Database context with the schema applied; Netlify Dev does not emulate Identity.
