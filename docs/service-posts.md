# Open service requests

Residents can start an open request from **Meus pedidos** on web and Android. Directed requests continue to use the same history, panel and API responses. Nearby workers see open posts that match their registered categories and service area. A resident chooses a proposal. The participants can then use the existing chat and service steps.

## Apply the migration

1. Apply the base schema, WhatsApp migration and worker form migration in that order on a new staging database. On an existing staging database, verify those migrations before continuing. [Data model](DER.md) · [Worker form setup](worker-profile-forms.md)
2. Apply [20261129_service_posts.sql](../backend/migrations/20261129_service_posts.sql) once, before deploying the new API. It labels existing requests as `direct` with a default value and creates indexes for the compatible feed and its cursors.
3. Roll out the API compatibility commit first. It projects the existing directed fields and filters both old lists by `request_kind = 'direct'`. Test an older web build and APK before enabling the new clients. Then roll out the complete API and the new web and Android clients against the same database.
4. Use the existing web and app startup commands with a staging API and Supabase project. Schedule `node scripts/prune-service-posts.cjs` from `backend/` after `npm run build`. It clears old rate windows and up to 100 eligible staging or discarded photos per run. Signed upload tokens expire before the staging cleanup window opens.

The feature migration grants the API's database role explicit access to the new tables and functions. On a test database that applied an earlier draft, run the updated `REVOKE` and `GRANT` statements in a transaction. [Supabase Data API grants](https://supabase.com/docs/guides/api/securing-your-api)

## Behavior and privacy

- Morro Agudo is the pilot city. A publication chooses a listed neighborhood or **Outro bairro de Morro Agudo**. A worker profile with no neighborhood preference can receive posts across the city. The existing category codes and worker profile area choices determine eligibility.
- Publish from `rascunho` to `aberto`. Only the author can edit a draft or an open post. The author can cancel a draft, an open post or an accepted request awaiting start. Choosing a current proposal moves the post to `aceito` and removes it from the feed. The assigned worker moves it to `em_andamento` and then `concluido`. An edit or photo change in an open post requires the workers to reconfirm their proposals.
- The feed and detail responses show the neighborhood, city and service information. The API tests common address, phone and email patterns in post titles, descriptions, photo descriptions and proposal notes. Photos are optional, size-limited and re-encoded without metadata. People should review photos for visible identifying information before adding them.
- Once the resident chooses a proposal, they can enter an exact address or phone and confirm sharing. A separate endpoint releases those details only to the author and assigned worker. The author can revoke access. Cancellation also revokes it. The API keeps contact data out of feed, proposal and general detail responses.
- The **Denunciar pedido** action records one report per worker and post. The pilot limits new publications to ten per hour, proposals to twenty per hour and reports to five per day per account. The staging operator should assign a reviewer and a review schedule for the pending records in `service_request_reports`. Access to the moderation queue is operational and uses the existing restricted Supabase access.

## API contract

All new routes are under `/api/service-requests/posts` and require authentication. Collection responses contain `items` and `nextCursor`. Send the last cursor unchanged with the same filters. The default page size is 20 and the maximum is 50.

| Route relative to the mount | Use |
| --- | --- |
| `GET /options` | Load allowed neighborhood and schedule choices. |
| `POST /`, `GET /mine` | Create an idempotent draft and list the resident's posts. |
| `GET /` | Worker feed. Filters are `categoria`, `bairro` and `urgencia`. `view=assigned` opens the worker's assigned jobs. |
| `GET /:id`, `PATCH /:id`, `POST /:id/publish` | Read a visible post, edit or publish. |
| `PATCH /:id/status` | Submit `cancel`, `start` or `finish` with the expected revision. |
| `GET /:id/proposals`, `POST /:id/proposals/:proposalId/accept` | Author reviews proposals and selects one. |
| `POST /:id/proposals`, `GET /:id/proposals/mine`, `GET /proposals/mine` | Worker responds and can track their responses. |
| `GET /:id/contact`, `PUT /:id/contact`, `DELETE /:id/contact` | After assignment, read, share with explicit confirmation, or revoke contact data. |
| `POST /:id/media`, `POST /:id/media/:mediaId/complete`, `DELETE /:id/media/:mediaId` | Reserve, verify or remove a private post photo. |
| `POST /:id/reports` | Report a post visible to the worker. |

With concurrent changes, the API returns `409`. Reload and review before applying local edits. A draft key lets the same creation attempt return the existing record. Drafts are saved when advancing or selecting **Salvar rascunho**. Form values stay on screen through errors, and offline changes can be retried.

## Rollback

1. Restore the earlier clients and use the compatibility API while open records remain. It preserves the directed API and hides open statuses from older clients.
2. For a full schema rollback, back up the test database and export open requests, their proposals, reports, contacts and media. After the data owner's approval, clear open rows and remove their files through the Storage API. Delete the empty `bicocerto-service-post-media` bucket through Storage.
3. Run [20261129_service_posts.rollback.sql](../backend/migrations/20261129_service_posts.rollback.sql). It refuses to run while open records, assets or the bucket remain. Confirm directed records, messages and reviews still work. Restore the earlier API after the schema rollback if needed.

## Reproduce the checks

1. From the repository root run `npm --prefix backend test`, `npm --prefix web run lint`, `npm --prefix web run build` and `npm --prefix mobile run check`. From `mobile/` run `npx expo export --platform android`.
2. Use the [temporary test dependencies](validacao.md#como-repetir-os-testes-locais) and matching test environment variables. Build the backend and web, then run `node --test --test-concurrency=1 backend/tests/service-posts.api.local.cjs backend/tests/service-posts.web.local.cjs`. The test uses PostgreSQL in memory and simulated Auth and Storage.
3. In staging, walk through the following tasks with test accounts and record hesitations, missed actions and whether the participant needs help. Repeat with keyboard, NVDA or VoiceOver on web, and TalkBack, large system text and a slow network on Android.

| Task | Observe |
| --- | --- |
| **Publique um pedido para consertar uma torneira que está pingando.** | Choose Encanamento, neighborhood, urgency and available time. Try dictation, add a photo or skip it, review, publish and recognize the confirmation. |
| **Mude o horário ou cancele um pedido que publicou.** | Find the post from **Minhas publicações**, keep the draft through an interruption, and confirm the changed status. |
| **Ache o pedido no seu bairro e mostre que pode atender.** | Change a filter, load another page, send interest or a proposal, then track it in **Minhas propostas**. |
| **Escolha um profissional e compartilhe o endereço.** | The new post leaves the feed, the selected worker can open chat, contact is empty until the resident confirms, and revocation removes it from a fresh read. |
| **Denuncie um pedido de teste.** | Find the action, choose a reason, send it and verify the restricted queue using an operational account. |
