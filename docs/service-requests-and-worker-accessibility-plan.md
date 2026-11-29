# Service requests and accessible worker profiles

## Scope and decisions for approval

Web and mobile share the Express API and Supabase database. Extend `service_requests` to support an open post while preserving directed requests, their established status values and their API responses. Build the worker registration and editing flows first, then build the open post journey on the same categories, privacy rules and form behavior. The baseline is `eece981`. [Repository setup](../README.md) · [Data model](DER.md)

| Decision | Proposed behavior |
| --- | --- |
| Public catalog | Keep worker search and public profiles available to visitors. Restrict open posts to signed-in workers who match the service and area, plus the author and the assigned worker. |
| Selecting a worker | The resident chooses one proposal. That action assigns the worker and opens the current chat. The resident can cancel through acceptance. The assigned worker starts and finishes the service as in the directed flow. |
| Service area | Pilot neighborhoods in Morro Agudo with an approved list. Use city-wide matching for workers with no neighborhood preference, including legacy profiles. Confirm the pilot boundary and the source of the neighborhood list. |
| CPF and CEP | Keep the worker's city and phone. If CEP lookup is approved, use it as an optional shortcut to find a service area and always offer manual selection. A CPF field needs a defined purpose and approval before collection. |
| Photos and processing | Approve the three dependencies in the media section. Confirm the draft retention period and who will review reports in the test deployment. |

The existing public profile returns the worker's name, city and published presentation. It also returns the WhatsApp preference when enabled. Present these visibility rules beside the form fields and on review. Phone and account email stay private in this view. Assess the purpose, collection and retention of contact details under LGPD before release. [Public profile controller](../backend/src/controllers/workers.controller.ts) · [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)

## Phase 2 Worker registration and editing

### Screens and recovery

| Step | Registration | Profile editing |
| --- | --- | --- |
| 1 | **Sua conta**. Choose **Oferecer meu trabalho**, enter email and password and confirm email when required. Resume the worker flow after signing in, including on a second device. | **Seu nome e telefone**. Load the worker's private profile. Show email as account information. |
| 2 | **Seu nome e telefone**. Explain where the name appears and why BicoCerto asks for a phone number. | **Onde e com o que você trabalha**. Select the categories and area. |
| 3 | **Onde e com o que você trabalha**. Select categories and an area. Add an optional introduction, photo and portfolio. Keep optional photo controls within a separate, short screen in this step. | **Sua apresentação e fotos**. Edit the optional presentation and media. Keep the existing catalog actions available in **Serviços que você oferece**. |
| 4 | **Confira seus dados**. Read the public and private fields, change a section and choose **Criar meu perfil**. Send the person to the worker panel after confirmation. | **Confira as alterações**. Edit a section or choose **Salvar alterações**. Confirm the saved result and offer **Ver meu perfil** and **Editar de novo**. |

Carry the selected account type through login and email confirmation. Store the account type as a resumable navigation hint in Supabase signup metadata and in the existing login return flow. The API establishes the role from its profile tables. Gather name and phone after authentication. Keep the password in volatile form state and clear it after signup or sign-out. Preserve the single-screen resident flow and the existing return to a chosen worker.

Autosave partial edits with validated field types and limits to a private draft after a short pause and before a step change. Upsert by the session's user ID, with a version check and a server timestamp. Restore the most recent saved draft after login, including its step and selected photo references. Keep the current edits in memory through validation errors, reconnects and retries. Show **Salvando rascunho**, **Rascunho salvo** or **Sem internet. Seus dados continuam nesta tela. Tente salvar de novo quando a internet voltar.** If edits are still unsaved, offer to stay or leave before navigation. Clear the draft on successful submission or explicit discard. Start with a seven-day expiry from the last save and prune expired rows. The web and app rely on the same API for durable drafts.

Use visible field labels and a short example before every input. Write the required or optional state in words. Use `autocomplete` and the right keyboard for name, email, new password and phone. Provide **Mostrar senha** and **Ocultar senha**. Accept pasted numbers with DDD and optional +55, and accept spaces and accents in text. Format phone on blur without changing the cursor position while the person types or deletes. If a legacy phone differs from the new format, preserve it until the worker chooses to edit it. On field errors, say how to fix the value, for example **Digite o telefone com DDD, por exemplo 11 91234-5678.** Put guidance beside the field and link to it from the error summary. If CEP lookup is approved, validate eight digits, initiate it on request and keep the manually entered area when the lookup fails. [ViaCEP lookup behavior](https://viacep.com.br/)

### Data and API

| Change | Notes |
| --- | --- |
| `worker_form_drafts` | Primary key `user_id` references `auth.users`. Store `step`, a validated allowlist of form values, ready media IDs, `version`, `updated_at` and `expires_at`. Scope reads, writes and discard to the authenticated account. |
| `workers.service_neighborhoods` | Optional set of approved neighborhood keys. Default to an empty set for city-wide coverage. Keep the existing `cidade` value as the public label and normalize the pilot city for matching. |
| `worker_media` | UUID, owner Auth ID, optional worker ID, avatar or portfolio kind, state, opaque object key, description, size and timestamps. A ready asset can be attached to the owner's worker profile when the final review is saved. Existing accounts have zero media rows and use the initials avatar. |
| `workers.profile_revision` | Start at zero and increment on every save. Check the expected revision when a new client supplies one. |
| Profile creation | Serialize creation for each Auth ID inside a database transaction. Check both profile tables under that lock before inserting. Preserve the existing status and response contract. For a retry after a lost response, look up the committed profile and resume if it has the intended role. |
| Profile editing | Extend the existing partial `PUT /api/workers/me` with name, phone and service area. Validate newly supplied fields and apply only those fields. Save eligible media changes and the profile in the same database transaction. A profile update with a stale revision from a new client prompts a reload and retains the draft. Preserve the request and response shapes for older clients. |

- `GET /api/users/me` keeps the current self-service contract. Add `GET /api/workers/me` for an authenticated worker to read editable private fields, media and the current revision. Register this route before the public worker detail route.
- `GET /api/users/worker-draft`, `PUT /api/users/worker-draft` and `DELETE /api/users/worker-draft` read, save and discard a draft for an authenticated account with a worker profile or an incomplete registration. A resident profile cannot use these routes.
- `POST /api/users/profile` stays the profile creation entry point. Its optional worker draft version and selected media IDs support final review. Draft data is validated again on submit.
- `PUT /api/workers/me` stays the editor's save route. `GET /api/workers/:id` can include ready public media for the worker and the existing catalog. Keep the catalog create, description edit and removal routes.
- `POST /api/users/worker-draft/media` reserves an upload. `POST /api/users/worker-draft/media/:id/complete` validates it and makes it ready for review. `DELETE /api/users/worker-draft/media/:id` removes an owned draft asset. Apply published media removals when the worker saves the reviewed profile.

Keep the Express router, Auth middleware and Supabase service role boundary. Enable row-level security for the new tables and restrict the transactional functions to the API database role. Authorize edits from the authenticated ID and the matching owner row. Return the existing error string and, on new flows, a stable error code and a map of field errors in Brazilian Portuguese. [Current auth middleware](../backend/src/middlewares/auth.middleware.ts) · [Current worker routes](../backend/src/routes/workers.routes.ts)

### Accessibility on web and app

Use one primary action, a back action and a visible progress label such as **Etapa 2 de 4**. Keep the title, instructions and fields in reading order. On each web step, use a heading, fieldset and legend for groups, an accessible skip link, and focus the heading after navigation. Mark errors with `aria-invalid` and associate guidance with `aria-describedby`. Move focus to an error summary after a failed submit and use live status for the save result. On the app, expose native labels, headings, roles and selection states and move accessibility focus after step changes. Pair Android live regions with tested VoiceOver announcements for async errors and save feedback.

Reuse the existing petroleum and amber palette. Adjust field boundaries and focus treatments to meet 3:1 for relevant controls and 4.5:1 for ordinary text, with 3:1 for large text. Pair selection and errors with text or a visible marker. Target at least 44 px on web and 48 dp on mobile. Keep the web base at least 16 px and let native text scale with the system. Verify keyboard and screen-reader order, wrap at 200% and on narrow screens, and respect reduced motion on web and app. Use the current Supabase refresh flow. Where the deployed Auth configuration has an expiry that can be announced, offer **Continuar conectado** before it expires. On an expired session, preserve the private draft and restore it after sign-in. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [eMAG](https://emag.governoeletronico.gov.br/) · [Supabase session behavior](https://supabase.com/docs/guides/auth/sessions)

## Phase 3 Open service requests

### Screens and interaction

| Screen | Behavior in both clients |
| --- | --- |
| **Meus pedidos** | Add **Publicar pedido** and display the resident's posts with explicit states. Open an owned post to edit it, see responses, choose a proposal or cancel. Keep the directed order history and the existing path from a worker profile. |
| **O que você precisa** | Show service choices with an icon and text. Use the existing categories and subcategories. Suggest an editable title from the selected service. |
| **Onde e quando** | Pick a city and neighborhood and choose **Hoje**, **Nos próximos dias** or **Pode esperar**. Offer ready-made availability choices and an optional date. |
| **Conte um pouco mais** | Use a labeled, multiline text field that works with the device keyboard's dictation. Place a short example before the field. Budget and photos are optional. |
| **Confira seu pedido** | Show the same information workers will see, with a way back to edit each section. Publish once and open the result with **Seu pedido foi publicado**. Explain where to share the exact address after accepting a proposal. |
| **Pedidos na sua região** | Show matching posts in the worker panel and offer category, region and urgency filters. Use **Ver mais** for the next page. Provide a loading state, a useful empty result, retry and success feedback. |
| **Detalhes do pedido** | The worker can choose **Tenho interesse** or add a short message and send a proposal. The resident can choose one proposal. The assigned worker and resident go to the existing chat and service actions. Give the worker a report action with a short list of reasons and confirmation. |

Retain drafts between screens and after a failed submission. Save the first server draft after the resident picks a service. Each client keeps its incomplete step in memory until it can sync. On reconnect, retry the same logical write. Use the accessible field, progress, error and confirmation patterns from Phase 2.

### Data and lifecycle

Extend `service_requests` with an explicit `request_kind` that defaults to `direct`. Keep `trabalhador_id` required in the directed creation API. A new `open` row begins unassigned, and acceptance sets the worker. An older row with an empty worker reference retains the directed kind. Preserve existing foreign keys and the current Portuguese wire values. [Existing request schema](DER.md#esquema-inicial)

| Storage | Fields and rules |
| --- | --- |
| `service_requests` | Add `titulo`, city and neighborhood keys, `urgencia`, optional `prazo`, optional budget bounds in whole centavos, availability choices, `publicado_em`, a revision and a client draft UUID. The draft UUID is unique per author on open rows. Category, subcategory and description reuse existing columns. Require the public fields on publication. |
| `service_request_proposals` | Request FK, worker FK, optional message, post revision, state and timestamps. A unique request and worker pair supports an idempotent retry. Terms edits increment the revision. Let workers confirm their interest again and let the author accept only proposals for the current revision. |
| `service_request_contact` | Request FK, exact address and shared phone, each optional, with the author's sharing choices and update time. Create or update only after acceptance. Access is limited to the author and the assigned worker. Revocation removes the detail from subsequent reads. |
| `service_request_media` | Request FK, uploader ID, opaque storage key, ingest status, optional description, size and timestamps. The post's visibility rule controls ready attachments. |
| `service_request_reports` | Request FK, reporter ID, reason, optional note, triage state and creation. Keep one report per reporter and request. Limit review to designated operational staff through the approved Supabase workflow. |

| Lifecycle | Who can take the next action |
| --- | --- |
| `rascunho` → `aberto` | Author confirms a complete, validated draft. |
| `rascunho` or `aberto` → `cancelado` | Author cancels. |
| `aberto` → `aceito` | Author selects an eligible proposal for the current revision. The transaction assigns the worker and takes the opening out of the feed. |
| `aceito` → `em_andamento` → `concluido` | Assigned worker starts and completes the service. Chat becomes available at `aceito`. Show **Aguardando início** within the in-progress filter in the open post journey. |
| `aceito` → `cancelado` | Author cancels before the assigned worker starts. `concluido` and `cancelado` close the post. |

Edit in `rascunho` or `aberto`, with a revision check. Before a published edit that changes the terms, explain that workers will need to confirm their proposals again. Accept inside a single transaction that checks the author, status, revision and match, then records one worker and proposal. Resolve concurrent accept, edit and cancel attempts with an HTTP 409 and a refresh that preserves unsaved form values. Reuse the current acceptance, chat and completion rules once the worker is assigned. [Existing transitions](../backend/src/controllers/service-requests.controller.ts#L155)

### Routes and authorization

Mount new routes under `/api/service-requests/posts`. Keep the directed controller and projections behind the existing routes. Scope the legacy creation, lists and status updates to the directed kind. The chat and review endpoints may serve an assigned open request under their existing participant and status checks. Tests compare both clients' existing response shapes, including records with a missing worker or catalog item. [Current routes](../backend/src/routes/service-requests.routes.ts)

| Route relative to `/api/service-requests/posts` | Access and result |
| --- | --- |
| `POST /` and `GET /mine` | Resident creates an idempotent draft or reads a page of their posts. |
| `GET /` | Authenticated worker reads a page of compatible open posts. Apply category, area and urgency filters on the server. |
| `GET /:id` | Author, currently compatible worker while open, or assigned worker. Return a role-specific projection. |
| `PATCH /:id`, `POST /:id/publish` | Author edits or publishes with a revision check. |
| `PATCH /:id/status` | Author cancels or assigned worker starts and completes, subject to the lifecycle above. |
| `POST /:id/proposals`, `GET /:id/proposals/mine` | Compatible worker sends interest or a proposal. A worker can read the disposition of their own proposal after selection or closure. |
| `GET /:id/proposals`, `POST /:id/proposals/:proposalId/accept` | Author lists proposals or chooses one. |
| `GET /:id/contact`, `PUT /:id/contact`, `DELETE /:id/contact` | Author and assigned worker can read shared details after acceptance. Author alone can share or revoke. Use private, no-store responses. |
| `POST /:id/media`, `POST /:id/media/:mediaId/complete`, `DELETE /:id/media/:mediaId` | Author reserves, completes or deletes a draft or open post upload. |
| `POST /:id/reports` | Worker eligible to view the post can report it. Store the minimum report data and keep the outcome out of public projections. |

Use keyset pagination with `nextCursor` and `items`, with 20 rows by default and a maximum of 50. Use `publicado_em` and `id` for the feed and stable creation order for the author's list. Index open rows by city and category with time and ID, and by neighborhood where the filter needs it. Index the author and proposal lookups. Check actual query plans on legacy and seeded records. Keep category codes aligned with the existing taxonomy. City and explicit area selection determine eligibility. Client query parameters can narrow that result.

Validate incoming fields with typed, server-side allowlists. Start with an 80-character title, a 10–1,000-character description, fixed service and urgency choices, a valid date and ordered, bounded nonnegative integer amounts. Interpret calendar dates in the pilot area. Parse currency input locally and store exact centavos. Trim input and preserve accents. Render text as text in React and React Native. Return field errors without internal database details. Keep exact address, phone, email and raw uploads out of post, proposal and feed projections. Log aggregate errors and timing with a per-call correlation ID. Omit contact values, text, credentials and signed URLs from logs.

Use a Postgres action limiter keyed by account, action and time window for publication, proposals, reports and upload reservations. Consume a slot atomically on a new action and return `429` with `Retry-After` when full. Start with 10 publications and 20 proposals per hour, and five reports per day. Confirm limits in the pilot and expire counters. Validate and enforce ownership at each write. Keep the public catalog and healthcheck as explicit public routes.

## Photos on web and app

Offer **Tirar foto** and **Escolher foto** where the device supports those actions. Use the web file picker and Canvas encoding, and native selection and resizing on the app. Process one image at a time, targeting a 1,600 px longest edge and at most 2 MiB per upload. Start with one profile photo, up to four portfolio photos, and up to three optional photos per request. Show per-photo progress, retry, removal, a thumbnail and a field for a short description. Use the worker's description as alternative text for meaningful public images. Allow the user to proceed with their form when an optional upload fails.

Reserve a size-limited, MIME-restricted object in Supabase private Storage through an authenticated API call. Upload directly to a write-once staging key. Supabase signed upload tokens are valid for two hours. Limit finalization to an active reservation and authorized owner. At completion, authorize the asset owner, check actual size, supported image format and decoded pixel limits, then re-encode the image so published assets omit EXIF and location metadata. Restrict uploads to raster JPEG and PNG at the API boundary. Make finalization idempotent. Expose a short-lived read URL only for a ready image visible to the current viewer. A removed image is excluded immediately from new reads, and issued URLs expire on their short lease. Delete abandoned staging objects and ready assets discarded from drafts through the cleanup procedure. [Supabase Storage access model](https://supabase.com/docs/guides/storage/buckets/fundamentals) · [Signed upload URLs](https://supabase.com/docs/reference/javascript/storage-from-createsigneduploadurl)

| Dependency for approval | Reason, current alternative and impact |
| --- | --- |
| `expo-image-picker` | Use the SDK 57 system UI for camera and gallery. The current app has no system photo picker integration. This changes the mobile lockfile and requires testing permission denial and a new APK build. [Expo SDK 57 ImagePicker](https://docs.expo.dev/versions/v57.0.0/sdk/imagepicker/) |
| `expo-image-manipulator` | Resize and encode on-device before upload. The current shared React Native components have no encoder. This adds a native module, lowers transfer size and needs a memory check on a low-end device. [Expo SDK 57 ImageManipulator](https://docs.expo.dev/versions/v57.0.0/sdk/imagemanipulator/) |
| `sharp` | Decode and normalize the uploaded bytes with a pixel limit at the backend trust boundary. Client encoding and bucket MIME rules alone cannot verify the file or reliably remove embedded metadata. This adds a native backend dependency and requires checking Node and the Vercel target. [Sharp decoding options](https://sharp.pixelplumbing.com/api-constructor/) |

Approval of these dependencies gates media work. The account, forms and request lifecycle can be implemented independently.

## Implementation files and delivery

Paths in this table are relative to the repository root. Keep the existing Portuguese route and data contract values. Use English for new implementation names, code comments, commits and documentation. Keep all customer-facing labels and errors in Brazilian Portuguese.

| Phase and layer | Extend | Add |
| --- | --- | --- |
| 2 API and data | `backend/src/routes/users.routes.ts`, `backend/src/routes/workers.routes.ts`, `backend/src/controllers/users.controller.ts`, `backend/src/controllers/workers.controller.ts` and `backend/src/types.ts` | `backend/src/controllers/worker-drafts.controller.ts`, `backend/src/lib/worker-profile-validation.ts`, `backend/src/lib/image-uploads.ts` and a forward and rollback pair for worker drafts, area, profile revision and media in `backend/migrations/` |
| 2 web | `web/src/app/(auth)/cadastro/page.tsx`, `web/src/app/(auth)/login/page.tsx`, `web/src/app/meu-perfil/page.tsx`, `web/src/app/globals.css` and `web/src/lib/types.ts` | `web/src/components/worker-profile-form.tsx` and `web/src/lib/worker-form-draft.ts` |
| 2 app | `mobile/src/screens/CadastroScreen.tsx`, `mobile/src/screens/LoginScreen.tsx`, `mobile/src/screens/MeuPerfilScreen.tsx`, `mobile/src/navigation/types.ts`, `mobile/src/lib/types.ts` and `mobile/src/lib/ui.ts` | `mobile/src/components/WorkerProfileForm.tsx` and `mobile/src/lib/worker-form-draft.ts` |
| 3 API and data | `backend/src/routes/service-requests.routes.ts`, `backend/src/controllers/service-requests.controller.ts`, `backend/src/types.ts` and the upload helper from Phase 2 | `backend/src/routes/service-posts.routes.ts`, `backend/src/controllers/service-posts.controller.ts`, `backend/src/lib/service-post-validation.ts` and a forward and rollback pair in `backend/migrations/` |
| 3 web | `web/src/app/minhas-solicitacoes/page.tsx`, `web/src/app/painel/page.tsx` and `web/src/lib/types.ts` | `web/src/app/minhas-solicitacoes/publicacoes/nova/page.tsx`, `web/src/app/minhas-solicitacoes/publicacoes/[id]/page.tsx`, `web/src/app/painel/pedidos-abertos/page.tsx`, `web/src/app/painel/pedidos-abertos/[id]/page.tsx` and `web/src/components/service-post-form.tsx` |
| 3 app | `mobile/src/screens/MinhasSolicitacoesScreen.tsx`, `mobile/src/screens/PainelTrabalhadorScreen.tsx`, `mobile/src/navigation/index.tsx`, `mobile/src/navigation/types.ts` and `mobile/src/lib/types.ts` | `mobile/src/screens/ServicePostFormScreen.tsx`, `mobile/src/screens/ServicePostDetailsScreen.tsx` and `mobile/src/screens/OpenServicePostsScreen.tsx` |
| 4 verification and docs | `README.md`, `docs/DER.md`, `backend/tests/fixtures/api-local.cjs` and the existing browser and migration harnesses in `backend/tests/` | `backend/tests/worker-profile.test.cjs`, `backend/tests/service-posts.test.cjs` and `docs/service-requests-and-worker-accessibility-validation.md` |

Use the existing categories, API wrappers and available status, navigation and button components. Keep draft state alongside each client form. Share behavior through one API schema and common test cases. Add media dependencies to the backend and mobile manifests and lockfiles after approval. Keep the media changes in their own commits.

### Migrations and rollback

1. Run the forward migrations against a fresh local schema and a test copy with older accounts, offers, requests and reviews. Include a directed request with a null worker reference. Check defaults and row-level security before the new clients run. Review only aggregate counts of accounts that already appear in both role tables and agree on resolution if any exist. A Postgres transaction covers profile creation, media association and proposal selection. Rehearse the cross-table writes against the database in addition to HTTP mocks.
2. Apply the additive migration before deploying the API that reads the new columns. Prepare a compatible API build that handles legacy projections and filters open rows out of old lists before enabling open posts. Test an older web build and installed APK against this API. Then enable the new flows in the test web client and APK.
3. If rollback is needed, disable the new entry points and return to the last compatible API build. Keep the additive columns, posts and media available for recovery. The Phase 3 rollback must keep the legacy filters as long as open rows exist. Ship down scripts that restore the previous constraints and remove new schema objects after an export and checks for dependent rows. The maintainer approves any step that removes stored data or objects.
4. Establish the cleanup owner and schedule for expired drafts, rate windows and staging uploads in the test environment. Track public image removal through both the metadata and Storage cleanup paths.

### Risks and checks

| Risk | Check |
| --- | --- |
| Supabase confirms email, but profile creation fails or the person switches devices | Test confirmation on and off, a lost response after profile creation, a second device, and return to the selected role. Verify one profile per account under concurrent signup requests. |
| Older role, city, phone or status data | Open and save existing profiles without changing their fields. Compare legacy API payloads, history, chat and review behavior with the recorded baseline. |
| Offline edits or simultaneous saves overwrite work | Use draft and post revisions and idempotent writes. Test double tap, partial upload, device loss of connection and concurrent proposal acceptance and cancellation. |
| Private data appears in a feed, an image or logs | Assert field allowlists before and after assignment, verify signed media visibility and expiry, inspect normalized files for metadata and check production-style logs with fabricated data. |
| Forms become harder to use on a small or older device | Exercise a narrow viewport, a low-end Android device, large fonts and slow connectivity. Measure media memory use and the time to render the first useful screen with and without photos. |
| A new dependency or hosting limit disrupts deploys | Verify Expo SDK 57 compatibility, permission-denied paths, the APK build and the Vercel Node deployment for the image decoder before enabling uploads. |

## Phase 4 Verification and usability walkthrough

1. Install locked dependencies in the three projects. Run `npm --prefix backend test`, `npm --prefix backend run lint`, `npm --prefix web run lint`, `npm --prefix web run build`, and `npm --prefix mobile run check`. Run the Android export and test the internal APK against the shared staging API. Reuse the documented PGlite and Playwright runs. [Existing validation commands](validacao.md#como-repetir-os-testes-locais)
2. Add unit coverage for field parsing, role, status and matching rules. Add HTTP integration checks for draft recovery, rejected permissions, field errors, idempotency, visibility, pagination and moderation. Exercise real Postgres migrations and transactions with seeded legacy data. Use two isolated browser sessions for the full worker and resident flows.
3. Run Lighthouse Accessibility on the web journeys and automate label, keyboard order, width and visible-focus checks in the browser harness. Manually cover keyboard only, NVDA, VoiceOver or TalkBack on the corresponding platform, dictation and voice control, 200% zoom, contrast, 320 CSS px reflow, large system fonts, touch targets and a throttled connection. Record app and browser versions and any remaining gaps.
4. Start the walkthrough with two test accounts and these tasks. Read each task without navigation hints. Record hesitation, wrong actions, recovery, completion and whether the person needed help. Fix issues in scope and repeat.

| Task to read in Brazilian Portuguese | What to observe |
| --- | --- |
| **Crie uma conta para oferecer seu trabalho. Se precisar confirmar o e-mail, faça isso e volte para terminar.** | Clear role selection, understandable fields, preserved progress and a successful review. Interrupt between steps and reconnect on a slow network. |
| **Troque seu telefone e coloque uma foto de um trabalho que você já fez.** | Locate the profile editor, paste a phone with DDD, recover from an invalid entry, add a photo description, save and make sense of the public preview. |
| **Publique um pedido para consertar uma torneira que está pingando.** | Find the visual service choice, use preset time options and dictate the explanation. Review, publish, edit and cancel a test post. |
| **Encontre o pedido de encanamento do seu bairro. Mostre que você pode fazer o serviço.** | Use filters and the next page. Send a proposal, then switch to the resident account and accept it. Check that private details only appear after the approved sharing action and that the service can progress to completion. |

Ship each approved phase in small commits on the feature branch or its phase branch. Push only that branch and open a draft PR targeting `main`. Pause after each phase for review.
