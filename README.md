# NextChapter

**Tagline:** Giving Books a Second Chapter.

NextChapter is a college-exclusive second-hand academic book marketplace built with HTML, CSS, Vanilla JavaScript, Firebase, and Cloudinary.

## Services Used

- Firebase Authentication: login and signup.
- Cloud Firestore: users, books, requests, chats, messages, and ratings.
- Firebase Hosting: static website deployment.
- Cloudinary free tier: profile and book image uploads.

Firebase Storage is not used because your Firebase project is on the free plan and Storage requires setup that may ask for billing.

## Setup

1. Create a Firebase project.
2. Enable Authentication with Email/Password.
3. Create a Cloud Firestore database.
4. Copy Firebase web app config into:

```text
frontend/js/firebase-config.js
backend/firebase/firebase-config.js
```

5. Replace the project id in:

```text
backend/.firebaserc
```

6. Create a Cloudinary account.
7. In Cloudinary, create an unsigned upload preset.
8. Add Cloudinary values in:

```text
frontend/js/cloudinary-config.js
```

9. Deploy Firebase Firestore rules and Hosting:

```bash
cd D:\NextChapter\NextChapter
firebase deploy
```

## Local Testing

```bash
cd D:\NextChapter\NextChapter
python -m http.server 5500
```

Open:

```text
http://localhost:5500/frontend/index.html
```

## Interview Notes

- Images are uploaded to Cloudinary.
- Cloudinary returns an image URL.
- That URL is stored in Cloud Firestore.
- Firebase Authentication protects app access.
- Firestore stores all marketplace data.
- Firebase Hosting serves the frontend.
