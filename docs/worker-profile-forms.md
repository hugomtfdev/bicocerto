# Worker profile forms

Worker registration and editing use the same API on web and Android. Registration gathers contact and work details after authentication, so an email confirmation can be completed without retyping those details. The account intent is a navigation hint. The backend still establishes the role from the profile tables. Older worker profiles open with their saved name, phone, city, categories and presentation.

## Setup

1. Use a local Supabase project or staging project. On a new database, apply the base SQL in the [data model](DER.md) and the WhatsApp preference migration.
2. Run [20261129_worker_profile_forms.sql](../backend/migrations/20261129_worker_profile_forms.sql) once in Supabase SQL Editor. Run it before deploying the new backend. It adds private worker drafts, the media table, a private Storage bucket, a profile revision and a service-area preference. The defaults are revision zero and city-wide coverage.
3. Install the existing lockfiles with `npm ci` for the backend, web and app. Configure the existing environment files. Start the backend and web with `npm run dev` from their folders. Start the app with `npm start` from `mobile/`.
4. For an installed Android build, build a new APK with the approved Expo image modules and their permission strings. Test the APK against the same staging API and Supabase project as the web. Server image processing uses `sharp`. Verify the host installs the native package for its Node runtime.

The pilot area list includes Centro and five neighborhoods documented by the municipality. City-wide coverage includes workers outside this list. A worker can choose an existing saved city. The optional CEP lookup submits a postal code from the form to the backend. The backend looks it up through ViaCEP and returns city and neighborhood suggestions. The draft stores the selected service area. Keep manual selection available. [Municipal neighborhood references](https://www.morroagudo.sp.gov.br/portal/noticias/0/3/18902/poco-profundo-6-de-janeiro-foi-inaugurado-em-homenagem-aos-89-de-morro-agudo) · [Monte Cristo reference](https://www.morroagudo.sp.gov.br/portal/noticias/0/3/19174/morro-agudo-um-novo-tempo-de-desenvolvimento-e-resultados) · [ViaCEP](https://viacep.com.br/)

The base schema and feature migrations grant the API's database role explicit access to their tables. On a test database that applied an earlier draft of the migration, run its updated `REVOKE` and `GRANT` statements in a transaction. [Supabase Data API grants](https://supabase.com/docs/guides/api/securing-your-api)

## Privacy and cleanup

- Draft writes use the account's version and the editor submits against the profile revision. Each draft expires seven days after its last save. The final save removes it and applies selected photos in a single database transaction. An expired session offers a way to refresh and sign back in with the same account.
- The public profile includes the selected service area and published photos with descriptions. The worker's email and phone are only in private API responses. The WhatsApp preference remains its own control.
- Photos start in private staging and are re-encoded by the API with metadata removed. The limit is 2 MiB per image. Public profiles receive 5-minute read URLs for published photos. Removing a photo stops new URLs and previously issued URLs can be used until expiration.
- Schedule `node scripts/prune-worker-forms.cjs` from `backend/` with its service-role credentials after running `npm run build`. The command prunes expired drafts and up to 100 eligible images per run. Staging keys become eligible after three hours. Unused ready images become eligible after seven days. The command keeps published images and images referenced by a live draft, and logs counts. The staging operator owns the schedule and can run it in staging before enabling it for production.

## Rollback

If both features are installed, complete the [service post rollback](service-posts.md#rollback) first. Keep the compatible API in place while open requests remain.

1. Keep a backup and use a staging rehearsal. Restore the previous web and Android versions and roll the API back to the previous release. Service areas and photos stay in the private schema for a later restore. The previous forms work with worker names, phone numbers, categories and presentation already saved.
2. A schema rollback requires exporting the new drafts, service-area selections and media and clearing them. Use the Storage API or dashboard to export and remove assets, then delete the empty bucket. Confirm the removal with the data owner before taking this step on a shared environment.
3. Run [20261129_worker_profile_forms.rollback.sql](../backend/migrations/20261129_worker_profile_forms.rollback.sql) after the feature-specific data is clear. The migration refuses to drop the schema while those records or objects still exist. Verify the old API and APK with an existing worker and a resident in staging.

## Verify the forms

1. Run `npm --prefix backend test` and `npm --prefix web run lint`. For the Android dependency and type check run `npm --prefix mobile run check`. From `mobile/`, run `npx expo export --platform android` to verify the Android bundle.
2. Follow the [local test setup](validacao.md#como-repetir-os-testes-locais) for PGlite, Playwright and the environment variables used by the local build. Then run `node --test --test-concurrency=1 backend/tests/migracao.local.cjs backend/tests/worker-forms.migration.local.cjs backend/tests/web.local.cjs backend/tests/worker-forms.web.local.cjs`. Use sequential browser runs because they share the local browser test port.
3. Configure the staging Auth project to require email confirmation. Open **Oferecer meu trabalho**, enter an account and confirm the email. Sign back in and finish the profile. Repeat in staging with email confirmation disabled.
4. In a separate account test the existing resident registration, find the worker and send a directed order. Verify the worker can open the order, accept it and use the existing service catalog.
5. Use keyboard only with the website, then NVDA or VoiceOver. Check skip links, step titles, focus on field errors and announcements after errors and saving. Test with zoom at 200 percent and a narrow viewport. On a small Android device enable large system text and TalkBack. Use the device keyboard, camera and gallery and test a denied camera permission.
6. Interrupt or throttle the connection after typing a phone number and after selecting an area. Check that the app retains the current values, shows save feedback and can retry. Reopen a saved draft, then open a second session to verify conflicts leave the newer profile intact.

### Walkthrough with a first-time participant

Give the participant a test account and device and read each sentence without directions. Record hesitations, missed actions, recovery and whether they finish alone.

| Task | Observe |
| --- | --- |
| **Crie uma conta para oferecer seu trabalho. Confirme o e-mail se pedirmos e volte para terminar.** | They return as a worker, enter their name and a pasted phone, choose work and area, and recognize which fields will appear on their profile. |
| **Mude seu telefone. Tire uma foto ou escolha uma da galeria e descreva o que ela mostra.** | They find the editor, correct an invalid phone, keep the draft through an interruption, and save and preview their changes. |
| **Retire a foto que você adicionou.** | They find removal and undo, understand the review, and confirm the photo is gone from a fresh public profile load. |
