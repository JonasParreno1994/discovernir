# LGU Tourism office applications

## LGU registration and sign-in

1. Select **Register your LGU Tourism office** on the landing page to open `/register`.
2. Select the province and LGU from the official NIR registry. The form displays the LGU's PSGC code as its ID. Enter the four-digit ZIP code, the authorized tourism personnel’s name, email, and password. Upload an ID as JPG, PNG, or PDF up to 5 MB.
3. Submit the application. NIR Tourism approval activates the account. Registration leaves the applicant signed out and sends no verification email.
4. Use **LGU sign in** on the same page after approval. The dashboard automatically opens the approved LGU workspace. **Tourism spots** lets the office manage its own attraction records, including beaches and waterfalls.

An applicant who signs in with the correct credentials before approval sees the application’s pending or rejected status. A rejected applicant can contact NIR Tourism for details. Approved users can view their own application history after sign-in.

## NIR Tourism review

Use `/portal-nirtourism001` to sign in with an existing administrator identity that has an approved NIR regional administrator assignment. The account opens the NIR Tourism workspace. A technical platform administrator can also use the private login and needs a NIR regional assignment to review applications.

1. Open **LGU office applications** and choose an application.
2. Download the ID and confirm the applicant’s authority through official LGU contacts. The review page also identifies applications submitted before ID uploads were introduced.
3. Record the checks and reason, confirm authority, and choose **Approve application** or **Reject application**.

Approval creates or reuses the LGU office and grants its first approved administrator assignment. If an approved administrator already serves the office, approval grants the applicant staff access. Existing inactive offices and prior assignments require a separate administrative decision. Regional review is scoped to the authorized region, including independent cities.

Provincial account onboarding and tourism enterprise approval are deferred in the current portals.

## Setup

```powershell
php artisan migrate
php artisan db:seed --class=CatalogCategorySeeder
php artisan nir:provision-nir-tourism your-admin@example.com 1800000000
corepack pnpm build
```

The NIR provisioning command uses an existing active, verified platform administrator. It grants the regional assignment with the existing credentials. The official NIR geography must be imported before registration and regional provisioning are available.

Verification IDs are stored in `storage/app/lgu-verification`. Persist and back up that directory privately with the application database. The download checks the reviewer’s role and LGU scope on every request. Account deletion removes the application and its private upload while preserving audit history.
