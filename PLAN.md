# Plan: Per-Workspace Themes MVP

## Context

This Obsidian plugin (Context Workspaces) already has the scaffolding for per-workspace themes -- `SpaceConfig` stores `theme`/`themeMode`, the create modal has a theme picker, and `switchToSpace()` calls `applySpaceTheme()`. But the theme lifecycle has bugs that make it unreliable: stale state across plugin reloads, async theme restore in synchronous `onunload()`, duplicated theme-setting code with divergent fallback chains, and a leaked interval. This plan fixes the theme path so the MVP works: **switch workspace = theme changes; unload plugin = original theme restored**.

Additionally, ~40% of the codebase is dead code (utility modules generated but never wired in). This plan removes it and adds required ABOUTME comments to all source files.

## Critical Files

- `src/main.ts` -- Plugin lifecycle, switchToSpace, applyCurrentSpaceTheme, interval leak
- `src/utils/obsidian-utils.ts` -- Theme backup/restore/apply, duplicated setTheme/setThemeTemporarily
- `src/types/index.ts` -- SpaceConfig, ThemeMode types
- `tests/mocks/obsidian.ts` -- Mock infrastructure (already has customCss.setTheme jest.fn)

## Phases

### Phase 1: Fix stale theme backup across plugin disable/enable

**Bug**: `originalObsidianTheme` / `originalObsidianThemeMode` are module-level `let`s (`obsidian-utils.ts:686-687`). ES modules stay cached, so these survive plugin disable/enable. `backupThemeState()` skips backup if non-null (line 696), meaning after re-enable the "original" theme is whatever the previous session's space had applied.

**Fix**: Call `clearThemeStateBackup()` in `onload()` before `backupThemeState()`. The clear function already exists (`obsidian-utils.ts:743-746`).

**Tests** (write first):
- After `backupThemeState` + `clearThemeStateBackup` + change theme + `backupThemeState`, backup reflects current theme not old one
- `restoreThemeState` after `clearThemeStateBackup` (no backup) is a no-op

**Files**: `src/main.ts` (1 line), `tests/theme-lifecycle.test.ts` (new)

---

### Phase 2: Fix async theme restore in synchronous onunload()

**Bug**: `onunload()` (`main.ts:148-155`) calls `restoreThemeState` inside a fire-and-forget `void (async () => { ... })()`. Obsidian's `onunload` is synchronous -- the plugin tears down before the promise resolves.

**Fix**: Create `restoreThemeStateSync(app)` in `obsidian-utils.ts`. The synchronous path already works -- `setThemeTemporarily` (line 499) is synchronous and uses the same fallback chain. The sync restore just needs to call the synchronous methods directly (customCss.setTheme for theme, body classList for mode). Config saving is unnecessary on restore since we're reverting to Obsidian's own config values.

Call `restoreThemeStateSync(this.app)` directly in `onunload()` -- no IIFE, no async.

**Reuse**: `setThemeTemporarily` (obsidian-utils.ts:499) and `setThemeModeTemporarily` (obsidian-utils.ts:553) are already synchronous. `restoreThemeStateSync` calls these with the backed-up values.

**Tests** (write first):
- `restoreThemeStateSync` calls `customCss.setTheme` with original theme
- `restoreThemeStateSync` sets body classes to original mode
- `restoreThemeStateSync` is a no-op when no backup exists
- Integration: onload backs up theme -> switchToSpace applies different theme -> onunload restores original

**Files**: `src/utils/obsidian-utils.ts` (new function), `src/main.ts` (replace IIFE), `tests/theme-lifecycle.test.ts`

---

### Phase 3: Fix setInterval leak in initializeWorkspaceSync()

**Bug**: `main.ts:797` calls `setInterval()` without storing the handle. Never cleaned up on unload. Duplicate intervals accumulate across disable/enable cycles.

**Fix**: Use Obsidian's `this.registerInterval(window.setInterval(...))` which auto-clears on unload.

**Tests** (write first):
- Verify `registerInterval` is called during init (mock plugin method)

**Files**: `src/main.ts` (1 line change), `tests/plugin-lifecycle.test.ts` (new)

---

### Phase 4: Consolidate duplicated theme functions

**Bug**: `setTheme` (line 275, async) and `setThemeTemporarily` (line 499, sync) have nearly identical 4-method fallback chains. Same for `setThemeMode` (line 379) and `setThemeModeTemporarily` (line 553). Bugs fixed in one diverge from the other.

**Fix**: Extract shared internal functions parameterized by `persist: boolean`:

```
applyThemeCore(app, themeName, persist: boolean): void  // sync
applyThemeModeCore(app, mode, persist: boolean): void   // sync
```

- `persist: true` -> save to vault config (what `setTheme`/`setThemeMode` do)
- `persist: false` -> apply without saving (what the "Temporarily" variants do)

Methods 1 and 2 in the fallback chain are identical between persist/non-persist -- only Method 3 differs. All callers (`setTheme`, `setThemeTemporarily`, `applySpaceTheme`, `restoreThemeStateSync`) delegate to these.

The async `setTheme`/`setThemeMode` wrappers remain async (for the config-save path) but call the shared core.

**Tests** (write first):
- `applyThemeCore` with persist=false: calls customCss.setTheme, does NOT call saveConfig
- `applyThemeCore` with persist=true: calls customCss.setTheme (and saveConfig on fallback path)
- Same pair for `applyThemeModeCore`
- Existing switchToSpace theme behavior still works

**Files**: `src/utils/obsidian-utils.ts` (refactor ~100 lines of duplication into ~50 shared lines), `tests/theme-lifecycle.test.ts`

---

### Phase 5: Simplify applyCurrentSpaceTheme()

**Bug**: `main.ts:519-546` has the same fire-and-forget async IIFE for theme restore. Also rethrows error at line 535 into a `setTimeout` callback (line 135) where it becomes an unhandled rejection.

**Fix**: After Phases 2 and 4, replace with direct synchronous calls:
- Space has theme -> call `applySpaceTheme` (already synchronous)
- Space has no theme -> call `restoreThemeStateSync`
- On error -> call `restoreThemeStateSync`, log, don't rethrow

**Tests** (write first):
- Space with theme configured -> theme applied
- Space with no theme -> original theme restored
- Theme application throws -> original theme restored, no error propagates

**Files**: `src/main.ts` (simplify ~30 lines to ~15), `tests/theme-lifecycle.test.ts`

---

### Phase 6: End-to-end theme switching tests

Write integration tests exercising the full flow with the mocked Obsidian API:

1. Create space with theme "catppuccin" -> switch to it -> verify `customCss.setTheme` called with "catppuccin"
2. Switch to space with theme "minimal" -> verify theme changes
3. Switch to space with no theme -> verify original theme restored
4. Rapid switching (3 spaces quickly) -> verify final theme matches final space
5. Full lifecycle: onload -> backup -> switch spaces -> onunload -> original theme restored

**Mock enhancements needed**: `mockApp.customCss.setTheme` should update `mockApp.customCss.theme` so subsequent `getCurrentTheme` calls return the set value. Add `titleEl` mock to Modal class.

**Files**: `tests/mocks/obsidian.ts` (enhance mock), `tests/theme-e2e.test.ts` (new)

---

### Phase 7: Remove dead code

Remove utility modules never imported by production code:
- `src/utils/error-handling.ts` -- ErrorLogger, safeExecute, etc. Only imported by tests.
- `src/utils/performance-monitor.ts` -- PerformanceMonitor, debounce, throttle, AsyncQueue. Only imported by tests.
- `src/utils/memory-management.ts` -- MemoryMonitor, ResourceManager, etc. Only imported by tests. Has side effects at module level (starts 30s polling timer on import).
- `src/utils/validation.ts` -- validateString, sanitizeString, escapeHtml, etc. Only imported by tests. Note: there's a *different* `validateSpaceConfig` in `space-utils.ts` that IS used -- keep that one.

Remove dead production code:
- `handleFileOpen()` in `main.ts` (registered listener that does nothing)
- `updateSidebarSpacesOptimized()` in `main.ts` (identical to `updateSidebarSpaces`)
- Remove the `file-open` event listener registration that calls handleFileOpen
- Unused `swiper` dependency from `package.json`

Remove test files that only test the deleted modules:
- `tests/stability.test.ts` (tests error-handling, memory-management, performance-monitor, validation)
- `tests/simple.test.ts` (tests `1+1=2` and string encoding -- not useful)

Translate Korean comments in `obsidian-utils.ts` and `tests/mocks/obsidian.ts` to English.

**Files**: Delete 4 util files, delete 2 test files, edit `main.ts`, edit `obsidian-utils.ts`, edit `tests/mocks/obsidian.ts`, edit `package.json`

---

### Phase 8: Add ABOUTME comments to all source files

Per project coding standards, all code files must start with a 2-line ABOUTME comment. Add to every `.ts` and `.tsx` file in `src/`.

**Files**: All files in `src/`

## Sequencing

| Phase | Depends On | Risk |
|-------|------------|------|
| 1 | None | Very low |
| 2 | Phase 1 | Low |
| 3 | None | Very low |
| 4 | Phase 2 | Medium |
| 5 | Phases 2, 4 | Low |
| 6 | Phase 5 | None (test-only) |
| 7 | None | Low |
| 8 | None | None |

Phases 1 and 3 are independent and can be done in parallel.
Phases 7 and 8 are independent of all other phases.
Phases 2 -> 4 -> 5 -> 6 must be sequential.

## Out of Scope

These issues exist but don't affect theme reliability. Defer to post-MVP:
- Sidebar 500ms polling (wasteful but functional)
- handleWorkspaceChange duplication with deletion-detection-utils
- Two different validateSpaceConfig functions

## Verification

After all phases:
1. `pnpm test` -- all existing + new tests pass
2. `pnpm build` -- compiles without errors
3. Manual in Obsidian:
   - Create space with Catppuccin theme (dark mode)
   - Create space with Minimal theme (light mode)
   - Switch between them -- theme and mode change instantly
   - Disable plugin -- original Obsidian theme restores
   - Re-enable plugin -- theme backup is fresh, switching still works
   - Disable/re-enable 3 times -- no duplicate intervals (check console for duplicate log messages)
