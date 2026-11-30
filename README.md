# IBADAH Backend (`auth`, `user`, `quran`)

Modular monolith backend built with **Node.js, Express, TypeScript, and MongoDB (Mongoose)** following the `hestekaBackend` architecture.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in `MONGODB_URI`, JWT secrets, Cloudinary, Firebase Admin, and SMTP credentials.
3. **Seed Quran dataset (required for Quran endpoints):**
   Place your verified, licensed dataset at `src/data/quran-uthmani.json` (must contain 114 surahs and 6,236 ayahs matching canonical counts) and run:
   ```bash
   npm run seed:quran
   ```
4. **Run in development:**
   ```bash
   npm run dev
   ```
5. **Typecheck & Tests:**
   ```bash
   npm run typecheck
   npm test
   ```

## Folder Map

```text
src/
 ├─ config/       (index.ts, constants.ts)
 ├─ database/     (db.ts)
 ├─ helpers/      (CustomError.ts, globalErrorHandler.ts, cloudinary.ts, nodeMailer.ts)
 ├─ middleware/   (auth.middleware.ts, permission.middleware.ts, validateRequest.middleware.ts, rateLimiter.middleware.ts, multer.middleware.ts, sanitize.middleware.ts, notFound.ts)
 ├─ modules/
 │   ├─ auth/     (auth.route.ts, auth.controller.ts, auth.service.ts, auth.validation.ts)
 │   ├─ user/     (user.route.ts, user.controller.ts, user.service.ts, user.models.ts, user.interface.ts, user.validation.ts)
 │   └─ quran/    (quran.route.ts, quran.controller.ts, quran.service.ts, quran.models.ts, quran.interface.ts, quran.validation.ts)
 ├─ routes/       (index.api.ts)
 ├─ scripts/      (seedQuran.ts)
 ├─ tests/        (auth.test.ts, quranSeed.test.ts)
 ├─ types/        (index.d.ts)
 ├─ utils/        (apiResponse.ts, asyncHandler.ts, pagination.ts, firebase.ts, otpGenerator.ts, token.ts, cache.ts, smsProvider.ts, arabicNormalize.ts, ipUtils.ts)
 ├─ app.ts
 └─ server.ts
```

## Postman

Import the single master collection in the project root:
- `IBADAH API - Master Collection.postman_collection.json`

All variables (`domain`, `baseapi`, `accessToken`, `refreshToken`, `resetToken`, `userId`, `noteId`, `planId`) are stored directly in the collection. `login`, `social-login`, `refresh-token`, `verify-reset-otp`, `createNote`, and `createKhatamPlan` include test scripts that save tokens and IDs automatically.
