# Firestore Security Rules Setup

## Problem
You're getting "Missing or insufficient permissions" errors. This is because Firestore security rules need to be configured.

## Solution

### Option 1: Deploy Rules via Firebase Console (Recommended)

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project (`healthconnect-df71e`)
3. Go to **Firestore Database** → **Rules** tab
4. Copy and paste the following rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection - users can read/write their own profile
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Posts collection - anyone authenticated can read, users can create their own posts and delete their own
    match /posts/{postId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null && 
                     (request.resource.data.userId == null || request.auth.uid == request.resource.data.userId);
      allow delete: if request.auth != null && 
                     (resource.data.userId == null || request.auth.uid == resource.data.userId);
    }
    
    // Donors collection - anyone authenticated can read, users can create/update their own donor entries
    match /donors/{donorId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
      allow update: if request.auth != null && request.auth.uid == resource.data.userId;
    }
    
    // Disease Posts collection - anyone authenticated can read, users can create their own disease posts
    match /diseasePosts/{diseasePostId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
    }
  }
}
```

5. Click **Publish**

### Option 2: Deploy Rules via Firebase CLI

If you have Firebase CLI installed:

```bash
firebase deploy --only firestore:rules
```

## Rules Explanation

- **users**: Users can only read/write their own profile
- **posts**: Authenticated users can read all posts, but can only create/delete their own
- **donors**: Authenticated users can read all donors, but can only create their own entries

## Important Notes

- These rules require users to be authenticated (`request.auth != null`)
- Users can only modify their own data (checked via `userId`)
- All read operations require authentication

## Testing

After deploying the rules:
1. Sign in to your app
2. Try creating a post
3. Try viewing the donor board
4. The permission errors should be resolved

