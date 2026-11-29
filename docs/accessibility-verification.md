# Service request and worker form verification

## Local test setup

Use Node.js 24 and install the locked dependencies in `backend/`, `web/` and `mobile/` with `npm ci` in each directory. Use a local Chrome installation and fictitious accounts. Chrome journeys start a local Next.js production build and intercept Auth and Storage requests. The tests do not use Supabase credentials.

The following PowerShell commands run from the repository root. The extra tools are installed in a temporary directory for the local browser and database tests.

```powershell
$qa = Join-Path $env:TEMP ("bicocerto-qa-" + [guid]::NewGuid())
npm install --prefix $qa --ignore-scripts --no-save --no-package-lock --no-audit --no-fund @electric-sql/pglite@0.6.0 playwright-core@1.65.1 lighthouse@13.6.0
$env:NODE_PATH = Join-Path $qa 'node_modules'
$env:BICOCERTO_LIGHTHOUSE_ROOT = $qa
$env:BICOCERTO_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:4381'
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:4381'
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = 'local-test-placeholder'

npm --prefix backend test
npm --prefix backend run lint
node --test --test-concurrency=1 backend/tests/migracao.local.cjs backend/tests/worker-forms.migration.local.cjs backend/tests/service-posts.api.local.cjs backend/tests/database-api-grants.local.cjs

npm --prefix web run lint
npm --prefix web run build
node --test --test-concurrency=1 backend/tests/web.local.cjs backend/tests/worker-forms.web.local.cjs backend/tests/service-posts.web.local.cjs

npm --prefix mobile run check
```

Run `npx expo export --platform android` from `mobile/` to verify the Hermes bundle. The web tests run sequentially because the local builds share port 4382. Unset `BICOCERTO_LIGHTHOUSE_ROOT` to rerun the same browser interactions without the Lighthouse snapshots.

## Local verification record

The local run used Windows, Node.js 24.16.0, Chrome 158.0.8127.38, Playwright Core 1.65.1, Next.js 16.4.6, Expo 57.0.34 and React Native 0.86.3. Installed top-level versions match the lockfiles.

| Check | Local coverage |
| --- | --- |
| API and compatibility | 18 backend tests and 10 PostgreSQL tests. Covers permissions, existing directed jobs and reviews, creation and recovery of drafts, matching, pagination, proposal revision and assignment, consent and revocation, reporting, migration and guarded rollback. The tests verify table and function grants with Supabase's automatic grants enabled and disabled. Service post RPCs run with the API role. PostgreSQL ran in memory with simulated Auth and Storage. |
| Worker form | The Chrome journey starts at role selection and covers keyboard entry, simulated email confirmation, a linked phone error, entering a formatted number with a country code, draft recovery after an interruption, image description, review and editing a saved profile. The public profile check verifies the photo description and phone privacy. |
| Service post | The Chrome journey uses separate resident and worker sessions. It covers service selection, a linked description error, visible focus on the photo controls, retry after a disconnection, a delayed save, publication, schedule edit, filters, a proposal, address sharing and revocation, completion and cancellation. |
| Browser regression and accessibility | Three Chrome journeys passed, including the existing directed request flow. Lighthouse 13.6.0 scored 100/100 for the 15 audited states across worker registration, editing, publication, filtering, proposals and contact sharing. |
| Resize and focus | The targeted checks used a 320 CSS px viewport with twice the default text size. They check overflow, the skip link, visible focus, keyboard access to field errors, and the visible label for camera and file selection. |
| Follow-up browser zoom and compatibility | Chrome's page zoom was set to 200% in separate temporary profiles. The two current journeys checked a 320 CSS px viewport and horizontal overflow in 15 states. The directed request journey also passed with the web build from `main` at `eece981`, paired with the updated local API. |
| Rollback order | The service post rollback followed by the worker form rollback preserved a synthetic directed request and the API role's access to it. |
| Contrast | Measured palette pairs include body text on cream at 13.74:1, white on the primary action at 9.51:1, error text on cream at 6.05:1, the field border on white at 7.73:1 and the dark focus outline on cream at 11.81:1. |
| Build | Backend types, web lint, the web production build, Expo dependency and TypeScript checks, and the Android Hermes export passed. |

## Walkthrough for first-time users

Use two fictitious accounts and separate browser profiles or devices. Read the task as written before showing the participant where to start. Ask them to say what they expect each action to do. Record the screen, hesitation, recovery, completion and any help required. Repeat after fixes. Avoid recording real personal information.

| Task to read aloud | What to observe |
| --- | --- |
| **Crie uma conta para oferecer seu trabalho. Se precisar confirmar o e-mail, faça isso e volte para terminar.** | Can the worker choose the account type and tell which step comes next? Interrupt after entering the phone number. Check that the draft can be resumed and the final review makes sense. |
| **Troque seu telefone e coloque uma foto de um trabalho que você já fez.** | Can the worker find profile editing, paste a number and recover from a phone error? Can they add a short description, review the photo and recognize that the profile was saved? |
| **Publique um pedido para consertar uma torneira que está pingando. Depois mude o horário.** | Can the resident choose Encanamento and the time without typing them? Have them dictate the description, try a slow connection and recognize which details workers will see. Cancel a second test post. |
| **Ache o pedido de encanamento do seu bairro e mostre que você pode fazer o serviço.** | Can the worker use filters, move through pages and find the proposal later? Have the resident select the proposal, share a fictitious address and withdraw it. Verify a fresh worker read after withdrawal. |

### Walkthrough findings

- Changing the account type could leave web focus on an element that disappeared. The new heading receives focus after an explicit role change. At narrow widths the role choices stack. Email confirmation places focus on its heading so the next action can be found from the keyboard.
- Registration showed two different screens as step three. The progress label now counts five registration steps on web and Android. Editing has four steps.
- On web the actual camera and file inputs are visually hidden. Their visible labels now show the keyboard focus indicator. The service, urgency and time groups also associate their guidance and inline errors programmatically.
- On Android an error link for a choice group could return focus to the top of the form. It now targets the group heading. The city is announced as a single choice and tapping the already selected city preserves the neighborhoods.

## Checks to finish on devices and staging

| Area | Procedure |
| --- | --- |
| Web keyboard and screen reader | Run the tasks with Tab, Shift+Tab, arrows, Enter and Space, then with NVDA or VoiceOver. Check headings, labels, group names, step changes, linked errors and save announcements. |
| Web zoom and motion | Repeat at 200% browser zoom and at a 320 CSS px viewport. Check that focus is visible and unobscured. Turn on reduced motion. Check that controls reach 24 × 24 CSS px and prioritize 44 × 44 for primary actions. |
| Android with TalkBack and larger text | Install the internal test APK on a small Android device. Repeat with TalkBack, a hardware keyboard and a large system font. Verify the error links, focus order, 48 dp primary actions, photo permissions, camera and gallery. |
| Voice | Use pt-BR dictation for the request and photo descriptions. Try voice control by naming the visible labels for the necessary actions. |
| Staging Auth and Storage | With a separate test project and API, verify actual mail confirmation and session renewal, upload and removal, cache and retry behavior, cleanup, and the same flows across the web and APK. Compare older clients before enabling the new entry points. |
| Usability and operations | Run the walkthrough with representative first-time users. Assign a reviewer for pending reports and schedule staged photo cleanup before enabling the pilot. |

The local run used a disposable database and simulated Auth and Storage. Screen readers, voice input, the installed Android app, a separate staging project and sessions with real users still require verification.

Use [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) and the relevant form and navigation guidance in [eMAG](https://emag.governoeletronico.gov.br/) for the remaining checks. See the [worker forms](worker-profile-forms.md) and [service posts](service-posts.md) guides for the rollout order and rollback procedures.
