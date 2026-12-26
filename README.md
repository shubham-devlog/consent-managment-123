# 💧 AquaStore — Water Bottle E-Commerce

A clean, full-stack e-commerce web app for booking/buying water bottles.

---

## Tech Stack

| Layer    | Technology          |
|----------|---------------------|
| Frontend | React 18 + React Router |
| Backend  | Node.js + Express   |
| Database | MongoDB + Mongoose  |
| Auth     | JWT + bcrypt        |

---

## Project Structure

```
aquastore/
├── backend/
│   ├── models/         # Mongoose models (Product, Order, User)
│   ├── routes/         # API routes (products, orders, auth)
│   ├── middleware/     # JWT auth middleware
│   ├── server.js       # Express entry point
│   ├── seed.js         # Sample data seeder
│   └── .env.example    # Environment variable template
│
└── frontend/
    └── src/
        ├── context/    # CartContext, AuthContext
        ├── components/ # Navbar, ProductCard, Toast
        ├── pages/      # Home, Products, Cart, Login, Contact
        └── App.js      # Router setup
```

---

## Setup & Run

### 1. Prerequisites
- Node.js 18+
- MongoDB running locally (or MongoDB Atlas URI)

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # Edit MONGO_URI and JWT_SECRET
node seed.js                # Seed sample products + admin user
npm run dev                 # Starts on http://localhost:5000
```

### 3. Frontend

```bash
cd frontend
npm install
npm start                   # Starts on http://localhost:3000
```

> The frontend proxies `/api/*` to `localhost:5000` automatically (via `"proxy"` in package.json).

---

## Pages

| Page      | Route       | Description                        |
|-----------|-------------|-------------------------------------|
| Home      | `/`         | Hero + features + featured products |
| Products  | `/products` | All bottles with Add to Cart        |
| Cart      | `/cart`     | Manage items + place order          |
| Login     | `/login`    | Register / Sign In                  |
| Contact   | `/contact`  | Contact form + info                 |

---

## Admin API

Login as admin first to get a JWT token:

```bash
# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@aquastore.in","password":"admin123"}'
```

Use the returned `token` in admin requests:

```bash
# Add product
curl -X POST http://localhost:5000/api/products \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Mountain Flask",
    "description": "Rugged and reliable.",
    "price": 499,
    "capacity": "750ml",
    "image": "https://..."
  }'

# Update product
curl -X PUT http://localhost:5000/api/products/:id \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"price": 449}'

# Delete product
curl -X DELETE http://localhost:5000/api/products/:id \
  -H "Authorization: Bearer TOKEN"
```

---

## Public API

```
GET    /api/products          → All products
GET    /api/products/:id      → Single product
POST   /api/orders            → Place order
POST   /api/auth/register     → Register user
POST   /api/auth/login        → Login
```

---

## Digital Anumati webhooks

Register `https://YOUR-BACKEND/api/webhooks/digital-anumati` in Digital Anumati.
The endpoint accepts `consent.created`, `consent.withdrawn`,
`consent.expiry.reminder`, `consent.expired`, `consent.granted`, and
`data.deleted`. Every DA `dispatchId` is stored once, making retries idempotent.

Copy `backend/.env.example` to `backend/.env` and set `DA_WEBHOOK_SECRET` to the
secret configured in DA. DA sends its SHA-256 hash in `X-DA-Signature`. If the
secret is not set, the endpoint rejects every request with 401; login and
register still work. Set `DA_SERVER_API_BASE_URL` and `DA_SERVER_API_TOKEN` (the
`da_sk_...` application secret key) to enable the `consent.created` lookup at
`GET /api/v1/server/consent/:referenceId`. Without the token it is skipped.
The supplied public consent-config URL is not a server API URL, so it cannot be
used for that lookup.

## Digital Anumati consent check

Login and register verify consent on the server. Set `DA_API_KEY`,
`DA_LOGIN_PURPOSE_ID` and `DA_REGISTER_PURPOSE_ID` in the backend environment;
`DA_SERVER_API_BASE_URL` defaults to UAT. If a needed value is missing, the route returns 503. Never put the key in React code.
Run the tests with `npm test` in `backend`.

## Features

- ✅ Product listing with image, name, capacity, price
- ✅ Add to cart, update quantity, remove items
- ✅ Persistent cart (localStorage)
- ✅ Checkout with name, phone, address validation
- ✅ Order placement stored in MongoDB
- ✅ JWT-based auth (register/login)
- ✅ Admin-protected product CRUD API
- ✅ Toast notifications
- ✅ Free delivery threshold (₹499+)
- ✅ Mobile-responsive design

---

## Default Admin

After running `node seed.js`:

- Email: `admin@aquastore.in`
- Password: `admin123`
