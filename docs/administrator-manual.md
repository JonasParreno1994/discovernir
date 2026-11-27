# Administrator and membership operations

Use the private NIR Tourism portal to review LGU applications. LGU offices apply and sign in at `/register` and manage their own tourism spots after approval. Provincial onboarding and enterprise approval are deferred. [LGU office applications](lgu-office-applications.md)

## First administrator

After migrations, enter the exact email address you will use on the login page, then run the trusted local CLI:

```powershell
$administratorEmail = Read-Host "Email address you will use to sign in"
php artisan nir:bootstrap-admin $administratorEmail --name="Your Name"
```

The email is stored exactly as supplied, apart from lowercasing. Any prefix such as `your-` remains part of the account's email; it is not removed automatically. Sign in with the complete address you entered, including that prefix if you used one.

The command prompts privately for a password and confirmation. Use at least 12 characters, mixed case, numbers and symbols. There is no default administrator or password. To explicitly promote an existing active account without changing its password:

```powershell
$administratorEmail = Read-Host "Existing account email address"
php artisan nir:bootstrap-admin $administratorEmail --existing
```

The CLI verifies the trusted administrator identity and creates an approved platform assignment with an audit event. Sign in at `/portal-nirtourism001` and select the platform organization on the dashboard. Settings / Security manages passwords and optional passkeys.

If login reports that the credentials do not match, first compare the complete login email with the address passed to the CLI. The `--existing` option promotes an account and preserves its password; it does not reset a forgotten password. Use the existing password reset flow when the email is correct and the password is unknown, with a configured mail transport for real delivery. Never send a password through chat.

## Administrator seeder

Set `NIR_ADMIN_EMAIL` in your private `.env` to the exact administrator email. For an existing active account, that is the only required setting: its password, name and existing office memberships remain unchanged. For a new account, also set `NIR_ADMIN_NAME` and `NIR_ADMIN_PASSWORD`, using the same password requirements as the CLI. The password is hashed before storage; there is no fallback password. Keep these settings out of version control and remove `NIR_ADMIN_PASSWORD` after initial creation.

```powershell
php artisan config:clear
php artisan db:seed --class=AdministratorSeeder
```

`php artisan db:seed` also runs this seeder when `NIR_ADMIN_EMAIL` is configured; otherwise it does not create an administrator. Explicitly running `AdministratorSeeder` without a valid email fails validation. Repeating the seeder preserves existing credentials, approval timestamps and audit history without duplicate users or memberships. Provisioning creates a verified identity and approved technical platform membership with an audit event, in a single transaction. The seeder does not create government offices or geographic data or reactivate suspended accounts or rejected/suspended memberships. An existing platform organization must be active and verified.

To deliberately replace an existing administrator password, set `NIR_ADMIN_RESET_PASSWORD=true` together with `NIR_ADMIN_PASSWORD` before running the seeder. A changed password revokes that account's existing sessions and remember token and records an audit event. Rerunning with the same password does not change its hash or revoke new sessions. Remove the password and turn off the reset setting after use.

Local development can explicitly set `NIR_ADMIN_ALLOW_LOCAL_PASSWORD=true` to allow passwords of at least 12 characters without the mixed-case, number and symbol requirements. This exception is rejected outside `APP_ENV=local` and applies only to this trusted seeder. The interactive administrator CLI and web password rules retain their existing requirements. Keep the exception off in deployed environments. Store all actual administrator credentials in the private `.env`; `.env.example` contains placeholders only.

Sign in at `/portal-nirtourism001` using the configured email and password, then select the platform organization.

## Phase 3 catalogs and moderation

The platform administrator manages **Catalog categories**. Attraction and enterprise catalogs appear after selecting an approved LGU office or enterprise membership. Platform administration does not grant operational editing rights over every office.

1. Import the reviewed official geographic registry, then onboard the actually authorized office and enterprise organizations. Verify/activate organizations and approve the appropriate memberships through the existing onboarding flow.
2. Configure active attraction and enterprise categories under **Catalog categories**. The trusted command php artisan db:seed --class=CatalogCategorySeeder can add six generic reference categories without destinations or businesses; it preserves existing category records.
3. Select the LGU office organization and open **Attraction catalog**. Create a draft with its category, location, provenance, operating status and available hours, fees, accessibility and amenities. Staff edit records they created; office administrators can edit their office's records.
4. Save before adding photos. Supply alt text, rights-holder credit, license/source and confirmation of publishing rights. Supported photos are JPEG/PNG/WebP, up to 5 MB and 5,000 pixels per side; at most ten photos per revision. Processed photos remain private until publication.
5. Confirm public display consent and submit. The draft locks. A different approved LGU administrator opens **Catalog moderation**, checks the information, source, fees, location, rights and any enterprise registration reference, records the evidence/reason, and approves or rejects. Anyone who created, edited or submitted the revision cannot approve it.
6. Enterprise owners select their enterprise organization, open **Enterprise catalog**, and supply a registration/verification reference for the LGU reviewer. The reference remains private. An LGU reviewer can review an enterprise submission in that LGU but cannot edit its private catalog or see unsubmitted enterprise changes.
7. Approved listings become available through the [public catalog API](catalog-api.md). Further edits create a separate draft; the previous approved version remains public until replacement approval. Rejection retains the earlier publication. Organization deactivation or loss of verification removes its public records immediately.
8. Use **Withdraw publication** for immediate public removal, with a reason. Republishing requires a new draft and independent review. **Archive listing and remove photos** removes catalog/public access and photo files while retaining revision/audit history; this action belongs to an office administrator or enterprise owner.

PHP GD is required for photo processing. Use at least 512 MB PHP memory, a 5 MB file-upload limit and an 8 MB post-body limit. These are configured locally and in the development Docker image. The local PHP installation also disables opcode caching to avoid the reproduced native startup failure after extension changes. Restart long-running development/web/worker processes to load these settings. If an interrupted request or storage failure leaves archived photos, inspect with php artisan nir:purge-catalog-media --dry-run and retry removal with php artisan nir:purge-catalog-media. This command processes archived listings only.

Source accuracy, legal publication authority and licensing are checked by the authorized office; the system does not infer them from geography or a platform role.

## Geography and onboarding

Import a reviewed official release using [the PSGC contract](psgc-import.md). The Geographic registry screen separates imported cities/municipalities from participating LGU offices. Zero coverage is shown truthfully before import.

LGU Tourism officers can now apply from the landing page, choose their official province and city/municipality, and track the request under **My LGU applications**. A verified email grants no office access. An authorized NIR `regional_admin` reviews the application under **LGU office applications**, independently confirms office authority, and records approval/rejection with a reason. Approval creates/reuses one LGU office; an existing-office claimant receives staff access. See [the application guide](lgu-office-applications.md). The seeded technical administrator needs an explicit regional membership to use this queue.

Use Organizations to create the actual authorized organization, choose its type/geographic assignment, and record verification and participation. A pending or inactive organization gives no management access. Type and location cannot be reassigned through the web. The technical platform organization is managed through the CLI.

Assign an existing account, or open Members and invitations to invite a new one. Platform administrators may assign roles compatible with the organization type. LGU administrators can manage only their office's staff; enterprise owners can manage only their enterprise's staff. Neither can grant themselves or anyone else administrator/owner roles. Regional and provincial reporting relationships confer no cross-LGU editing rights.

## Invitation and approval

1. Invite an email address with an allowed role. The invitation expires after seven days. Reissuing invalidates its previous token; outstanding invitations may be revoked.
2. The recipient registers/signs in with the invited email, verifies it, and opens the invitation. An authenticated different email receives no invitation details.
3. Acceptance creates a pending membership. An authorized administrator reviews it and changes its status to approved.
4. The member explicitly switches to that approved organization. Management access follows the approved role and organization scope.

Configure the existing Laravel mail transport and run the queue worker for real delivery. Notification jobs are encrypted and sent after transaction commit. The development log mailer is not real delivery and may write invitation URLs into private development logs; protect those logs. No external mail service or live recipient was configured or contacted during implementation.

Suspending/rejecting a membership prevents future context resolution. Changing a membership revokes that account's sessions. Organization deactivation/unverification immediately removes its memberships from eligible choices. Users with multiple approved memberships switch explicitly; context changes rotate the session.

## Accounts and audit

Platform Accounts supports active/suspended status with a structured reason. Suspension revokes sessions, clears the remember token, and blocks new authentication, including passkeys. Restoring the account does not automatically approve a suspended membership.

Administrators cannot suspend themselves, modify their own membership, or delete their account while holding an approved platform assignment. Provision another administrator and have them remove the assignment first. Forgotten passwords use the existing password reset flow with a configured mail transport.

Audit history is available only in the platform portal and has no update/delete web endpoints. It records access administration and authentication events without passwords, invitation tokens, TOTP secrets or recovery codes. Production database access/retention controls still require deployment hardening.

## Verification and scope

The application includes session/CSRF authentication, email verification, throttling, protected management routes, permission-aware navigation, tourism catalogs and governed arrival reporting. An account without approved membership has public account access only. Platform administration does not grant access to LGU operational records. Regional/provincial analysts require explicit unexpired reporting grants; explicitly assigned government administrator roles can review submissions and report within their assigned geographic authority. Provincial administrators have no independent-city review authority. No statistics or participating agencies are invented.

## Phase 4 arrival workflow

Select an approved LGU/enterprise membership and open Tourism arrivals. Register evidence in Sources and dictionary, then record a count or open Bulk imports. Download the Excel-compatible CSV template; export native Excel workbooks as CSV UTF-8. A preview writes no observations. Correct every validation error before committing and submitting the file.

An independent LGU administrator or government reviewer within the assigned scope uses Arrival review to check evidence, definitions, coverage and flags. Creators and submitters cannot approve their own observations. Approved figures enter authorized reports. Government reviewers cannot edit/correct/void the LGU's source values. Unique visitors and overnight guests never receive additive totals; other units remain separate.

Use a correction to replace a count with new evidence. The old approved value stays active until the correction is approved. Withdrawal and whole-import reversal retain audit history. LGU admins manage time-limited analyst access in Reporting grants; a geographic relationship alone never grants access, including for independent cities.

See [the arrival governance guide](arrivals-data-governance.md) for the dictionary, exact CSV contract, reconciliation rules, report caveats and permissions. Pilot-office agreement and actual approved datasets are required before official reporting.
