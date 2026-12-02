# Announcements Board REST API

REST API for an announcements board featuring JWT authentication, role-based access control, Cloudinary image uploads, and OpenAPI documentation.

## Overview

A pure JSON API without server-side HTML rendering, designed to serve frontend clients (React web apps, mobile applications, etc.) over HTTP.

- **Public Access:** Unauthenticated visitors can browse the paginated list of announcements and view individual listing details.
- **Authenticated Access:** Registered users can create new announcements and edit or delete only their own listings.
- **Authentication Flow:** JWT-based authentication using short-lived access tokens (`15 minutes`) and long-lived refresh tokens (`7 days`) with refresh token rotation.

## Tech Stack

| Technology                         | Description                                 |
| :--------------------------------- | :------------------------------------------ |
| **Node.js**                        | JavaScript runtime environment              |
| **Express 5**                      | Web framework                               |
| **Prisma 7**                       | Database ORM (PostgreSQL)                   |
| **Zod**                            | Request schema validation                   |
| **bcrypt**                         | Password hashing                            |
| **jsonwebtoken**                   | JWT generation and verification             |
| **@asteasolutions/zod-to-openapi** | OpenAPI specification generator             |
| **swagger-ui-express**             | Interactive Swagger UI documentation        |
| **dotenv**                         | Environment variable management             |
| **Helmet**                         | HTTP security headers                       |
| **CORS**                           | Cross-Origin Resource Sharing configuration |
| **express-rate-limit**             | Request rate limiting                       |
| **Pino**                           | Structured JSON logging                     |
| **Multer**                         | Multipart/form-data file handling           |
| **Cloudinary**                     | Cloud media storage                         |
| **Vitest & Supertest**             | Unit and integration testing                |

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Create the environment configuration file:

```bash
cp .env.example .env
```

3. Configure `.env` variables:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/announcements?schema=public
TEST_DATABASE_URL=postgresql://postgres:password@localhost:5432/announcements_test?schema=public
JWT_SECRET=your-secret-key-at-least-256-bits-long
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

4. Apply database migrations:

```bash
npm run prisma:migrate
```

5. Start the development server:

```bash
npm run dev
```

## Testing

Tests run against an isolated test database defined by `TEST_DATABASE_URL`.

1. Prepare the test database and apply migrations:

```bash
npm run db:migrate:test
```

2. Run unit and integration tests:

```bash
npm test
```

## API Endpoints

### Auth

| Method | Endpoint         | Description                                     | Auth |
| ------ | ---------------- | ----------------------------------------------- | ---- |
| POST   | `/auth/register` | Register a new user                             | No   |
| POST   | `/auth/login`    | Log in and receive tokens                       | No   |
| POST   | `/auth/refresh`  | Rotate refresh token and issue new access token | No   |
| POST   | `/auth/logout`   | Invalidate refresh token and log out            | Yes  |
| GET    | `/auth/me`       | Get current authenticated user profile          | Yes  |

### Announcements

| Method | Endpoint             | Description                                          | Auth |
| ------ | -------------------- | ---------------------------------------------------- | ---- |
| GET    | `/announcements`     | List announcements (paginated, searchable, sortable) | No   |
| GET    | `/announcements/:id` | Get announcement details                             | No   |
| POST   | `/announcements`     | Create a new announcement                            | Yes  |
| PATCH  | `/announcements/:id` | Partially update own announcement                    | Yes  |
| DELETE | `/announcements/:id` | Delete own announcement                              | Yes  |

## Request Parameters & Validation

### GET /announcements

| Parameter | Type  | Description                                |
| --------- | ----- | ------------------------------------------ |
| `search`  | query | Case-insensitive search by title           |
| `sort`    | query | Sort order: `newest` (default) or `oldest` |
| `page`    | query | Page number (> 0), 10 items per page       |

### POST /auth/register

| Field      | Validation Rules                       |
| ---------- | -------------------------------------- |
| `username` | string, required, 3–30 characters      |
| `email`    | email, required                        |
| `password` | string, required, minimum 6 characters |
| `name`     | string, required, minimum 2 characters |

### POST /announcements

| Field         | Validation Rules                                     |
| ------------- | ---------------------------------------------------- |
| `title`       | string, required, 5–50 characters                    |
| `description` | string, required, minimum 10 characters              |
| `price`       | number, required, greater than 0                     |
| `category`    | string, required (`sale`, `service`, `job`, `other`) |
| `image`       | file, optional                                       |

PATCH uses the same validation rules, except all fields are optional (at least one field must be provided).

## Project Structure

```
announcements-backend/
├── prisma/
│   ├── schema.prisma
│   ├── client.ts
│   └── migrations/
├── scripts/
│   └── migrate-test.ts
├── src/
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   └── announcements.controller.ts
│   ├── middleware/
│   │   ├── authenticate.ts
│   │   ├── upload.ts
│   │   └── validate.ts
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   └── announcements.routes.ts
│   ├── validators/
│   │   ├── auth.validator.ts
│   │   └── announcements.validator.ts
│   ├── logger.ts
│   └── openapi.ts
├── tests/
│   ├── helpers/
│   │   ├── auth.ts
│   │   └── db.ts
│   ├── announcements.mock.test.ts
│   ├── announcements.test.ts
│   ├── auth.test.ts
│   ├── sanity.test.ts
│   └── setup.ts
├── uploads/
├── app.ts
├── index.ts
├── .env.example
├── package.json
├── tsconfig.json
├── prisma.config.ts
├── vitest.config.ts
└── README.md
```

## Boilerplate Setup

Initial project configuration includes:

- `package.json` with core dependencies and scripts
- `tsconfig.json` with strict TypeScript compiler options
- `src/openapi.ts` with initialized OpenAPI registry and `bearerAuth` security scheme
- `prisma/client.ts` with Prisma Client configured via `@prisma/adapter-pg`
- `prisma.config.ts` with Prisma environment setup
- `.env.example` template for required environment variables

## Available Scripts

| Command                   | Description                                               |
| ------------------------- | --------------------------------------------------------- |
| `npm run dev`             | Start development server with hot reload (`node --watch`) |
| `npm start`               | Start production server                                   |
| `npm run prisma:migrate`  | Create and apply database migrations                      |
| `npm run prisma:generate` | Generate Prisma Client                                    |
| `npm run db:migrate:test` | Create test database and apply migrations                 |
| `npm test`                | Run test suite with Vitest                                |

## API Documentation

Interactive Swagger UI documentation is available at: http://localhost:3000/api-docs

## Prisma schema

The database consists of three models: `User`, `RefreshToken`, `Announcement`.

- `User` — `username` (unique), hashed `password`, `email` (unique), `name`, `createdAt`
- `RefreshToken` — `token` (unique), relation to `User`
- `Announcement` — `title`, `description`, `price`, `category`, `imageUrl`, relation to `User`, `createdAt`, `updatedAt`

## License

ISC
