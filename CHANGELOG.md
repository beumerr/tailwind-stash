# Changelog

All notable changes to the Tailwind Stash extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.3.1] - 2026-12-19

### Internal

- Bundled the pending Dependabot updates: `oxlint` (1.58 → 1.78), `oxfmt` (0.43 → 0.63), `vitest` and `@vitest/coverage-v8` (→ 4.1.10), `tailwindcss` and `@tailwindcss/cli` (→ 4.3.3), `preact` (→ 10.29.8), `esbuild` (→ 0.28.2), `tsx` (→ 4.23.12), `@vscode/test-electron` (2 → 3), `eslint-plugin-perfectionist` (→ 5.10.1), `eslint-plugin-better-tailwindcss` (→ 4.7.0), and the `actions/checkout` and `actions/setup-node` workflow actions (6 → 7)
- Disabled `no-underscore-dangle`, which `oxlint` 1.78 newly pulled into an enabled category, to preserve the deliberate leading-underscore convention (the VS Code `_onDidX` emitter idiom and test-mock backing fields)
- Hoisted a test helper to satisfy `unicorn/consistent-function-scoping`
- Grouped Dependabot updates into a single monthly pull request per ecosystem to reduce churn

## [0.3.0] - 2026-08-17

### Changed

- **Collapsed classes now stay collapsed while you edit elsewhere on the same line.** Previously the cursor landing anywhere on the line expanded them, which made folding feel unstable while editing tag names and neighbouring attributes. Set `tailwindStash.unfoldBehavior` to `line` to restore the previous behavior (#60)

### Added

- `tailwindStash.unfoldBehavior` setting — `range` (default) expands a class string only when the selection reaches it, `line` expands from anywhere on the line (#60)
- Warning when a `supportedFunctions` entry contains an invalid regex, instead of ignoring it silently (#44)

### Fixed

- The empty state in the class editor panel is now announced to screen readers (#43)

### Internal

- Upgraded to TypeScript 6.0, which no longer auto-discovers `@types`, so both tsconfigs now declare `types` explicitly (#62)
- Bundled nine dependency updates: oxfmt, oxlint, esbuild, eslint-plugin-perfectionist, happy-dom, vitest, @vitest/coverage-v8, tailwindcss and @tailwindcss/cli (#61)
- Fixed two `oxlint` rule names that were silently inert — `object-shorthand` is not an oxlint rule, and `unicorn/prefer-modern-math-api` was missing its plural (#61)
- Gave the sandbox its own tsconfig and ambient types, clearing the `react/jsx-runtime` errors on the fixtures (#64)
- 359 unit tests, up from 341

## [0.2.5] - 2026-03-14

### Fixed

- Fix panel not recovering classes after switching to non-editor views (Extensions, Terminal) and back
- Fix stale content key preventing full panel update when webview is recreated without an active editor
- Add `onDidChangeViewState` handler to force panel resend when it becomes visible after being hidden

### Added

- 4 new regression tests for panel recovery scenarios (338 total)

## [0.2.4] - 2026-03-14

### Fixed

- Fix class editor panel losing connection when switching editors or opening new tabs (#20)
- Fix decorations only appearing on the active editor — now all visible editors in split view are decorated
- Eliminate race condition where the panel could read stale ranges before FoldingManager had processed the new editor

### Added

- FoldingManager emits `onDidUpdateRanges` event so consumers react to genuine range changes, not stale cache
- Manual testing sandbox (`sandbox/`) with 7 fixture files covering edge cases — F5 opens it automatically
- 2 new unit tests (334 total)

## [0.2.3] - 2026-03-13

### Changed

- Bump oxlint 1.51.0 → 1.55.0
- Bump oxfmt 0.36.0 → 0.40.0
- Bump esbuild 0.27.3 → 0.27.4
- Bump preact 10.28.4 → 10.29.0
- Bump vitest 4.0.18 → 4.1.0
- Bump @vitest/coverage-v8 4.0.18 → 4.1.0
- Bump happy-dom 20.8.3 → 20.8.4

## [0.2.2] - 2026-03-10

### Fixed

- Color picker swatches no longer leave empty spaces when class strings are collapsed

## [0.2.1] - 2026-03-09

### Added

- README documentation for placeholder labels, expand command, and new settings

### Changed

- Extract `escapeRegex` to shared utils module, reuse across classContext and classDetector
- Add `mockConfig` test helper to deduplicate config overrides across test files
- Export shared test interfaces (`PlaceholderDecoration`, `HoverDecoration`) from vscode mock
- Update extension tests to verify all 7 commands and 9 subscriptions

## [0.2.0] - 2026-03-09

### Added

- Configurable placeholder labels: map short names to class strings via `placeholders` setting
- Smart fold display: matched placeholders shown as labels (e.g. `btn flex-center +2`) with multi-match support
- Configurable placeholder format via `placeholderFormat` setting (default: `{keys} +{rest}`)
- Expand Placeholder command (`Alt+Shift+X`): replaces a placeholder key with its full class string inside class attributes
- Autocomplete suggestions for placeholder keys inside class attributes and supported function calls
- Shared `classContext` module to deduplicate class attribute detection logic
- 30 new tests (327 total unit tests)
- E2E smoke tests for new command and configuration defaults
- E2E tests in publish workflow (min version + stable)

### Changed

- Branch protection enabled on master with required status checks (build, E2E)
- Disable installed extension in debug launch config to prevent conflicts

### Fixed

- Remove `settings.local.json` from git tracking (user-specific file)

## [0.1.5] - 2026-03-07

### Fixed

- Fix stale ranges corrupting document text (eating `">`) when editing classes in the panel
- Fix panel showing "No Tailwind classes detected" on open (webview ready race condition)
- Fix 150ms click delay when expanding collapsed class strings
- Fix duplicate/multiplied classes caused by `activeTextEditor` being undefined while webview is focused
- Fix cursor jumping and content reverting when typing or deleting in the panel textarea
- Fix empty-line cursor jump caused by no-op edit cycles between panel and editor

### Added

- 23 regression tests covering all fixed bugs (290 total tests)

## [0.1.4] - 2026-03-07

### Fixed

- Publish to Open VSX (namespace registration + workflow fix)

## [0.1.3] - 2026-03-07

### Fixed

- Fix `ovsx publish` command in publish workflow (unsupported `--no-update-package-json` flag)

## [0.1.2] - 2026-03-07

### Fixed

- Fix extension failing to activate when installed from Marketplace due to `.vscodeignore` excluding runtime modules (`out/core/`, `out/utils/`)

### Added

- Packaging safety test that verifies `.vscodeignore` does not exclude required runtime files

## [0.1.1] - 2026-03-06

### Changed

- Unified test scripts: `npm test` now runs both unit and E2E tests
- Bumped GitHub Actions to checkout@v6 and setup-node@v6
- Bumped `@types/node` and `glob` dependencies
- Fixed child process deprecation warning in build script
- Added extension icon and Marketplace badges
- Added demo gif to README
- Improved Marketplace discoverability with better keywords and gallery banner

## [0.1.0] - 2026-03-06

### Added

- Demo gif in README
- Horizontal collapse of Tailwind CSS class strings with configurable placeholder styles (`count`, `count-long`, `empty`)
- Automatic collapse on file open (`foldByDefault` setting)
- Configurable minimum class count threshold before collapsing
- Cursor-line auto-expand: the line with the cursor always shows full classes
- Hover tooltips showing all classes on collapsed strings
- Class Editor Panel: editable side panel showing all Tailwind classes organized by element
- Bi-directional sync between the editor and the panel
- Click element header in panel to jump to source location
- Active element highlighting as cursor moves
- Panel auto-scrolls to active card (`scrollPanelOnEditorSelect` setting)
- Editor scrolls to element when selecting a panel textarea (`scrollEditorOnPanelSelect` setting)
- 6 commands: Toggle Collapse, Collapse All, Expand All, Show/Hide/Toggle Class Editor Panel
- 5 default keyboard shortcuts (`Alt+Shift+T/C/E/P/L`)
- All keyboard shortcuts configurable via settings
- Support for utility functions: `cn()`, `clsx()`, `cva()`, `cx()`, `twMerge()`, `twJoin()`, `classNames()`, `classnames()`
- Custom function support with regex patterns (`supportedFunctions` setting)
- Support for HTML, JavaScript, JSX, TypeScript, TSX, Vue, Svelte, Astro, PHP
- Experimental extra language support via `extraLanguages` setting
- Appearance customization: folded text color, element text color, active card border color, textarea focus background
- CI pipeline with Node 20/22 matrix, VS Code 1.66.0 + stable E2E tests, branch name validation
- Dependabot for npm and GitHub Actions dependency updates
