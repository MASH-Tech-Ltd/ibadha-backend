# IBADAH Backend — API Documentation

- **Base URL:** `http://localhost:5000/api/v1`
- **Auth Header:** `Authorization: Bearer <accessToken>`
- **Success Envelope:** `{ "success": true, "message": "...", "data": ..., "meta"?: { "page", "limit", "total", "totalPages", "hasNext" } }`
- **Error Envelope:** `{ "success": false, "message": "...", "errorCode": "...", "errors"?: [{ "field", "message" }] }`

---

## Health

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/ping` | Public | Server health check |

---

## Auth (`/api/v1/auth`)

| Method | Path | Access | Body / Params |
|---|---|---|---|
| `POST` | `/register` | Public | `fullName`, `email`, `phone`, `password`, `confirmPassword`, `acceptTerms: true` |
| `POST` | `/login` | Public | `identifier` (email or phone), `password`, `rememberMe` |
| `POST` | `/social-login` | Public | `idToken` (Firebase), `fullName?` (Apple first-time) |
| `POST` | `/refresh-token` | Public | `refreshToken` |
| `POST` | `/forgot-password` | Public | `email` |
| `POST` | `/verify-reset-otp` | Public | `email`, `otp` -> returns `{ resetToken }` |
| `POST` | `/reset-password/:token` | Public | `:token` param + `newPassword`, `confirmPassword` |
| `POST` | `/change-password` | User, Admin | `currentPassword`, `newPassword`, `confirmPassword` |
| `POST` | `/logout` | User, Admin | `refreshToken?`, `all?` (or `?all=true`) |
| `DELETE` | `/account-delete/:id` | User, Admin | `:id` param (7-day TTL; User requires `password?`/`idToken?`; Admin needs no body) |

---

## User (`/api/v1/user`)

All routes require `Authorization: Bearer <accessToken>`.

| Method | Path | Access | Body / Query |
|---|---|---|---|
| `GET` | `/admin/all` | **Admin Only** | `?q=&role=user\|admin&status=active\|suspended\|banned&page=1&limit=20` |
| `GET` | `/me` | User, Admin | Own profile + embedded `settings` |
| `PATCH` | `/me` | User, Admin | `fullName?`, `bio?`, `country?`, `language?`, `gender?`, `avatar` (file), `removeAvatar?`, `location?`, `fcmToken?`, `settings?` |
| `GET` | `/search` | User, Admin | `?q=&page=1&limit=20` |
| `GET` | `/:userId` | User, Admin | Public profile (respects `hideRank`, `hideLocation`, `profileVisibility`) |
| `PATCH` | `/:userId` | User, Admin | Update profile by `:userId` (User: own ID only; Admin: any ID) |
| `PATCH` | `/:userId/status` | **Admin Only** | `status`: `"active" \| "suspended" \| "banned"` |
| `DELETE` | `/:userId` | **Admin Only** | Soft-delete user by `:userId` (7-day TTL) |
| `POST` | `/:userId/follow` | User, Admin | Follow user |
| `DELETE` | `/:userId/follow` | User, Admin | Unfollow user |
| `GET` | `/:userId/followers` | User, Admin | `?page=1&limit=20` |
| `GET` | `/:userId/following` | User, Admin | `?page=1&limit=20` |

---

## Quran (`/api/v1/quran`)

| Method | Path | Access | Body / Query |
|---|---|---|---|
| `GET` | `/surahs` | Public | `?revelationType=makki\|madani&page=1&limit=114` |
| `GET` | `/surahs/:surahNumber/ayahs` | Public | Returns `{ surah, ayahs }`; `?translation=&tafsir=&transliteration=false&page=1&limit=20` |
| `GET` | `/ayahs/:ayahKey` | Public | `ayahKey` (e.g. `2:255`), `?translation=&tafsir=` |
| `GET` | `/juz` | Public | List 30 Juzs |
| `GET` | `/juz/:juzNumber/ayahs` | Public | `juzNumber` (1..30), `?translation=&page=1&limit=20` |
| `GET` | `/pages/:pageNumber` | Public | `pageNumber` (1..604), `?translation=` |
| `GET` | `/meta` | Public | Combined `{ categories, translations, tafsirs, datasetVersion }` |
| `GET` | `/search` | Public | `?q=&translationId=&page=1&limit=20` |
| `GET` | `/overview` | User, Admin | Continue reading + recent reads + categories |
| `POST` | `/bookmarks` | User, Admin | `ayahKey`, `tags?` |
| `GET` | `/bookmarks` | User, Admin | `?tag=&page=1&limit=20` |
| `DELETE` | `/bookmarks/:ayahKey` | User, Admin | Remove bookmark |
| `POST` | `/notes` | User, Admin | `ayahKey`, `title?`, `body`, `tags?` |
| `GET` | `/notes` | User, Admin | Returns `{ notes, tags }`; `?tag=&page=1&limit=20` |
| `PATCH` | `/notes/:noteId` | User, Admin | `title?`, `body?`, `tags?` |
| `DELETE` | `/notes/:noteId` | User, Admin | Delete note |
| `GET` | `/progress` | User, Admin | Reading progress & recent reads |
| `PATCH` | `/progress` | User, Admin | `ayahKey` OR `{ surahNumber, fromAyah, toAyah }` |
| `POST` | `/khatam` | User, Admin | `title`, `dailyTargetAyahs`, `reminderTime?`, `targetEndDate?` |
| `GET` | `/khatam` | User, Admin | List Khatam plans |
| `PATCH` | `/khatam/:planId` | User, Admin | `title?`, `dailyTargetAyahs?`, `completedAyahs?`, `reminderTime?`, `isActive?` |
| `DELETE` | `/khatam/:planId` | User, Admin | Delete Khatam plan |
| `PATCH` | `/admin/ayahs/:ayahKey` | **Admin Only** | `textUthmani?`, `translationId?`, `translationText?`, `reason` |
