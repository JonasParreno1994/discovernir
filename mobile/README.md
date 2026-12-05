# Discover NIR mobile app

Android app for tourists and tourism enterprises, built with Expo (React Native, SDK 58) and TypeScript. Admin and LGU work stays on the web app.

The app reads the anonymous [public catalog API](../docs/catalog-api.md) for attractions, stays and services. The native tourist and enterprise screens use the same Laravel accounts, validation, and organization permissions as the website.

This folder is its own pnpm project (`pnpm-workspace.yaml` here), separate from the Laravel/Vite root. The root lint, format and Docker build ignore it.

## One-time setup

1. **pnpm on your PATH.** Expo's CLI calls `pnpm` directly. In PowerShell **as Administrator**, run:

    ```powershell
    corepack enable pnpm
    ```

2. **Expo Go on your Android phone.** Install it from the Play Store. You do not need Android Studio to start.
3. **Install packages:**

    ```powershell
    cd mobile
    corepack pnpm install
    ```

4. **Point the app at your server.** Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`:
    - **Phone on the same Wi-Fi:** `http://<your PC's IPv4>:8002`. Find the IPv4 address with `ipconfig` (Wireless LAN adapter).
    - **Android emulator:** `http://10.0.2.2:8001`.

    Values starting with `EXPO_PUBLIC_` are bundled into the app, so put only public addresses there, never secrets.

## Run it on your phone

You need three terminals.

1. **Laravel:** from the repository root, run `composer dev` as usual. It listens only on 127.0.0.1:8001, which the phone cannot reach.
2. **A second Laravel server the phone can reach:** from the repository root, run:

    ```powershell
    php artisan serve --host=0.0.0.0 --port=8002
    ```

    Run `php artisan migrate` once from the repository root to prepare mobile sessions. Run `. .\.local\activate.ps1` first if your default PHP is too old. When Windows Firewall asks, allow **Private networks** only. The server uses the same database as `composer dev`. Stop it when you're done, because anyone on your Wi-Fi can reach it.
3. **The app:**

    ```powershell
    cd mobile
    corepack pnpm start
    ```

    Scan the QR code with Expo Go. When you save a file, the phone reloads.

**Using an emulator instead:** install Android Studio, create a virtual device in Device Manager, start it, then press `a` in the Expo terminal. The emulator reaches `composer dev` directly at `10.0.2.2:8001`, so you can skip the second Laravel server.

You only see listings that LGU reviewers have **approved**. An empty list usually means nothing is approved yet.

## Use Tourist Account

Open the **Profile** tab. Create an account with two different ID documents, or sign in with an existing tourist account. Verify your email to unlock your tourist QR code. In your account you can update your origin and preferences, manage trips and companions, and see or cancel reservations. Signing out returns you to Home.

If local Laravel uses `MAIL_MAILER=log`, verification and password reset emails appear in the Laravel logs. To reset your password inside the app, paste the full link from the reset email into the **Reset Password** screen.

## Use Tourism Enterprise

Open **Profile → Tourism Enterprise**. If you are signed in as a tourist, open the Profile menu to find it. Sign in with your enterprise credentials or register an establishment for LGU review. The application screen shows review history and lets you submit requested corrections. Verify your email to open an eligible workspace.

In the workspace, use **Guest register** to scan a tourist’s travel pass or enter its code manually. Workspace permissions determine who can manage rooms, services, reservations, the public profile and photos, or submit property listings for LGU review. The app asks for camera access only when you tap **Scan travel pass**.

## Checks

```powershell
corepack pnpm lint
corepack pnpm types:check
corepack pnpm doctor
```

Always add Expo packages with `npx expo install <package>` so you get versions that match SDK 58. Packages with their own native code do not run in Expo Go and need a development build (`npx eas-cli@latest build --profile development`).

## Build an installable APK and publish to the Play Store

Builds run in Expo's cloud (EAS), so you don't need Android Studio or Java. You need a free account at expo.dev.

```powershell
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview      # APK for testers
npx eas-cli@latest build --platform android --profile production   # AAB for the Play Store
```

- Before the first build, set `EXPO_PUBLIC_API_URL` to your **HTTPS** production domain. Release builds block plain `http://`.
- Check that `android.package` in `app.json` (currently `ph.discovernir.app`) is the ID you want. You can't change it after the first Play Store upload.
- Publishing on Google Play needs a Google Play Console developer account, which has a one-time fee.

## Project layout

- `src/app/`: screens. Every file is a route (Expo Router), and `_layout.tsx` sets up navigation.
  - `(tabs)/`: Home feed, Explore, Travel Pass, Places, and Profile.
  - `listing/[kind]/[slug].tsx`: listing detail with photos, hours, fees, facilities, contact, and reservation requests where available.
  - `tourist/`: tourist registration, sign-in, and password recovery.
  - `enterprise.tsx` and `enterprise/`: enterprise registration, applications, and workspaces.
- `src/lib/api.ts`: typed client for the public catalog API.
- `src/lib/tourist-api.ts` and `src/lib/tourist-session.tsx`: tourist API client and device session storage.
- `src/lib/enterprise-api.ts` and `src/lib/enterprise-session.tsx`: enterprise API client and device session storage.
- `src/lib/use-listings.ts`: paging and search state.
- `src/lib/theme.ts`: brand colors for light and dark mode.
- `src/components/`: shared UI.
