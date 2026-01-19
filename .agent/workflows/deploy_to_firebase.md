---
description: Deploy the application to Firebase Hosting
---

1.  **Login to Firebase** (One time only):
    If you haven't logged in recently, run:
    ```bash
    npx -p firebase-tools firebase login
    ```
    Follow the browser prompts to authorize.

2.  **Build the Project**:
    This compiles your latest code into the `dist` folder.
    ```bash
    npm run build
    ```

3.  **Deploy**:
    This uploads the `dist` folder to Firebase.
    ```bash
    npx -p firebase-tools firebase deploy --only hosting
    ```

**Note**: Since I have already created `firebase.json` and `.firebaserc` linked to `bank-roster-app`, you don't need to configure anything else!
