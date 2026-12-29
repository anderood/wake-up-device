# AGENTS.md

Technical repository context and implementation constraints for AI coding
agents working on Wake Up Device. Treat this file as the authoritative,
current technical contract for implementation decisions, validation steps, and
project-specific constraints. Keep it synchronized with the codebase when forms,
routes, schema, runtime behavior, or verification commands change.

## Application Stack

- Runtime: Node.js 23.6 or newer; the Docker image uses Node.js 24 Alpine.
- Language: strict TypeScript executed directly by Node in ESM mode.
- Web framework: Express 5.
- Server-rendered UI: EJS templates with native HTML forms.
- Browser layer: inline vanilla JavaScript and CSS inside the EJS views, plus
  Font Awesome Free CSS and webfonts served from the installed package. There is
  no frontend framework, static asset pipeline, bundler, or CSS framework.
- Database: SQLite through Sequelize 6 and the native `sqlite3` driver.
- Migrations: Umzug with Sequelize storage.
- Network operations: `wake_on_lan` for UDP magic packets and the system `ping`
  command through Node's `execFile`.
- Local orchestration: Docker Compose with separate `app` and `migrate` services
  sharing one persistent SQLite volume.

## TypeScript And Module Rules

- The project uses `"type": "module"` and TypeScript `module: "nodenext"`.
- Keep explicit `.ts` extensions in relative imports.
- `tsconfig.json` enables strict checking, `verbatimModuleSyntax`,
  `erasableSyntaxOnly`, and `noEmit`.
- Use `import type` for type-only imports.
- Node executes source `.ts` files directly; there is no compilation output.

## Project Structure

- `server.ts`: Express entrypoint, EJS configuration, Font Awesome static asset
  mounts, form body parser, route mounting, and port `3000` listener.
- `src/router/web.ts`: browser-facing routes mounted at `/`.
- `src/router/routes.ts`: API routes mounted at `/api`.
- `src/controllers/home.controller.ts`: device CRUD, validation, local and
  external access URL generation, Wake-on-LAN, and ping request handling.
- `src/controllers/passcards.controller.ts`: Passcards web rendering, search,
  validation, JSON API, dynamic field persistence, deletion, and value
  decryption.
- `src/controllers/api.controller.ts`: current API welcome response.
- `src/models/device.ts`: Sequelize model for the `devices` table.
- `src/models/passcard.ts`: Sequelize model for the `passcards` table.
- `src/models/passcard-field.ts`: Sequelize model for the `passcardsfields` table.
- `src/database/database.ts`: Sequelize/SQLite connection using `DB_STORAGE`.
- `src/database/migrate.ts`: Umzug runner.
- `src/database/migrations/`: schema migrations, including initial table
  creation for an empty SQLite file.
- `src/services/wake-on-lan.ts`: Promise wrapper around the CommonJS
  `wake_on_lan` package.
- `src/services/passcard-encryption.ts`: AES-256-GCM encryption and legacy
  plaintext fallback for Passcards field values.
- `src/services/ping.ts`: validated IPv4 ping execution and in-flight request
  reuse.
- `src/views/home/index.ejs`: device cards and browser-side wake, ping, and
  delete flows.
- `src/views/home/add.ejs`: create form.
- `src/views/home/edit.ejs`: edit form.
- `src/views/passcards/list.ejs`: Passcards search, paginated list, and delete UI.
- `src/views/passcards/view.ejs`: read-only Passcard details and current fields.
- `src/views/passcards/form.ejs`: Passcards create/edit form and dynamic fields UI.
- `src/views/partials/navigation.ejs`: Devices/Passcards navigation menu.
- `src/views/partials/theme.ejs`: shared colors and typography for both sections.
- `compose.yaml`: application and migration service definitions plus the shared
  SQLite volume.

## HTTP And Routing Contracts

- `server.ts` enables `express.urlencoded({ extended: false })` for HTML form
  submissions and `express.json()` for the Passcards API. It does not enable
  multipart parsing.
- `GET /`: list active devices where `status = 1`.
- `GET /add/create`: render the create form.
- `POST /add`: validate and create a device, then redirect to `/?created=1`.
- `GET /device/:id/edit`: load an active device and render the edit form.
- `POST /device/:id/update`: validate and update an active device, then redirect
  to `/?updated=1`.
- `POST /device/:id/wake`: send a Wake-on-LAN packet and return JSON.
- `POST /device/:id/ping`: ping the stored IPv4 address and return
  `{ online: boolean }`.
- `DELETE /device/:id`: permanently delete a device and return `204`.
- `GET /device`: placeholder endpoint that returns `501`.
- `GET /passwords`: render the Passcards list.
- `GET /passwords/create`: render the Passcards creation form.
- `GET /passwords/:id/view`: render the read-only Passcard details.
- `GET /passwords/:id/edit`: render the Passcards edit form.
- `GET /passwords/:id`: redirect to the details page for compatibility.
- `GET /api`: return the current welcome JSON response.
- `GET /api/passwords`: list passcards with title search and pagination,
  including group labels and current field counts.
- `GET /api/passwords/:id`: return a passcard and its active decrypted fields.
- `POST /api/passwords`: create a passcard and its validated fields; group IDs
  are optional.
- `PATCH /api/passwords/:id` and `PUT /api/passwords/:id`: update a passcard;
  submitted fields replace the active field versions.
- `DELETE /api/passwords/:id`: permanently delete a passcard and all field
  versions.

There is no CSV import route, file upload middleware, JSON API for device CRUD,
or soft-delete behavior.

## Forms And Rendering

- Device forms are rendered on the server with EJS and submitted as
  `application/x-www-form-urlencoded` requests. Passcards forms are rendered
  with EJS and submitted by browser `fetch` as JSON.
- Device create/edit views duplicate their markup and inline script. Passcards
  use one shared `form.ejs` with create/edit data supplied by the controller.
- The form is grouped into three bordered sections separated by a bottom border:
  `Identificação` (name and type), `Wake-on-LAN` (the wake toggle and MAC), and
  `Acesso` (the access toggle, local IP, external IP, and port).
- Form fields appear in this order: `name`, `type`, the `enableWake` toggle,
  `macAddress` when wake is enabled, the `enableAccess` toggle,
  `localIpAddress`, `externalIpAddress`, and then `accessPort` when access is
  enabled.
- The `enableWake` and `enableAccess` checkboxes are hidden inputs styled as
  switch toggles labeled `Ativado` and `Porta configurada`.
- The `Ativado` toggle controls whether the MAC field is enabled and submitted.
  When it is unchecked, the server ignores and clears `macAddress`.
- The `Porta configurada` toggle controls only whether the access port field is
  enabled and submitted. When it is unchecked, the server ignores and clears
  only `accessPort`.
- Local IP, external IP, and MAC are independent and optional.
- Browser JavaScript requires `accessPort` when access is enabled. Server
  validation remains authoritative and enforces the same relationship.
- Validation errors render the same form with HTTP `422`, an error message, and
  the submitted values preserved.
- The controller trims all form strings and maps camelCase form names to
  snake_case database columns.
- Names and types are required with a maximum length of 20.
- Optional local and external addresses must be valid IPv4 addresses.
- The shared access port must be an integer from 1 to 65535 and is required
  when the access port checkbox is enabled. IP addresses can be stored without a
  port, but access links are generated only when an IP and port are both stored.
- MAC addresses accept colon or hyphen separators, are normalized to uppercase
  colon notation, and must match `AA:BB:CC:DD:EE:FF`.
- A device may store any combination of MAC, local IPv4, and external IPv4.
- The Passcards workspace uses browser `fetch` with JSON for its API calls.

## Database Schema

The application currently uses one table, `devices`:

| Column | SQLite type | Null | Default and constraints | Application meaning |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Primary key, auto increment | Device identifier |
| `name` | `VARCHAR(20)` | No | None | Required display name |
| `type` | `VARCHAR(20)` | Yes | None | Required by controller validation |
| `mac_address` | `VARCHAR(20)` | Yes | Unique when non-null | Wake-on-LAN destination |
| `ip_address` | `VARCHAR(15)` | Yes | None | Local IPv4 used for access and reachability checks |
| `external_ip_address` | `VARCHAR(15)` | Yes | None | External IPv4 used for access |
| `access_port` | `INTEGER` | Yes | None | Shared TCP port for local and external access links |
| `status` | `INTEGER` | No | `1` | Only rows with value `1` are listed and editable |

The application also uses:

- `passcards`: title, notes, status, optional group JSON, optional owner/client
  IDs, and audit timestamps/user IDs.
- `passcardsfields`: field type, legacy/fallback `value`, encrypted `value_e`,
  row-version `status`, individual `field_status`, field `position`, passcard
  ID, and audit timestamps/user IDs. Updating a card inactivates its previous
  active field versions and inserts new rows.

Important schema behavior:

- The database does not have check constraints for the IP/port relationship;
  this invariant is enforced in `validateDeviceForm`.
- Multiple `NULL` MAC values are allowed by SQLite's unique index behavior.
- The Sequelize model disables `createdAt` and `updatedAt`; the table has no
  timestamp columns.
- Deletion is permanent even though a `status` column exists.
- The initial Umzug migration creates the complete schema in an empty SQLite
  file. Every later schema change must have another migration.
- Removed columns, such as the former `location` column, must be removed through
  migrations and removed from the Sequelize model, controller, views, and search
  behavior together.
- SQLite has limited `ALTER TABLE` support. Test migrations that change or
  remove columns because Sequelize may rebuild the table internally.
- The SQLite file must remain on persistent storage. The Docker `app` and
  `migrate` services must always mount the same volume and storage path.
- Passcard deletion is permanent. A field's `status` is independent from the
  row-version `status` used to retain historical field versions.

## Wake-on-LAN And Ping

- Wake and ping targets must always be loaded from the database. Never accept an
  arbitrary MAC or IP target directly from a request body.
- `wakeDevice` sends to `WOL_BROADCAST_ADDRESS`, defaulting to
  `255.255.255.255`. A directed broadcast such as `192.168.1.255` is preferred
  because the default may remain inside Docker's bridge network.
- A successful wake response confirms only packet transmission, not that the
  target powered on.
- The wake endpoint reports whether ping confirmation is available from the
  stored optional local IPv4 address.
- The browser polls the ping endpoint every two seconds for up to 60 seconds.
- `pingIpv4` validates the address before invoking `ping -c 1 -W 1`, applies a
  two-second process timeout, and reuses an in-flight check for the same address.
- Missing ping responses are not definitive because a device may block ICMP.
- Local development requires the `ping` command. The Docker image installs it
  through Alpine's `iputils` package.
- `PASSCARD_ENCRYPTION_KEY` configures AES-256-GCM for Passcards. If it is empty
  or encryption fails, new field values use the legacy plaintext fallback.

## View Behavior

- The navigation highlights the current section in gold on its list, form, and
  details pages, using the shared theme.
- `index.ejs` displays only database-backed device values escaped by EJS.
- Search filters active devices by `name` and `type` only.
- Passcards search filters cards by `title` and displays 20 results per page.
- Passcards list rows display title, current field count, active or
  inactive status, and a confirmed permanent-delete action. Clicking a row
  opens its details page; the title is a link and the delete button keeps its
  separate action.
- The Passcard details page links back to the list and to the edit form. It
  displays the card status, optional notes, UTC timestamps, and current field
  values. Fields labeled `senha` or `password` (ignoring case and surrounding
  whitespace) start masked and have individual reveal buttons. Revealed values
  are masked again after five seconds. Inactive fields are struck through.
  Each field has its own copy button, which copies the full value without
  changing whether the field is masked.
- Cards independently show Font Awesome icon actions for `Ligar` when a MAC is
  available, `Local` for a local IP and port, `Externo` for an external IP and
  port, and `Editar` for every device.
- Cards display the device type plus optional MAC, local IPv4, external IPv4,
  and access port values when they exist.
- Access links use `http://IP:port`, `target="_blank"`, and
  `rel="noopener noreferrer"`.
- Icon-only actions keep descriptive `aria-label` and `title` attributes. The
  wake icon changes from `fa-power-off` to an animated `fa-spinner` while the
  request and optional ping polling are in progress.
- MAC devices receive optional online confirmation through local-IP ping polling.
- Permanent deletion uses browser `fetch` after a confirmation dialog.
- Passcard values can be viewed in the editor and read-only details page. When
  `PASSCARD_ENCRYPTION_KEY` is configured, the backend stores field values
  encrypted with AES-256-GCM and decrypts them for API output.
- Passcard forms require a title and do not display or submit groups. Each
  custom field requires a label and value, has an independent active/inactive
  status, and is ordered by its displayed position. After either form saves,
  it opens the details page with a success message.
- Keep pages functional on desktop and mobile and preserve the existing visual
  language unless a redesign is explicitly requested.

## Environment And Docker

- `.env` is ignored. Use `.env.example` as the variable reference.
- `DB_STORAGE` configures the SQLite file path and defaults locally to
  `wake-up-device.sqlite`.
- `WOL_BROADCAST_ADDRESS` configures the Wake-on-LAN broadcast target.
- `PASSCARD_ENCRYPTION_KEY` configures encryption for Passcards field values.
- The Docker `app` service runs with `network_mode: host` so Wake-on-LAN
  broadcasts leave the host's network interface directly instead of staying
  inside Docker's bridge network. It listens on host port `3000`.
- Compose stores `/data/wake-up-device.sqlite` in the `sqlite-data` volume and
  waits for successful migrations before starting the application service.

## Commands And Verification

- Install dependencies: `npm install`.
- Run with reload: `npm run dev`.
- Run without reload: `npm start`.
- Start the containerized app: `docker compose up --build`.
- Stop containers: `docker compose down`.
- Apply migrations: `npm run db:migrate`.
- Type-check: `npx tsc --noEmit`.
- `npm test` is a placeholder that exits with an error. Do not use it as a
  successful verification command.
- For EJS changes, render the affected template with representative values or
  exercise the relevant page in addition to type-checking.
- Passcards verification should include migration, list, create, show, search,
  pagination, update, delete, field validation/status/order, and
  encrypted-value round-trip checks.

## Security Constraints

- The application has no authentication, authorization, rate limiting, or CSRF
  protection. It must remain restricted to a trusted network unless those
  controls are added.
- Continue using parameterized Sequelize operations rather than constructing SQL
  from request values.
- Validate route IDs and all network addresses on the server.
