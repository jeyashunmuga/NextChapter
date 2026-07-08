# Firebase Backend Setup

This folder contains Firebase project configuration and Firestore security rules.

## Files

- `firebase/firebase-config.js`: initializes Firebase app, Auth, and Firestore.
- `firebase/auth.js`: small authentication helper functions.
- `firebase/firestore.js`: reusable Firestore helper functions.
- `firestore.rules`: Cloud Firestore security rules.
- `firebase.json`: Firebase Hosting and Firestore rules configuration.
- `.firebaserc`: Firebase project alias.

## Why No Firebase Storage?

This project now uses Cloudinary for image uploads because Firebase Storage is not available in your current free-plan setup.

Images follow this flow:

```text
Browser -> Cloudinary -> image URL -> Cloud Firestore
```

## Deploy

From the project root:

```bash
cd D:\NextChapter\NextChapter
firebase deploy
```

This deploys Firestore rules and Firebase Hosting only.
