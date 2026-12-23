<div align="center">

<img src="docs/media/banner.jpg" alt="Kova: pre-owned, perfectly placed" width="100%" />

# Kova Server

**REST API for Kova.** Verified sellers, moderated listings, Stripe payments and an AI shopping concierge.

![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-payments-635BFF?logo=stripe&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-C9684B)

[Live API](https://kova-server-duqn.onrender.com/api/v1/health) ·
[Live site](https://kova-lamiakajal-client.vercel.app) ·
[Client repository](https://github.com/lamiakajal/kova-client) ·
[Report a bug](https://github.com/lamiakajal/kova-server/issues/new?template=bug_report.yml)

</div>

## At a glance

| Item              | Details                                                                  |
| ----------------- | ------------------------------------------------------------------------ |
| Project           | **Kova**, a marketplace for pre-owned goods                              |
| Purpose           | Buy and sell second-hand items with verified sellers and secure payments |
| Live site         | https://kova-lamiakajal-client.vercel.app                                |
| Server API        | https://kova-server-duqn.onrender.com/api/v1                             |
| Client repository | https://github.com/lamiakajal/kova-client                                |
| Server repository | https://github.com/lamiakajal/kova-server                                |

> [!NOTE]
> **Cold start on the free tier.** The backend runs on Render's free plan, which sleeps after 15 minutes
> without traffic. The first request can take about 50 to 60 seconds to wake it up. The home page handles this
> for you: it shows loading skeletons, retries on its own and refreshes when the data arrives, so you should not
> see an error. If anything looks empty, wait a moment and refresh.

## Demo accounts

| Role   | Email                   | Password       |
| ------ | ----------------------- | -------------- |
| Admin  | kova-admin@gmail.com    | Kova-admin123  |
| Seller | kova-seller@example.com | Kova-seller123 |
| Buyer  | kova-user@example.com   | Kova-user123   |

### Stripe test card

Payments run in Stripe **test mode**, so no real money moves.

| Field         | Value                                  |
| ------------- | -------------------------------------- |
| Card number   | `4242 4242 4242 4242`                  |
| Expiry        | Any future date, for example `12 / 28` |
| CVC           | `123`                                  |
| Name, country | Any value                              |

## Visual showcase

### Architecture

<p align="center">
  <img src="docs/media/architecture.svg" alt="Kova architecture diagram" width="100%" />
</p>

### Proof it works

<table>
  <tr>
    <td width="33%" valign="top"><img src="docs/media/screenshots/api-health.png" alt="Health endpoint" width="100%" /><br /><sub><b>Health check</b>: service and database status</sub></td>
    <td width="33%" valign="top"><img src="docs/media/screenshots/ci-green.png" alt="Passing CI" width="100%" /><br /><sub><b>CI</b>: lint, types, format and tests on every push</sub></td>
    <td width="33%" valign="top"><img src="docs/media/screenshots/stripe-webhook.png" alt="Stripe webhook delivery" width="100%" /><br /><sub><b>Stripe webhook</b>: signed events verified on the server</sub></td>
  </tr>
</table>

For the full product tour, screenshots and demo walkthrough, see the
[client README](https://github.com/lamiakajal/kova-client#visual-showcase).

## Overview

Kova Server is the Express API behind the Kova marketplace. It verifies JWTs issued by the client, enforces roles on
every route, runs search, filtering and analytics in MongoDB, verifies Stripe payments on the server and powers the
Gemini concierge with tool calling.

## Key features

- Role-based access control for admins, buyers and sellers, with a pending state for new sellers
- JWT verification against the client's JWKS endpoint
- Moderated listings with search, filtering, sorting and pagination run in MongoDB
- Public seller profiles and a seller filter on the listings search
- Admin order search by order ID, listing, buyer or seller, with status, payment and date range filters
- Stripe Checkout with server-side payment verification and signed webhooks
- Signed Cloudinary uploads for listing images, avatars and seller documents
- Reviews (one per delivered order), wishlist and in-app notifications
- MongoDB aggregation pipelines for platform, seller and buyer analytics
- Kova Concierge: Google Gemini with tool calling, grounded in real listing data
- Contact form with a honeypot and rate limit, plus an admin inbox
- Strict input validation with Zod and consistent error responses

## Order lifecycle

<p align="center">
  <img src="docs/media/order-flow.svg" alt="Order lifecycle from pending to reviewed" width="100%" />
</p>

Payment status is tracked separately from order status. The amount is always read from the database, a webhook
is verified with its signature before an order becomes `Confirmed`, and a second payment for the same order is
rejected.

## Data model

<p align="center">
  <img src="docs/media/data-model.svg" alt="Kova data model with nine MongoDB collections" width="100%" />
</p>

## Tech stack

| Area       | Technology                                       |
| ---------- | ------------------------------------------------ |
| Runtime    | Node.js 22, Express 5                            |
| Language   | TypeScript (strict)                              |
| Database   | MongoDB Atlas, official `mongodb` driver         |
| Validation | Zod                                              |
| Security   | Helmet, CORS allow-list, JWT verification (jose) |
| Payments   | Stripe                                           |
| Media      | Cloudinary                                       |
| Hosting    | Render (API), MongoDB Atlas (database)           |
| AI         | Google Gemini API                                |
| Tooling    | ESLint, Prettier, GitHub Actions                 |

## Getting started

### Prerequisites

- Node.js 20 or newer
- A MongoDB Atlas cluster (or a local MongoDB instance)

### Installation

```bash
git clone https://github.com/lamiakajal/kova-server.git
cd kova-server
npm install
cp .env.example .env
```

Fill in `.env` with your own values, then start the development server:

```bash
npm run dev
```

The API runs on `http://localhost:5000`. Check it with:

```bash
curl http://localhost:5000/api/v1/health
```

## Environment variables

Use placeholder values in `.env.example` and keep real secrets out of Git.

| Variable                                                               | Required | Description                               |
| ---------------------------------------------------------------------- | -------- | ----------------------------------------- |
| `NODE_ENV`                                                             | No       | `development`, `test` or `production`     |
| `PORT`                                                                 | No       | Port to listen on (default `5000`)        |
| `CLIENT_URL`                                                           | Yes      | Client origin allowed by CORS             |
| `MONGODB_URI`                                                          | Yes      | MongoDB connection string                 |
| `MONGODB_DB_NAME`                                                      | No       | Database name (default `kova`)            |
| `JWKS_URL`, `JWT_ISSUER`, `JWT_AUDIENCE`                               | Yes      | JWT verification settings                 |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`                           | Yes      | Stripe credentials (test mode)            |
| `GEMINI_API_KEY`, `GEMINI_MODEL`                                       | Yes      | Google Gemini key and optional model name |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Yes      | Cloudinary credentials for signed uploads |

## Scripts

| Script              | Description                       |
| ------------------- | --------------------------------- |
| `npm run dev`       | Start the server with hot reload  |
| `npm run build`     | Compile TypeScript to `dist/`     |
| `npm start`         | Run the compiled server           |
| `npm run lint`      | Lint the codebase                 |
| `npm run typecheck` | Type-check without emitting files |
| `npm run format`    | Format the codebase with Prettier |

## Project structure

```
src/
├── config/        Environment validation and database connection
├── middlewares/   Error handling and request guards
├── modules/       Feature modules (routes, controllers, services)
├── routes/        Central API router
├── utils/         Shared helpers
├── app.ts         Express application factory
└── server.ts      Process entry point
```

## API conventions

- Base path: `/api/v1`
- Successful responses: `{ "success": true, "data": ... }`
- Failed responses: `{ "success": false, "error": { "code", "message", "details" } }`

## API reference

All routes are prefixed with `/api/v1`.

| Method | Route                            | Access          | Description                                           |
| ------ | -------------------------------- | --------------- | ----------------------------------------------------- |
| GET    | `/health`                        | Public          | Service and database status                           |
| GET    | `/auth/me`                       | Authenticated   | The current account                                   |
| GET    | `/categories`                    | Public          | Active categories with live listing counts            |
| GET    | `/categories/:slug`              | Public          | A single category                                     |
| GET    | `/listings`                      | Public          | Search, filter, sort and paginate approved listings   |
| GET    | `/listings/featured`             | Public          | Featured approved listings                            |
| GET    | `/listings/:id`                  | Public          | Listing details with seller info, counts a view       |
| GET    | `/sellers/:id`                   | Public          | Public seller profile: rating, member since, count    |
| POST   | `/uploads/sign`                  | Authenticated   | Signed Cloudinary upload parameters                   |
| GET    | `/notifications`                 | Authenticated   | The current account's notifications                   |
| PATCH  | `/notifications/read-all`        | Authenticated   | Mark every notification as read                       |
| PATCH  | `/notifications/:id/read`        | Authenticated   | Mark one notification as read                         |
| POST   | `/seller-applications`           | User, Seller    | Apply to become a seller                              |
| GET    | `/seller-applications/me`        | User, Seller    | Latest application and its status                     |
| GET    | `/seller/listings`               | Approved seller | The seller's own listings                             |
| POST   | `/seller/listings`               | Approved seller | Create a listing (starts as pending)                  |
| GET    | `/seller/listings/:id`           | Approved seller | One of the seller's listings                          |
| PUT    | `/seller/listings/:id`           | Approved seller | Edit a listing (returns to pending review)            |
| DELETE | `/seller/listings/:id`           | Approved seller | Delete, or archive when orders exist                  |
| GET    | `/admin/seller-applications`     | Admin           | Review queue with status counts                       |
| PATCH  | `/admin/seller-applications/:id` | Admin           | Approve or reject an application                      |
| GET    | `/admin/listings`                | Admin           | All listings with search, filter, sort and `sellerId` |
| PATCH  | `/admin/listings/:id/status`     | Admin           | Approve or reject a listing                           |
| PATCH  | `/admin/listings/:id/featured`   | Admin           | Feature or unfeature a listing                        |
| POST   | `/orders/checkout`               | User, Seller    | Create an order and a Stripe Checkout session         |
| GET    | `/orders`                        | User, Seller    | Orders the account has placed                         |
| GET    | `/orders/:id`                    | Participants    | One order (buyer, its seller, or an admin)            |
| POST   | `/orders/:id/confirm`            | User, Seller    | Verify the payment with Stripe after checkout         |
| POST   | `/orders/:id/deliver`            | User, Seller    | Buyer confirms delivery                               |
| POST   | `/orders/:id/cancel`             | User, Seller    | Cancel an unpaid order                                |
| GET    | `/seller/orders`                 | Approved seller | Paid orders for the seller's listings                 |
| POST   | `/seller/orders/:id/ship`        | Approved seller | Mark an order as shipped                              |
| GET    | `/admin/orders`                  | Admin           | Orders with status, payment, date and text filters    |
| POST   | `/admin/orders/:id/refund`       | Admin           | Refund an order through Stripe                        |
| POST   | `/payments/webhook`              | Stripe          | Signed payment events                                 |
| POST   | `/reviews`                       | User, Seller    | Review a delivered order (once per order)             |
| GET    | `/reviews/mine`                  | User, Seller    | Reviews the account has written                       |
| GET    | `/reviews/seller/:id`            | Public          | A seller's reviews (reviewer names shortened)         |
| GET    | `/reviews/testimonials`          | Public          | Recent positive reviews for the home page             |
| GET    | `/admin/reviews`                 | Admin           | All reviews                                           |
| DELETE | `/admin/reviews/:id`             | Admin           | Remove an abusive review                              |
| GET    | `/wishlist`                      | User, Seller    | Saved listings                                        |
| GET    | `/wishlist/ids`                  | User, Seller    | Saved listing ids                                     |
| PUT    | `/wishlist/:listingId`           | User, Seller    | Save a listing                                        |
| DELETE | `/wishlist/:listingId`           | User, Seller    | Remove a saved listing                                |
| GET    | `/dashboard/buyer`               | User, Seller    | Buyer overview totals and recent activity             |
| GET    | `/dashboard/seller`              | Approved seller | Seller overview: totals and monthly trends            |
| GET    | `/dashboard/admin`               | Admin           | Platform overview built with aggregation pipelines    |
| GET    | `/admin/users`                   | Admin           | Accounts with search, role and ban filters            |
| GET    | `/admin/users/:id`               | Admin           | Account details with recent orders                    |
| PATCH  | `/admin/users/:id/ban`           | Admin           | Ban or restore an account                             |
| POST   | `/admin/users/:id/promote`       | Admin           | Make a user a seller                                  |
| GET    | `/admin/categories`              | Admin           | All categories with listing counts                    |
| POST   | `/admin/categories`              | Admin           | Create a category                                     |
| PUT    | `/admin/categories/:id`          | Admin           | Update a category                                     |
| DELETE | `/admin/categories/:id`          | Admin           | Delete a category with no listings                    |
| GET    | `/admin/transactions`            | Admin           | All payments with revenue totals                      |
| GET    | `/payments/mine`                 | User, Seller    | Own payment history (`as=buyer` or `as=seller`)       |
| POST   | `/concierge/chat`                | Public          | AI shopping assistant grounded in live listings       |
| POST   | `/contact`                       | Public          | Contact form (rate limited, honeypot protected)       |
| GET    | `/admin/messages`                | Admin           | Contact inbox with unread count                       |
| PATCH  | `/admin/messages/:id`            | Admin           | Mark a message as read or unread                      |

### Listing query parameters

| Parameter              | Description                                               |
| ---------------------- | --------------------------------------------------------- |
| `search`               | Words that must appear in the title or description        |
| `category`             | Category slug                                             |
| `minPrice`, `maxPrice` | Inclusive price range                                     |
| `condition`            | Comma separated: `new`, `like-new`, `used`, `refurbished` |
| `seller`               | A seller's id, used by the public seller profile          |
| `location`             | Partial, case-insensitive match                           |
| `sort`                 | `newest` (default), `price_asc`, `price_desc`, `popular`  |
| `page`, `limit`        | Pagination (`limit` defaults to 12, maximum 48)           |

Filtering, sorting and pagination run in MongoDB through an aggregation pipeline, never on the client.

## Payments

Checkout uses Stripe Checkout in test mode. The order amount is always read from the database, a Checkout Session
is created for it, and the order only becomes `paid` after the server verifies the session with Stripe, either
through the signed webhook or through `/orders/:id/confirm`. Duplicate payments are refunded automatically.

To receive webhooks locally, install the Stripe CLI and run:

```bash
stripe listen --forward-to localhost:5000/api/v1/payments/webhook
```

Copy the `whsec_...` value it prints into `STRIPE_WEBHOOK_SECRET`.

## AI concierge

`POST /api/v1/concierge/chat` powers the Kova Concierge. The browser never talks to the AI provider: the API key
lives only in server environment variables. The model is given two tools, `search_listings` and `list_categories`,
which run the same validated MongoDB queries as the public search. It only receives safe listing fields (title, price,
condition, location, category and a short description), and the chat shows listing cards taken straight from the
database, so recommendations cannot be invented. The endpoint is rate limited.

Set `GEMINI_API_KEY` and, optionally, `GEMINI_MODEL`.

## Roadmap

| Phase | Scope                                              | Status |
| ----- | -------------------------------------------------- | ------ |
| 0     | Repository, tooling and CI                         | Done   |
| 1     | Server foundation: errors, database, health check  | Done   |
| 2     | JWT verification and role-based middleware         | Done   |
| 3     | Categories and listings with search and pagination | Done   |
| 4     | Seller applications and approvals                  | Done   |
| 5     | Orders, Stripe checkout and webhooks               | Done   |
| 6     | Analytics, reviews, wishlist and notifications     | Done   |
| 7     | Gemini shopping concierge                          | Done   |
| 8     | Admin tools, polish and hardening                  | Done   |
| 9     | Contact inbox, receipts, SEO and accessibility     | Done   |
| 10    | Deployment (Render, Vercel, Atlas)                 | Done   |

## Testing status

- 89 automated tests run with `npm test` and pass
- Type check, lint and format checks pass in GitHub Actions on `main`
- Manually verified against the live production deployment: authentication and role access, Cloudinary signed uploads, admin and seller analytics, Stripe Checkout with the signed webhook (orders become `Confirmed` and `Paid`), and the Gemini concierge returning real listings

## Development approach

This project was planned and developed with the assistance of AI tools. Every change is
reviewed, tested and owned by the maintainer, and goes through the same pull request and CI
process as any other contribution.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md) first. To report a vulnerability, see
[SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).

## Author

**Lamia Kajal** · [GitHub](https://github.com/lamiakajal) · [LinkedIn](https://www.linkedin.com/in/lamiakajal) · [lamiakajal@gmail.com](mailto:lamiakajal@gmail.com)
