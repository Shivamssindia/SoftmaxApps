# Softmax App Store (`apps.softmax.in`) — Developer & Admin Schema Guide

## 1. Environment Configuration
Copy `.env.example` to `.env.local` and fill in your credentials:
- `NEXT_PUBLIC_FIREBASE_*`: Web app keys from your project console.
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`: Web OAuth 2.0 Client ID (required for Google One Tap). Add your domain (`http://localhost:3000` and `https://apps.softmax.in`) to **Authorized JavaScript origins**.
- `GOOGLE_DRIVE_API_KEY`: Optional server-side key for direct Drive v3 `alt=media` streaming.
- `FIREBASE_SERVICE_ACCOUNT_JSON` (or `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`): Required on the server for sending Admin FCM push notifications (`/api/admin/send-fcm`).

## 2. Cloud Database Collections (Ready for Flutter Admin & Android Store Apps)

### `apps/{appId}`
- `slug` (string)
- `name` (string)
- `tagline` (string)
- `description` (string)
- `publisherTier`: `"softmax"` (Green Verified Badge) | `"client"` (Blue Tick Badge)
- `publisherName` (string, e.g. `"Softmax"` or client company name)
- `developerCredit` (string)
- `category` (string)
- `platforms` (array of `"android" | "desktop" | "ios" | "web" | "other"`) — query `array-contains: "android"` in the dedicated Android Store mobile app!
- `iconUrl` (optional string)
- `iconGradient` (string, e.g. `"from-emerald-400 via-teal-500 to-cyan-600"`)
- `iconText` (string, 2 chars)
- `rating` (number), `reviewCount` (number), `downloadCount` (number)
- `featured` (boolean), `trending` (boolean), `isNew` (boolean)
- `permissions` (array of strings)
- `privacyHighlights` (array of strings)
- `tags` (array of strings)
- `screenshots` (array of `{ title, subtitle, gradient, imageUrl? }`)
- `changelog` (array of `{ version, date, notes[] }`)
- `artifacts` (array of `{ id, platform, osLabel, fileType, version, versionCode, packageName?, sizeLabel, sha256, driveFileId?, downloadUrl, minRequirements, updatedAt }`)
- `status`: `"published" | "beta" | "archived"`
- `updatedAt` (ISO string), `createdAt` (ISO string)

### `apps/{appId}/reviews/{reviewId}`
- `appId`, `userId`, `userName`, `userPhoto`, `rating`, `comment`, `platformUsed`, `createdAt`

### `users/{uid}`
- `uid`, `email`, `displayName`, `photoURL`, `savedAppIds`, `recentDownloads`, `role` (`"user" | "admin"`), `lastLoginAt`
- `fcmToken` (string) and/or `fcmTokens` (string array) — stored by mobile/web clients so admins can send targeted or broadcast FCM push notifications.

### `fcm_logs/{logId}`
- `adminUid`, `adminEmail`, `mode` (`"selected" | "all"`), `title`, `body`, `appSlug?`, `targetUserCount`, `sentCount`, `failedCount`, `createdAt`

## 3. Recommended Security Rules
```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /apps/{appId} {
      allow read: if resource.data.status != 'archived' ||
        (request.auth != null &&
          get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
      allow write: if request.auth != null &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';

      match /reviews/{reviewId} {
        allow read: if true;
        allow create: if request.auth != null &&
          reviewId == request.auth.uid &&
          request.resource.data.userId == request.auth.uid;
        allow update, delete: if request.auth != null &&
          (reviewId == request.auth.uid || resource.data.userId == request.auth.uid);
      }

      match /installs/{uid} {
        allow read: if request.auth != null &&
          (request.auth.uid == uid ||
            get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
        allow create, update: if request.auth != null &&
          request.auth.uid == uid &&
          request.resource.data.userId == request.auth.uid;
      }
    }

    match /installs/{installId} {
      allow read: if request.auth != null &&
        (resource.data.userId == request.auth.uid ||
          get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
      allow create, update: if request.auth != null &&
        request.resource.data.userId == request.auth.uid;
    }

    match /users/{uid} {
      allow read: if request.auth != null &&
        (request.auth.uid == uid ||
          get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
      allow create: if request.auth != null && request.auth.uid == uid;
      allow update: if request.auth != null &&
        ((request.auth.uid == uid &&
            request.resource.data.get('role', 'user') == resource.data.get('role', 'user')) ||
          get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
    }

    match /fcm_logs/{logId} {
      allow read: if request.auth != null &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
      allow write: if false;
    }
  }
}
```
