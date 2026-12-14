# Accounts setup (Supabase)

The app runs in "this phone only" mode until these steps are done. Once the two keys are in `.env`, it shows the sign-in screen.

## 1. Project

1. Create a project at supabase.com (free plan). Name: `arca`.
2. In **SQL Editor**, run `supabase/migrations/0001_init.sql`.
3. In **Project Settings > API**, copy the Project URL and the publishable (anon) key into `.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=<publishable key>
```

The publishable key is safe in the app. Row level security limits every user to their own rows.

## 2. Redirect URLs

**Authentication > URL Configuration > Redirect URLs**, add:

- `arca://**` (real app builds)
- `exp://**` (Expo Go while testing)

## 3. Email and password

On by default. For testing, you can turn off **Confirm email** under Authentication > Providers > Email so new accounts sign in right away. Turn it back on before launch.

## 4. Sign in with Apple

**Authentication > Providers > Apple**: enable, and under Client IDs add:

- `com.aidanjaghab.arca`
- `host.exp.Exponent` (lets it work inside Expo Go)

Native iPhone sign-in needs no secret key. A real build also needs the Sign in with Apple capability on the App ID in the Apple Developer account ($99 a year), which EAS Build sets up from `app.json`.

## 5. Google

1. In Google Cloud Console, create an OAuth client ID of type **Web application**.
2. Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
3. Paste the client ID and secret into **Authentication > Providers > Google**.

## How sync works

- Workouts save on the phone first, so logging works without signal.
- When signed in, changes upload about a second later. Anything that fails retries on the next change.
- On first sign-in, workouts already on the phone upload to the account.
- Signing out clears the phone. Deleting the account removes it and every workout from the server.
