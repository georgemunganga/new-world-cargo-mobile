# Android domain verification

The included `.well-known/assetlinks.json` identifies Android package
`com.nwcargo.app` using the Play app signing SHA-256 fingerprint supplied by
the app owner on 4 November 2026.

Deploy it on the website serving `app.newworldcargo.com`. For a Vite website,
copy it to `public/.well-known/assetlinks.json` before building and deploying.
Preserve any existing valid associations if that website already has a file.

The final URL must return this JSON with HTTP 200 and `application/json`,
without a redirect or the website's HTML fallback:

https://app.newworldcargo.com/.well-known/assetlinks.json

Check that the deployed build includes the file and that catch-all rewrites
do not override this path. Publishing this file on the Laravel API domain
will not verify the app.newworldcargo.com domain.

After deployment, verify using an Android phone with the Play-signed app:

```text
adb shell pm verify-app-links --re-verify com.nwcargo.app
adb shell pm get-app-links com.nwcargo.app
```

Allow verification to complete and confirm the domain reports `verified`.
Then test a supported HTTPS app link. The corrected Android link configuration
in app.config.ts also needs to be included in the replacement app release.

Status: file generated locally; website deployment and live verification pending.
