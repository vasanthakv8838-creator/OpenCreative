# OpenCreative

**A free, independent, open-source, local-first creative and productivity workspace.**

OpenCreative is a browser-based suite that combines creative editors, a local productivity workspace, document/spreadsheet interoperability, and independent portal tools. Capabilities vary by tool and browser; this is an actively developed project, not a complete replacement for professional desktop suites.

> OpenCreative is an independent project. It is not Adobe software, is not affiliated with Adobe, and does not contain Adobe source code or proprietary assets.

## What's implemented

| Area | Current capabilities |
| --- | --- |
| Creative Canvas | Layered 2D composition, moodboards, portable projects and PNG export |
| Creative Studio Pro | Local layered raster editing, paint/shape/text tools, adjustments, undo/redo and portable projects |
| 3D Scene Studio | WebGL primitive-based scene blockout, transforms, materials and portable scenes |
| Creative Lab | 2D character pose references, image-derived OBJ relief meshes, waveform-aware multitrack audio mixing with offsets/fades, color-key cutouts, video frame extraction, moodboards and 360° panorama viewing |
| 3D Character Pose Studio | Editable 3D-coordinate mannequin joints, camera orbit, depth controls, pose mirroring and JSON/PNG export |
| Video Studio | Multitrack local video/audio timeline, trimming, title overlays, portable projects and WebM export where supported |
| Productivity Workspace | Writer, multi-sheet spreadsheet, tasks, notes, calendar, forms and local backup |
| Office interoperability | DOCX import/export and XLSX multi-worksheet import/export with documented format limitations |
| Portal | Local drafts/contacts, calendar export, backup tools and RSS/Atom reader |
| Starter tools | Pixel/vector tools, audio recording and local PDF viewing |

This is an evolving feature set. See the sections below for per-tool limits, supported formats and browser caveats.

## Run locally

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. For microphone access and some browser APIs, use HTTPS or localhost.

No account or subscription is required. Most processing in this MVP happens locally in your browser. Browser codec and device API support varies, especially on mobile.

## Project files

- `index.html` — complete browser app
- `opencreative-command-center.html` — searchable suite launcher with local favourites, recent tools, categories, keyboard search and portable settings
- `creative-lab.html` — local-first pose, image-relief, waveform audio mixer, cutout, frame extraction, moodboard and panorama tools
- `character-3d-studio.html` — editable 3D-coordinate mannequin pose blocking with depth and camera controls
- `productivity.html`, `productivity-sheet-engine.js` and `productivity-interoperability.js` — local-first productivity suite and Office format helpers
- `portal.html`, `portal-enhancements.js` and `portal-news.js` — independent Yahoo-inspired portal, local drafts/contacts, calendar export, backup tools and RSS/Atom reader
- `LICENSE` — MIT License
- `.gitignore` — common local development exclusions
- `OpenCreative-v0.1.0.zip` — packaged v0.1.0 source bundle

## Roadmap

The current release is a starting point, not a complete replacement for professional creative applications. Planned areas include:

- Advanced photo editing, RAW development, layers, masks and color management
- Professional vector paths, typography and boolean operations
- Multitrack video editing, transitions, effects and export formats
- Multitrack audio editing, mixing and mastering
- Motion graphics, compositing, keyframes and tracking
- Multi-page publishing and print workflows
- PDF annotation and page editing
- 2D animation, rigging and sprite tools
- 3D modelling, materials and rendering
- Optional self-hosted sync and collaboration

## Principles

- Free to use, with no subscription gate in this project
- Local-first handling of user-selected files
- Original code, assets and interface design
- Open formats and modular development
- Respect for third-party licenses and intellectual property

## License

Released under the MIT License. See [LICENSE](LICENSE). Third-party libraries and assets added in the future must retain their own notices and compatible licenses.


## Why OpenCreative?

OpenCreative brings useful creative starter tools together in one browser-based workspace. It is designed to be free to use, local-first, built with original code, and developed openly so the project can grow with community contributions.

## Screenshots

Screenshots and product previews will be added here as the interface evolves. You can currently explore the tools by opening the app from this repository.

## How to Get Started

1. Open the repository's `index.html` file, or download/clone the repository.
2. Launch `index.html` in a modern web browser.
3. Choose a tool from the workspace and open a local file when needed.
4. For microphone access and browser features that require a secure context, run the app through HTTPS or localhost.

Some features depend on browser and device support. Keep your original files safe and test exports before relying on them for important work.

## Project Tagline

**OpenCreative — One creative universe. Countless possibilities. Free and open source.**

## Join the Community

OpenCreative grows through feedback and contributions. You do not need to be an expert developer to help.

- **Report a bug:** [Open a bug report](../../issues/new?template=bug_report.md)
- **Suggest an idea:** [Request a feature](../../issues/new?template=feature_request.md)
- **Contribute code or documentation:** Read [CONTRIBUTING.md](CONTRIBUTING.md).
- **Community standards:** Read our [Code of Conduct](CODE_OF_CONDUCT.md).
- **Get help:** See [SUPPORT.md](SUPPORT.md).
- **Discuss the roadmap:** Visit [GitHub Discussions](../../discussions) when enabled.

Good first contributions include improving documentation, testing a tool in another browser, reporting a reproducible bug, and suggesting a focused improvement.



## Creative Canvas

Open `creative-workbench.html` from the studio home to use the local-first Creative Canvas:

- **2D Composer:** combine imported images, editable text and rectangle layers on a configurable canvas; drag layers to position them, reorder, duplicate, hide, delete and adjust opacity, blend modes, brightness, contrast, saturation, blur, color and text size.
- **Moodboard:** collect local reference images and attach notes to each item.
- **Portable projects:** export and reopen editable JSON projects with embedded image data; export final compositions as PNG. Projects are also autosaved in the current browser when storage allows. The page is included in the service-worker app shell for offline reopening after it has been cached.
- **Limits:** image imports are capped at 15 MB per file, project imports at 40 MB, and canvas dimensions at 4,096 × 4,096. This is a focused 2D compositor and reference board, not yet a full professional photo editor, 3D scene editor or AI generator. It does not upload user files or include cloud collaboration.


## Creative Studio Pro

Open `studio-pro.html` for a standalone local-first layered image editor. It adds editable paint/image/text/shape layers, layer visibility and ordering, opacity and blend modes, brush and eraser tools, line/rectangle/ellipse drawing, text placement, brightness/contrast/saturation/blur adjustments, canvas resizing and background color, undo/redo history, autosave, portable JSON project import/export, and PNG export. Imported images are limited to PNG, JPEG and WebP at 15 MB each; project files are limited to 40 MB and 100 layers; canvas dimensions are capped at 4,096 × 4,096. Projects are stored in this browser when local storage is available. This is a practical raster compositor, not yet a full RAW/photo retouching suite or a vector path editor. The page is included in the service-worker shell for offline reopening after caching.

## Productivity Workspace

Open `productivity.html` or choose **Productivity Workspace** from the home page to use the local-first productivity apps:

- **Writer:** rich-text editing with HTML, TXT and DOCX export.
- **Sheets:** multiple worksheets, cell bold/italic and text/fill colors, alignment, row filtering, sorting by the selected column, formula bar, CSV import/export, and XLSX workbooks with multiple sheets.
- **Tasks:** add, complete, due-date and delete tasks.
- **Notes:** create, edit, search and delete notes.
- **Calendar:** create local events and export an ICS calendar.
- **Forms:** create a one-question form, collect local responses and export responses as CSV.
- **Backup:** export or import a JSON backup of the productivity workspace.

Productivity data is stored in the current browser's local storage. It is not synced to a server. Export backups regularly; clearing browser data can erase local content. This release does not include accounts, cloud sync, realtime collaboration, hosted email/meetings, or full DOCX/XLSX/PPTX compatibility. Use HTTPS or localhost for best browser support.

### Office document interoperability

- **Writer:** import `.docx` files in the browser and export Writer content as `.docx`, HTML, or TXT. DOCX import/export supports paragraphs, Heading 1–6, bold/italic/underline, basic ordered or bulleted lists, and simple tables. Exported tables include basic borders and shaded header cells. Writer can insert a 3 × 3 starter table for editing. DOCX import retains safe HTTP(S), `mailto:`, and valid internal bookmark-fragment links; bookmark targets from Word `w:bookmarkStart` elements are restored to matching converted paragraph content in document order, including repeated text where the converted paragraph order matches. Unsafe or invalid link schemes are discarded during sanitization. DOCX export emits safe external HTTP(S) and `mailto:` links as Word relationships and exports valid paragraph-level HTML IDs as Word bookmarks. Complex nested structures, ambiguous structural mappings, and full hyperlink formatting round-tripping are not guaranteed.
- **Sheets:** import and export multi-worksheet `.xlsx` workbooks. Import retains cell coordinates even when a worksheet's used range does not begin at A1, keeps formula expressions (including translated shared-formula followers when ExcelJS resolves them), retains cached cell error values as visible error text, and restores bold/italic, font color, fill color, horizontal alignment, thin-border indicators and supported number/date/time formats.
- XLSX import and export use ExcelJS to read and write supported cell data-validation rules (list, whole, decimal, date, text-length and custom types, supported operators and prompt/error messages). Validation-only cells are included when determining imported worksheet dimensions, so rules on otherwise-empty cells are not dropped. Supported cell formatting (bold, italic, font color, solid fill, horizontal alignment, thin cell borders, and number/integer/percent/₹ currency, date, date-time and time formats) alongside values and formulas. Shared-formula followers are imported as translated cell-relative formula expressions when ExcelJS can resolve them; unsupported or malformed formula constructs are not guaranteed to round-trip. Numeric values are written as numeric cells when one of these formats is selected. Before download, OpenCreative reopens the generated workbook and verifies worksheet count, non-empty values/formulas and supported styles. Invalid or duplicate worksheet names are sanitized in the exported copy. Formulas are stored as formulas and marked for recalculation when opened in a compatible spreadsheet app; ExcelJS does not calculate formula results itself. The local formula parser also evaluates bounded-range `COUNTIF` and `SUMIF` criteria, including basic `*` and `?` text wildcards; it remains a supported subset rather than a full Excel calculation engine.
- DOCX import uses Mammoth.js 1.13.1 (BSD-2-Clause); DOCX packaging uses JSZip; XLSX import and export use ExcelJS. These browser libraries load on demand from their public CDNs. Mammoth output is passed through OpenCreative's HTML sanitizer before it reaches the editor; external file access is not enabled. The dependency is pinned to a patched release rather than an unversioned CDN URL.
- **Import protection:** before a DOCX or XLSX import replaces the currently open document or workbook, OpenCreative asks for confirmation and reminds the user to export a backup. Cancelling leaves the current workspace content untouched.
- The selected document/workbook is processed in the browser. OpenCreative does not upload its contents to an OpenCreative server. Loading the libraries does make a request to the relevant CDN. The legacy spreadsheet bootstrap no longer evaluates formula text as JavaScript; the active worksheet engine uses its restricted formula parser.
- **Regression checks:** serve the repository over HTTP(S) and open [tests/office-interoperability.html](tests/office-interoperability.html). It creates in-memory DOCX/XLSX documents and an independently assembled two-sheet XLSX fixture, then exercises production import/export paths. Checks cover worksheet values, formulas, sparse cell coordinates, supported styles and number/date/time formats, DOCX headings/emphasis/tables, archive structure, missing package parts, suspicious compression ratios, and that non-applying imports do not alter the active workbook. It does not change the current workbook or local productivity data. A network connection is required for the browser libraries loaded from CDNs.
- **Automated browser run:** `.github/workflows/office-interoperability.yml` runs the same regression page in headless Chromium on relevant pushes and pull requests. The runner starts a temporary local HTTP server and tests generated DOCX/XLSX fixtures without changing browser-saved user data. It requires the public browser-library CDNs to be reachable. To run locally, install Playwright (`npm install --no-save --no-package-lock playwright@1.56.1`), install Chromium (`npx playwright install chromium`), then run `node tests/run-office-regression.mjs`.
- **Compatibility limits:** this is not a full Microsoft Office renderer. DOCX import/export focuses on text, paragraphs, headings, basic emphasis, lists and simple tables. Merged cells, table layout fidelity, images, hyperlinks, headers/footers and complex page layouts are not reliably preserved. XLSX does not support macros, external links, charts, pivot tables, arbitrary custom number/date/time formats or the full Excel function set. Exported formatting is limited to bold, italic, font color, solid fill, horizontal alignment, thin cell borders and the supported number/integer/percent/₹ currency/date/date-time/time formats; row/column sizing and advanced styles are not preserved. Supported cell data-validation rules are preserved during XLSX import/export but are not yet enforced by the in-app grid editor. Date serials are displayed in UTC to avoid device time-zone shifts. Formula calculations are evaluated by OpenCreative's local formula engine. The `IF` function evaluates only its selected result branch, so errors in an unselected branch do not affect the result; errors in the condition still propagate. Division and modulo by zero return `#DIV/0!`, and formula errors propagate through arithmetic, comparisons and supported aggregate functions; supported functions include SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, IF, AND, OR, NOT, ROUND, ABS, SQRT, POWER, CONCAT, CONCATENATE, LEN, LEFT, RIGHT, MID, TRIM, PROPER, UPPER and LOWER, plus cell references, ranges and arithmetic/comparison operators. Conditional aggregate support includes COUNTIF, SUMIF, AVERAGEIF and COUNTIFS, with text/numeric comparison criteria and basic `*`/`?` wildcards; AVERAGEIF, COUNTIFS, SUMIFS and AVERAGEIFS require matching range dimensions; SUMIFS and AVERAGEIFS accept multiple range/criterion pairs. Imported formula expressions are preserved, but unsupported formula names return `#NAME?`; malformed or otherwise unsupported formula syntax can display `#ERROR`.
- **Import limits:** DOCX files up to 15 MB; XLSX files up to 25 MB, 50 worksheets, 5,000 rows and 256 columns per sheet, and 250,000 cells across the workbook. These are app-level limits, not guarantees against every malformed or unusually compressed Office file.
- Before parsing, DOCX and XLSX ZIP packages are checked for their required main document/workbook parts, unsafe entry paths (including original traversal paths retained by JSZip after path normalization), excessive entry counts, oversized expanded entries, total expanded size and unusually high compression ratios. This reduces exposure to malformed packages and ZIP bombs, but is not a substitute for keeping the browser and bundled libraries updated.
- If a CDN is unavailable or the device is offline, existing local Writer/Sheets features continue to work; Office import/export will be unavailable until the library can load.

### Spreadsheet engine

Importing a CSV now asks for confirmation before replacing the selected worksheet and clearing its cell formatting; cancelling keeps the existing sheet unchanged.

The Sheets workspace supports multiple named worksheets, adding/renaming/deleting sheets, a formula bar, cell bold/italic, text and fill colors, alignment, thin borders, number/date/time formats, sorting by the selected column, and live row filtering. The formula parser supports Excel-style numeric error results: invalid text arithmetic returns #VALUE!, invalid numeric results (such as square root of a negative number or overflow) return #NUM!, and existing errors continue to propagate. Cell references outside Excel's worksheet grid (columns A–XFD and rows 1–1,048,576) return #REF! instead of a generic parser error. Formula ranges are capped at 10,000 cells per expression; larger ranges return #NUM! before iteration. Supported aggregate functions (SUM, AVERAGE, MIN, MAX, COUNT and COUNTA) consume ranges lazily without allocating a range-sized intermediate array, improving memory use on mobile browsers. The streaming evaluator preserves range-limit errors as #NUM! rather than swallowing them during aggregation; other range-consuming functions retain the existing cap. Formula expressions can also contain literal error tokens such as #REF!, #VALUE!, #DIV/0!, #NAME?, #NUM! and #N/A; these are parsed as spreadsheet errors and propagate through supported calculations. Direct and indirect circular cell-reference chains are detected and return the app-specific #CYCLE error instead of recursing indefinitely. It supports cell references, ranges, arithmetic and comparisons, plus SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, IF, AND, OR, NOT, ROUND, ABS, SQRT, POWER, CONCAT, CONCATENATE, LEN, LEFT, RIGHT, MID, TRIM, PROPER, UPPER and LOWER. XLSX import/export includes all worksheets and formula expressions. Import restores bold, italic, font color, solid fill, horizontal alignment, thin-border indicators and supported number/date/time formats; export writes bold, italic, font color, solid fill, horizontal alignment, thin cell borders, and number/integer/percent/₹ currency/date/date-time/time formats. Export reopens the workbook and verifies values, formulas and supported styles before download. Formulas are flagged for recalculation by compatible spreadsheet apps; OpenCreative does not calculate them inside the exported file. Exact Excel style fidelity, merged cells, custom date/time formats, charts, pivot tables, macros, external workbook links and advanced Excel functions are not supported. XLSX import and export use ExcelJS, loaded from its public CDN.


### All-in-One Portal

Open `portal.html` for an independent Yahoo-inspired dashboard with news discovery links, a browser-based RSS/Atom reader, web search, live weather lookup via Open-Meteo, finance watchlist shortcuts, mail-provider links, local calendar events and notes, a local contacts book, and an email draft desk. The feed reader supports direct HTTPS RSS/Atom subscriptions, refresh, headline/summary search, a local reading list, and OPML import/export. It does not use a proxy: publishers must allow browser cross-origin (CORS) requests, so some feeds may not load from a static site. Feed URLs are fetched without credentials and are not sent to a third-party proxy. Drafts can be saved on this device, opened in the configured email app with a `mailto:` link, or downloaded as `.eml`; OpenCreative does not access mailboxes or send messages. Calendar events can be exported as `.ics`, and portal data can be exported or merged from a JSON backup. It does not copy Yahoo's proprietary code, provide brokerage quotes, or connect to personal accounts. Weather and feed refresh require an internet connection; personal portal data stays in this browser's localStorage.


### Installable offline workspace

The Productivity Workspace includes a progressive web app (PWA) manifest and a same-origin service worker. When served from HTTPS or localhost, supported browsers can offer installation and cache the workspace shell for repeat/offline launches. The service worker uses a versioned cache, refreshes navigation requests from the network with a cached fallback, and caches successful same-origin static assets. Third-party Office libraries are loaded from public CDNs on demand and are not guaranteed offline; DOCX/XLSX import/export therefore still requires those libraries to be available at least once and may be unavailable offline. Browser support for installation and iOS home-screen behavior varies. Local workspace data remains in browser storage and is not uploaded or synchronized.


### Backup integrity and recovery

- Workspace backups are exported as versioned JSON envelopes with an export timestamp and app identifier; the importer also accepts the earlier plain JSON backup format.
- Imports enforce a 20 MB file limit and validate the required Writer, task, notes, calendar, forms and spreadsheet sections before changing current data. Worksheet collections and cell dimensions are bounded to reduce accidental memory exhaustion from malformed files.
- Before a confirmed restore/import, OpenCreative stores the current valid workspace as a browser-local recovery snapshot. The **Recover previous** control can restore that snapshot after confirmation. Recovery snapshots are stored in this browser only; clearing site data or storage pressure may remove them.
- Importing replaces the current workspace only after validation and explicit confirmation. This is not a substitute for exporting independent backups to another safe location.


### Mobile and keyboard access

The Productivity Workspace uses a compact horizontal workspace navigation on narrow screens, larger touch targets for key controls, visible keyboard focus, a skip-to-workspace link and reduced-motion preferences. Use **Ctrl+S** (or **Command+S** on macOS/iPad keyboards) to request an immediate local save; automatic saving remains enabled. Layout and installation behavior vary by browser, and iPhone Safari should be tested on the target device before relying on it for critical work.


## 3D Scene Studio

Open `scene-studio.html` from the home page to use the local-first WebGL Scene Studio. It provides a real-time 3D viewport with cube, sphere and ground-plane primitives; orbit/perspective camera controls; front, side and top views; editable object position, rotation and scale; per-object material colors and roughness; visibility, duplicate/delete, grid and lighting controls; background and ambient-light settings; validated portable `.ocscene` JSON import/export; and PNG viewport export. Scene imports are limited to 5 MB and 200 objects. This is a scene-blockout/composition tool, not a full mesh modeller, character rigging system, physically based renderer or AI image/video generator. It uses native WebGL with no third-party runtime dependency and is included in the offline app shell. WebGL availability and performance depend on the browser and device.

## Competitive direction

OpenCreative is being developed as an integrated, local-first creative workspace. The current implementation now includes layered 2D editing and a separate real-time 3D scene blockout tool alongside its existing productivity and portal apps. AI generation, full multitrack video/audio editing, professional vector path editing, advanced 3D modelling and realtime collaboration remain future work; they are not represented as implemented features.


## Multitrack Video Studio

Open `video-studio.html` for the local-first multitrack video editor. It imports local video and audio files, supports multiple clips on video/audio lanes, clip reordering, in/out trimming, per-clip volume and fit mode, title overlays, 720p/1080p/square/portrait output canvases, portable `.ocvideo` project files with embedded local media, and WebM export through the browser's MediaRecorder/Web Audio APIs. Limits are 40 MB per imported asset, 100 MB per portable project and 40 clips per track. The export uses browser-supported WebM codecs and performance; verify the downloaded file and retain originals. This is an early timeline editor, not yet a professional nonlinear editor: it does not currently include transitions, keyframe animation, advanced color grading, proxy media, native project interchange or guaranteed iOS/Safari export. Local media is processed in the browser and is not uploaded to an OpenCreative server.


## Latest verified browser test run

The GitHub Actions workflow **Creative Canvas and Office regression** completed successfully on 25 December 2026 (run #119, commit `4aef249bdc4f44abd4dead4d161459828cbee2e6`). The run used headless Chromium on a GitHub-hosted Ubuntu runner. The recorded jobs passed, including:

- Productivity and Creative Canvas unit/regression checks
- Creative Studio Pro browser smoke test
- 3D Scene Studio browser smoke test
- Multitrack Video Studio browser smoke test
- Storyboard & Continuity Studio browser smoke test
- 3D Character Pose Studio browser smoke test
- Creative Canvas browser smoke test at a 390 px mobile viewport, covering layers, text, moodboard, PNG export and editable project export
- OpenCreative API integration browser smoke test
- OpenCreative Command Center browser smoke test and unit coverage
- DOCX/XLSX Office interoperability regression tests

This is the latest recorded automated Chromium result for the listed commit. It confirms the tested flows on that CI runner only; it is not a physical-device test and does not certify iPhone Safari, every browser, every device, or every workflow. If a user still encounters a Canvas failure, the exact browser/device and error are needed to reproduce a different failure. See the [workflow run and job details](https://github.com/vasanthakv8838-creator/OpenCreative/actions/runs/51787268403).


## Storyboard & Continuity Studio

Open `storyboard-studio.html` from the home screen to plan a production shot by shot:

- Create reorderable shot cards with reference images, action descriptions, framing, lens, camera movement and duration.
- Maintain a production bible for characters, locations and props, with visual descriptions and continuity rules.
- Run continuity checks for missing locations, character/prop references, action descriptions and continuity notes.
- Export and import portable `.ocstory` project files, export a shot-list CSV, and print the storyboard or production breakdown to PDF using the browser print dialog.
- Work locally in the browser; reference images are embedded in the exported project.

This is a production-planning and storyboard tool, not an AI image/video generator or a 3D character-pose engine. Reference images are limited to 4 MB each; project import is limited to 18 MB. Export backups regularly. No cloud sync is included.


### DOCX hyperlink export

Writer exports safe external HTTP(S) and `mailto:` hyperlinks as Word hyperlink elements backed by external relationships in the DOCX package. Invalid or unsupported destinations are exported as visible link text without an active destination. DOCX import also preserves syntactically valid local bookmark fragments (for example, `#chapter_2`) as fragments instead of rewriting them into links to the workspace page. Bookmark targets are not yet emitted during DOCX export, so internal bookmark navigation is not yet round-tripped.


### DOCX internal bookmark export

Writer exports safe internal fragment links (for example, `#chapter_2`) as WordprocessingML hyperlink anchors and emits matching `w:bookmarkStart` / `w:bookmarkEnd` targets for valid element IDs on top-level document blocks. These bookmarks are retained within the generated DOCX package and do not create external relationships. This is a focused subset of Word bookmark support; nested bookmark targets and full document-wide bookmark fidelity are not yet guaranteed.


DOCX import restores safe internal bookmark targets from Word `w:bookmarkStart` markers by matching Word paragraphs to converted Writer blocks in document order. Each converted block is consumed at most once, so repeated paragraph text can retain the bookmark on its corresponding occurrence instead of being treated as inherently ambiguous. List items containing paragraph blocks are not double-counted. The HTML sanitizer retains only conservative IDs on paragraph, heading and list-item targets, while discarding unrelated imported attributes. Bookmark names are restricted to a conservative identifier character set; paragraphs without a corresponding converted block remain unassigned. This is a focused bookmark-navigation implementation, not a complete Word field, range or nested-bookmark implementation.

### Recent spreadsheet formula updates

The spreadsheet formula engine now also supports **SUMIFS** and **AVERAGEIFS** for conditional aggregation across multiple criteria. Both functions accept a sum/average range followed by one or more range-and-criterion pairs (for example, `=SUMIFS(C2:C5,A2:A5,"Apples",B2:B5,">10")`). Each criteria range must contain the same number of cells as the result range; mismatched dimensions return `#VALUE!`. `AVERAGEIFS` returns `#DIV/0!` when no numeric cells satisfy all criteria. The Office interoperability regression page includes checks for multiple criteria, range-size mismatches and no-match averages. The SUMIF regression expectation for values greater than 10 is 39.

## Creative Lab

Open \`creative-lab.html\` from the home page for additional local-first creator workflows:

- **Character Pose Reference:** drag joints on a 2D mannequin, mirror a pose, and export PNG or editable JSON pose data. This is a 2D blocking/reference tool, not a full 3D rig or animation system.
- **Image-to-3D Relief:** convert image luminance into a triangulated height-field mesh and export Wavefront OBJ. This produces a relief surface, not an AI-generated watertight object or detailed full 3D reconstruction.
- **Multitrack Audio Mixer:** import multiple local audio tracks, adjust gain and stereo pan, mute tracks, trim their ends, play a browser mix and render a stereo WAV file. Codec support and memory limits depend on the browser and device.
- **Background Cutout:** select a uniform background color and remove matching pixels to transparent PNG. This is color-keying, not semantic AI background removal; it works best on evenly colored backgrounds.
- **Video Frame Extractor:** seek a local video and export the current frame as PNG.
- **Moodboard:** collect local image references with notes and export/import a portable JSON board.
- **360° Panorama Viewer:** drag horizontally through an equirectangular panorama. It is a simple viewer, not a generated or navigable 3D world.

Creative Lab processes selected media in the browser and does not upload it to an OpenCreative server. The app imposes practical per-file limits on selected tools; keep independent copies of important source media and exported projects. Use a current browser and HTTPS or localhost for microphone/audio APIs where required. Touch interactions are supported by pointer events, but iPhone Safari and other physical devices still need dedicated testing.

**AI-provider-dependent capabilities are not included as working generators yet.** Text/image-to-image generation, AI video generation, AI music/speech generation, semantic background removal, and model-generated full 3D meshes require a secure backend, provider credentials, model selection, usage controls and privacy review. Creative Lab deliberately does not display fake generation controls or embed secret API keys in browser code.



## Secure AI provider gateway

The optional `creative-api/` Node.js service defines an authenticated, provider-neutral server endpoint for image, video, music, speech, semantic background removal, image-to-3D, pose and scene generation. It validates request sizes and prompts, applies basic per-client rate limits, validates returned asset MIME types, and keeps provider credentials on the server. See [CREATIVE_AI_INTEGRATIONS.md](CREATIVE_AI_INTEGRATIONS.md) for setup and the adapter contract. **No AI provider is connected by default**, and the Creative Lab browser UI is not yet wired to this gateway; real generation requires a provider adapter, credentials, deployment hardening and usage controls. Run its tests with `node --test creative-api/server.test.mjs`.


## 3D Character Pose Studio

Open `character-3d-studio.html` to pose an articulated mannequin in 3D coordinates. Drag joints to adjust the pose, drag empty canvas space to orbit the camera, change the selected joint's depth, mirror the pose, and export PNG references or editable `opencreative-3d-pose-v1` JSON. The tool is dependency-free and runs locally. It is a 3D blocking/reference editor, not a skinned character mesh, inverse-kinematics solver, motion-capture system, rigging/weight-painting tool or animation timeline. Dedicated 3D animation and glTF character import/export remain future work.


## OpenCreative API integration

The home page now includes an **OpenCreative API** integration screen at `creative-api-integration.html`. Connect an authorized deployed API base URL and access token, test the connection, choose an image/video/music/speech/background-removal/image-to-3D/pose/scene capability, submit a prompt with optional local reference files, and view returned media assets. The API URL is stored locally and the bearer token is kept only in tab-scoped session storage. The app does not request or store third-party provider keys.

**Public access note:** the integration UI is part of the public OpenCreative app, but the project does not operate a shared public AI endpoint. An API owner must deploy the Node.js gateway, connect a real provider adapter, configure HTTPS and the exact `OPENCREATIVE_ALLOWED_ORIGINS` CORS allowlist, and manage access tokens, quotas and provider billing. See `CREATIVE_AI_INTEGRATIONS.md`.


## OpenCreative Command Center

Open `opencreative-command-center.html` from the home page to search the existing suite by tool name, capability or workflow. Pin frequently used tools, revisit recently opened tools, filter by category, and use Ctrl/⌘+K to jump to search. Launcher preferences are stored in this browser and can be exported/imported as a small JSON settings file. The Command Center is a launcher and preference manager; it does not claim that separate editors share live project state or that cloud collaboration is active.


### Recent spreadsheet formula updates

The local spreadsheet engine now supports additional common text functions: `LEFT`, `RIGHT`, `MID`, `TRIM`, `PROPER` and `CONCATENATE`. Extraction lengths and positions are validated, and invalid positions return `#VALUE!`. The Office regression suite exercises normal and boundary cases for these functions. This remains a documented subset of Excel formulas, not a complete calculation engine.


### Cross-worksheet formula references

OpenCreative Sheets supports direct cross-worksheet cell references and bounded ranges in formulas, including unquoted names such as `=Sales!B2`, ranges such as `=SUM(Sales!B2:B20)`, and quoted names containing spaces such as `='Quarter 1'!A1`. Sheet-name matching is case-insensitive. References to missing worksheets return `#REF!`, and circular references spanning worksheets return `#CYCLE`. Cross-sheet range endpoints must refer to the same worksheet. This is a practical subset of spreadsheet reference syntax, not full Excel formula compatibility.

**XLSX merged cells:** XLSX import/export preserves merged-cell range metadata, and the Sheets grid renders imported merged ranges with their row and column spans. Merged ranges are retained during workbook round trips; creating or editing merge ranges directly in the Sheets UI is not yet exposed.
