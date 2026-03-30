// ABOUTME: Obsidian API interactions - workspace CRUD, theme management, workspace load monitoring.
// Provides bidirectional bridge between Context Workspaces plugin and Obsidian's internal APIs.
import type { App } from 'obsidian';
import type {
	ContextWorkspacesPluginLike,
	ThemeMode,
	WorkspacesInstance,
} from '../types';

/**
 * Get Obsidian's internal workspaces plugin
 */
export function getWorkspacesPlugin(app: App) {
	// @ts-expect-error - Obsidian internal API access
	return app.internalPlugins.plugins.workspaces as {
		enabled?: boolean;
		instance?: WorkspacesInstance;
	};
}

/**
 * Check if workspaces plugin is enabled
 */
export function isWorkspacesPluginEnabled(app: App): boolean {
	const workspaces = getWorkspacesPlugin(app);
	return workspaces?.enabled ?? false;
}

/**
 * Save workspace state using Obsidian's internal API
 */
export function saveWorkspaceState(app: App, workspaceId: string): void {
	try {
		const workspaces = getWorkspacesPlugin(app);
		if (workspaces?.enabled && workspaces.instance) {
			workspaces.instance.saveWorkspace(workspaceId);
		}
	} catch (error) {
		console.error('Failed to save workspace state:', error);
		throw error;
	}
}

/**
 * Load workspace state using Obsidian's internal API
 */
export async function loadWorkspaceState(app: App, workspaceId: string): Promise<void> {
	try {
		const workspaces = getWorkspacesPlugin(app);
		if (workspaces?.enabled && workspaces.instance?.workspaces[workspaceId]) {
			await workspaces.instance.loadWorkspace(workspaceId);
		}
	} catch (error) {
		console.error('Failed to load workspace state:', error);
		throw error;
	}
}

/**
 * Get existing workspaces from Obsidian's internal API
 */
export function getExistingWorkspaces(app: App): Record<string, unknown> {
	const workspaces = getWorkspacesPlugin(app);
	return workspaces?.instance?.workspaces ?? {};
}

/**
 * Create workspace in Obsidian's internal API
 */
export async function createObsidianWorkspace(
	app: App,
	workspaceId: string,
	workspaceName: string
): Promise<void> {
	try {
		const workspaces = getWorkspacesPlugin(app);
		if (workspaces?.enabled && workspaces.instance) {
			// Save current workspace state to copy its structure
			const tempWorkspaceId = `temp_${Date.now()}`;

			// Save current state to a temporary workspace
			workspaces.instance.saveWorkspace(tempWorkspaceId);

			// Get the saved current state and copy it
			const currentWorkspace = workspaces.instance.workspaces[tempWorkspaceId];
			let workspaceStructure: Record<string, unknown> & { name: string };

			if (currentWorkspace && typeof currentWorkspace === 'object') {
				// Copy current workspace structure, only changing the name
				workspaceStructure = {
					...currentWorkspace,
					name: workspaceName,
				} as Record<string, unknown> & { name: string };

				// Delete temporary workspace
				delete workspaces.instance.workspaces[tempWorkspaceId];
			} else {
				// Use default structure if no current workspace exists
				workspaceStructure = {
					name: workspaceName,
					main: {
						type: 'tabs',
						active: null,
						children: [],
					},
					left: {
						type: 'tabs',
						active: null,
						children: [],
					},
					right: {
						type: 'tabs',
						active: null,
						children: [],
					},
				};
			}

			workspaces.instance.workspaces[workspaceId] = workspaceStructure;

			// Save workspace
			await workspaces.instance.saveData();
		}
	} catch (error) {
		console.error('Failed to create Obsidian workspace:', error);
		throw error;
	}
}

/**
 * Update workspace name in Obsidian's internal API
 */
export async function updateObsidianWorkspaceName(
	app: App,
	workspaceId: string,
	newName: string
): Promise<void> {
	try {
		const workspaces = getWorkspacesPlugin(app);
		if (workspaces?.enabled && workspaces.instance?.workspaces[workspaceId]) {
			workspaces.instance.workspaces[workspaceId].name = newName;
			await workspaces.instance.saveData();
		}
	} catch (error) {
		console.error('Failed to update Obsidian workspace name:', error);
		throw error;
	}
}

/**
 * Delete workspace from Obsidian's internal API
 */
export async function deleteObsidianWorkspace(app: App, workspaceId: string): Promise<void> {
	try {
		const workspaces = getWorkspacesPlugin(app);
		if (workspaces?.enabled && workspaces.instance?.workspaces[workspaceId]) {
			delete workspaces.instance.workspaces[workspaceId];
			await workspaces.instance.saveData();
		}
	} catch (error) {
		console.error('Failed to delete Obsidian workspace:', error);
		throw error;
	}
}

/**
 * Get workspace names from Obsidian's internal API
 */
export function getObsidianWorkspaceNames(app: App): Record<string, string> {
	try {
		const workspaces = getWorkspacesPlugin(app);
		if (workspaces?.enabled && workspaces.instance?.workspaces) {
			const workspaceNames: Record<string, string> = {};
			for (const [id, workspace] of Object.entries(workspaces.instance.workspaces)) {
				workspaceNames[id] = (workspace as { name?: string }).name || id;
			}
			return workspaceNames;
		}
		return {};
	} catch (error) {
		console.error('Failed to get Obsidian workspace names:', error);
		return {};
	}
}

/**
 * Check if workspace exists in Obsidian's internal API
 */
export function workspaceExistsInObsidian(app: App, workspaceId: string): boolean {
	try {
		const workspaces = getWorkspacesPlugin(app);
		return workspaces?.enabled === true && !!workspaces.instance?.workspaces[workspaceId];
	} catch (error) {
		console.error('Failed to check if workspace exists in Obsidian:', error);
		return false;
	}
}

/**
 * Get available themes from Obsidian
 */
export function getAvailableThemes(app: App): string[] {
	try {
		// Try multiple methods to get available themes
		// Method 1: Direct customCss access
		// @ts-expect-error - Obsidian internal API access
		const customCss = app.customCss;
		if (customCss?.themes) {
			return Object.keys(customCss.themes).sort();
		}

		// Method 2: Check vault config
		// @ts-expect-error - Obsidian internal API access
		const vaultConfig = app.vault.config;
		if (vaultConfig?.themes) {
			return Object.keys(vaultConfig.themes).sort();
		}

		// Method 3: Check if customCss has themes property
		if (customCss && typeof customCss === 'object') {
			const themes = Object.keys(customCss).filter(
				(key) => key !== 'theme' && key !== 'setTheme' && key !== 'themes'
			);
			if (themes.length > 0) {
				return themes.sort();
			}
		}

		// Fallback to common themes
		const commonThemes = ['obsidian', 'dark', 'light'];
		return commonThemes;
	} catch (error) {
		console.error('Failed to get available themes:', error);
		// Return default themes as fallback
		return ['obsidian', 'dark', 'light'];
	}
}

/**
 * Get current theme
 */
export function getCurrentTheme(app: App): string {
	try {
		// Method 1: Direct customCss access
		// @ts-expect-error - Obsidian internal API access
		const customCss = app.customCss;
		if (customCss?.theme) {
			return customCss.theme;
		}

		// Method 2: Check vault config
		// @ts-expect-error - Obsidian internal API access
		const vaultConfig = app.vault.config;
		if (vaultConfig?.theme) {
			return vaultConfig.theme;
		}

		// Method 3: Check body classes for default themes
		const body = document.body;
		if (body.classList.contains('theme-dark')) {
			return 'dark';
		}
		if (body.classList.contains('theme-light')) {
			return 'light';
		}

		return 'obsidian';
	} catch (error) {
		console.error('Failed to get current theme:', error);
		return 'obsidian';
	}
}

/**
 * Core theme application logic shared by persistent and temporary setters.
 * persist=true saves to vault config; persist=false applies without saving.
 */
function applyThemeCore(app: App, themeName: string, persist: boolean): void {
	// Method 1: Use customCss.setTheme if available (safest method)
	// @ts-expect-error - Obsidian internal API access
	const customCss = app.customCss;
	if (customCss?.setTheme && typeof customCss.setTheme === 'function') {
		customCss.setTheme(themeName);
		return;
	}

	// Method 2: Use Obsidian's built-in theme switching if available
	// @ts-expect-error - Obsidian internal API access
	if (app.internalPlugins?.plugins?.theme?.instance?.setTheme) {
		// @ts-expect-error - Obsidian internal API access
		app.internalPlugins.plugins.theme.instance.setTheme(themeName);
		return;
	}

	// Method 3: Apply theme directly
	if (persist) {
		// Update vault config and save
		const vaultConfig = (app.vault as { config?: { theme?: string } }).config;
		if (vaultConfig && vaultConfig.theme !== themeName) {
			vaultConfig.theme = themeName;
			void (app.vault as unknown as { saveConfig(): Promise<void> }).saveConfig();

			const workspace = app.workspace as { trigger?: (event: string) => void };
			if (workspace.trigger) {
				workspace.trigger('css-change');
			}
		}
	} else {
		// Apply without saving config
		if (customCss?.theme !== undefined) {
			customCss.theme = themeName;
			const workspace = app.workspace as { trigger?: (event: string) => void };
			if (workspace.trigger) {
				workspace.trigger('css-change');
			}
		}
	}
}

/**
 * Core theme mode application logic shared by persistent and temporary setters.
 * persist=true saves to vault config; persist=false applies without saving.
 */
function applyThemeModeCore(app: App, mode: ThemeMode, persist: boolean): void {
	const body = document.body;
	const currentMode = getCurrentThemeMode(app);

	if (currentMode === mode) {
		return;
	}

	// Method 1: Use Obsidian's built-in theme mode switching if available
	// @ts-expect-error - Obsidian internal API access
	if (app.internalPlugins?.plugins?.theme?.instance?.setThemeMode) {
		// @ts-expect-error - Obsidian internal API access
		app.internalPlugins.plugins.theme.instance.setThemeMode(mode);
		return;
	}

	// Method 2: Manual class manipulation
	if (mode === 'dark') {
		body.classList.remove('theme-light');
		body.classList.add('theme-dark');
	} else if (mode === 'light') {
		body.classList.remove('theme-dark');
		body.classList.add('theme-light');
	} else if (mode === 'system') {
		body.classList.remove('theme-dark', 'theme-light');
		const isDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
		body.classList.add(isDarkMode ? 'theme-dark' : 'theme-light');
	}

	if (persist) {
		const vaultConfig = (app.vault as { config?: { themeMode?: string } }).config;
		if (vaultConfig) {
			vaultConfig.themeMode = mode;
			void (app.vault as unknown as { saveConfig(): Promise<void> }).saveConfig();
		}
	}

	const workspace = app.workspace as { trigger?: (event: string) => void };
	if (workspace.trigger) {
		workspace.trigger('css-change');
	}
}

/**
 * Set theme (persists to vault config)
 */
export async function setTheme(app: App, themeName: string): Promise<void> {
	try {
		applyThemeCore(app, themeName, true);
	} catch (error) {
		console.error('Failed to set theme:', error);
		throw error;
	}
}

/**
 * Get current theme mode
 */
export function getCurrentThemeMode(app: App): ThemeMode {
	try {
		// Check body classes for current mode
		const body = document.body;
		if (body.classList.contains('theme-dark')) {
			return 'dark';
		}
		if (body.classList.contains('theme-light')) {
			return 'light';
		}

		// If no explicit classes, check if it's system mode
		// Check config first
		const configMode = (app.vault as { config?: { themeMode?: string } }).config?.themeMode;
		if (configMode === 'light' || configMode === 'dark') {
			return configMode;
		}

		// If no explicit mode is set, it's system mode
		return 'system';
	} catch (error) {
		console.error('Failed to get current theme mode:', error);
		return 'system';
	}
}

/**
 * Get current theme mode for UI components (resolves system mode to actual light/dark)
 */
export function getCurrentThemeModeForUI(): 'light' | 'dark' {
	const body = document.body;
	if (body.classList.contains('theme-dark')) {
		return 'dark';
	}
	if (body.classList.contains('theme-light')) {
		return 'light';
	}
	// system mode - check system preference
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Set theme mode (persists to vault config)
 */
export async function setThemeMode(app: App, mode: ThemeMode): Promise<void> {
	try {
		applyThemeModeCore(app, mode, true);
	} catch (error) {
		console.error('Failed to set theme mode:', error);
		throw error;
	}
}

/**
 * Apply space theme settings (temporary - does not persist to vault config)
 */
export function applySpaceTheme(
	app: App,
	theme?: string,
	themeMode?: ThemeMode
): void {
	try {
		// Apply theme if specified
		if (theme !== undefined) {
			let themeToApply: string;

			if (theme === '' || !theme.trim()) {
				themeToApply = getOriginalObsidianTheme() || getCurrentTheme(app);
			} else {
				themeToApply = theme.trim();
			}

			const currentTheme = getCurrentTheme(app);
			if (currentTheme !== themeToApply) {
				applyThemeCore(app, themeToApply, false);
			}
		}

		// Apply mode if specified (including system mode)
		if (themeMode) {
			applyThemeModeCore(app, themeMode, false);
		}
	} catch (error) {
		console.error('Failed to apply space theme:', error);
		throw error;
	}
}

/**
 * Get the left sidebar container element
 */
export function getLeftSidebarContainer(app: App): HTMLElement | null {
	const leftSplit = (app.workspace as unknown as { leftSplit?: { containerEl?: HTMLElement } })
		.leftSplit;
	return leftSplit?.containerEl ?? null;
}

/**
 * Monitor Obsidian's loadWorkspace API calls and automatically switch Context Workspaces
 */
export function setupWorkspaceLoadMonitoring(app: App, plugin: ContextWorkspacesPluginLike): void {
	try {
		const workspaces = getWorkspacesPlugin(app);
		if (!workspaces?.enabled || !workspaces.instance) {
			return;
		}

		// Store original loadWorkspace method
		const originalLoadWorkspace = workspaces.instance.loadWorkspace.bind(workspaces.instance);
		workspaces.instance._originalLoadWorkspace = originalLoadWorkspace;

		// Override loadWorkspace method to detect calls
		workspaces.instance.loadWorkspace = async (workspaceId: string) => {
			// Call original method first
			await originalLoadWorkspace(workspaceId);

			// Check if this workspace corresponds to a Context Space
			const spaceExists = plugin.settings.spaces[workspaceId];
			const currentSpaceId = plugin.settings.currentSpaceId;

			if (spaceExists && workspaceId !== currentSpaceId) {
				// Switch to the corresponding Context Space
				setTimeout(() => {
					void plugin.switchToSpace(workspaceId).catch((error) => {
						console.error('Failed to auto-switch to Context Space:', error);
					});
				}, 100); // Small delay to ensure workspace is fully loaded
			}
		};
	} catch (error) {
		console.error('Failed to setup workspace load monitoring:', error);
	}
}

/**
 * Remove workspace load monitoring
 */
export function removeWorkspaceLoadMonitoring(app: App): void {
	try {
		const workspaces = getWorkspacesPlugin(app);
		if (!workspaces?.enabled || !workspaces.instance) {
			return;
		}

		// Restore original loadWorkspace method if it was stored
		if (workspaces.instance._originalLoadWorkspace) {
			workspaces.instance.loadWorkspace = workspaces.instance._originalLoadWorkspace;
			delete workspaces.instance._originalLoadWorkspace;
		}
	} catch (error) {
		console.error('Failed to remove workspace load monitoring:', error);
	}
}

/**
 * Store for theme state backup
 */
let originalObsidianTheme: string | null = null;
let originalObsidianThemeMode: ThemeMode | null = null;

/**
 * Backup current theme state and store original Obsidian theme
 */
export function backupThemeState(app: App): void {
	try {
		// Store original Obsidian theme if not already stored
		if (originalObsidianTheme === null) {
			originalObsidianTheme = getCurrentTheme(app);
		}
		if (originalObsidianThemeMode === null) {
			originalObsidianThemeMode = getCurrentThemeMode(app);
		}
	} catch (error) {
		console.error('Failed to backup theme state:', error);
	}
}

/**
 * Restore theme state from backup (async, persists to vault config)
 */
export async function restoreThemeState(app: App): Promise<void> {
	try {
		if (!originalObsidianTheme && !originalObsidianThemeMode) {
			return;
		}

		if (originalObsidianTheme) {
			const currentTheme = getCurrentTheme(app);
			if (currentTheme !== originalObsidianTheme) {
				await setTheme(app, originalObsidianTheme);
			}
		}

		if (originalObsidianThemeMode) {
			const currentMode = getCurrentThemeMode(app);
			if (currentMode !== originalObsidianThemeMode) {
				await setThemeMode(app, originalObsidianThemeMode);
			}
		}
	} catch (error) {
		console.error('Failed to restore theme state:', error);
		throw error;
	}
}

/**
 * Restore theme state synchronously (for use in onunload). Applies without persisting.
 */
export function restoreThemeStateSync(app: App): void {
	try {
		if (!originalObsidianTheme && !originalObsidianThemeMode) {
			return;
		}

		if (originalObsidianTheme) {
			const currentTheme = getCurrentTheme(app);
			if (currentTheme !== originalObsidianTheme) {
				applyThemeCore(app, originalObsidianTheme, false);
			}
		}

		if (originalObsidianThemeMode) {
			const currentMode = getCurrentThemeMode(app);
			if (currentMode !== originalObsidianThemeMode) {
				applyThemeModeCore(app, originalObsidianThemeMode, false);
			}
		}
	} catch (error) {
		console.error('Failed to restore theme state synchronously:', error);
	}
}

/**
 * Clear theme state backup and original theme tracking
 */
export function clearThemeStateBackup(): void {
	originalObsidianTheme = null;
	originalObsidianThemeMode = null;
}

/**
 * Get the original Obsidian theme (before any workspace-specific changes)
 */
export function getOriginalObsidianTheme(): string | null {
	return originalObsidianTheme;
}

/**
 * Get the original Obsidian theme mode (before any workspace-specific changes)
 */
export function getOriginalObsidianThemeMode(): ThemeMode | null {
	return originalObsidianThemeMode;
}

// ===== Style Settings Plugin Management =====

interface StyleSettingsPlugin {
	loadData(): Promise<Record<string, unknown> | null>;
	saveData(data: Record<string, unknown>): Promise<void>;
}

/**
 * Get the Style Settings community plugin instance, if installed and enabled.
 */
function getStyleSettingsPlugin(app: App): StyleSettingsPlugin | null {
	// @ts-expect-error - Obsidian internal API access
	const plugins = app.plugins as {
		plugins?: Record<string, StyleSettingsPlugin>;
		enabledPlugins?: Set<string>;
	} | undefined;
	if (!plugins?.enabledPlugins?.has('obsidian-style-settings')) {
		return null;
	}
	return plugins.plugins?.['obsidian-style-settings'] ?? null;
}

/**
 * Check whether the Style Settings plugin is installed and enabled.
 */
export function isStyleSettingsEnabled(app: App): boolean {
	return getStyleSettingsPlugin(app) !== null;
}

/**
 * Read the current Style Settings configuration.
 * Returns null if the plugin is not installed/enabled or has no data.
 */
export async function readStyleSettings(
	app: App,
): Promise<Record<string, unknown> | null> {
	const plugin = getStyleSettingsPlugin(app);
	if (!plugin) return null;

	try {
		const data = await plugin.loadData();
		return data ?? null;
	} catch (error) {
		console.error('Failed to read Style Settings data:', error);
		return null;
	}
}

/**
 * Write Style Settings configuration and trigger a CSS refresh so changes
 * take effect immediately.
 */
export async function writeStyleSettings(
	app: App,
	data: Record<string, unknown>,
): Promise<void> {
	const plugin = getStyleSettingsPlugin(app);
	if (!plugin) return;

	try {
		await plugin.saveData(data);

		// Trigger CSS refresh so Style Settings re-applies its variables
		const workspace = app.workspace as { trigger?: (event: string) => void };
		if (workspace.trigger) {
			workspace.trigger('css-change');
		}
	} catch (error) {
		console.error('Failed to write Style Settings data:', error);
	}
}

/**
 * Store for original Style Settings backup (before any space-specific changes).
 */
let originalStyleSettings: Record<string, unknown> | null = null;

/**
 * Backup current Style Settings state (called once on plugin load).
 */
export async function backupStyleSettings(app: App): Promise<void> {
	if (originalStyleSettings !== null) return;
	originalStyleSettings = await readStyleSettings(app);
}

/**
 * Restore original Style Settings (for spaces without custom style settings).
 */
export async function restoreStyleSettings(app: App): Promise<void> {
	if (originalStyleSettings === null) return;
	await writeStyleSettings(app, originalStyleSettings);
}

/**
 * Clear the Style Settings backup.
 */
export function clearStyleSettingsBackup(): void {
	originalStyleSettings = null;
}

// ===== Community Plugin Management =====

interface CommunityPluginManifest {
	id: string;
	name: string;
	description?: string;
}

interface CommunityPluginsManager {
	manifests: Record<string, CommunityPluginManifest>;
	enabledPlugins: Set<string>;
	enablePlugin(id: string): Promise<void>;
	disablePlugin(id: string): Promise<void>;
}

/**
 * Get the community plugins manager from the app instance.
 */
function getCommunityPlugins(app: App): CommunityPluginsManager | null {
	// @ts-expect-error - Obsidian internal API access
	const plugins = app.plugins as CommunityPluginsManager | undefined;
	if (plugins?.manifests && plugins.enabledPlugins) {
		return plugins;
	}
	return null;
}

/**
 * Get list of installed community plugins (id, name, enabled status).
 * Excludes this plugin (context-workspaces) from the list.
 */
export function getInstalledCommunityPlugins(
	app: App,
): { id: string; name: string; enabled: boolean }[] {
	const plugins = getCommunityPlugins(app);
	if (!plugins) return [];

	return Object.values(plugins.manifests)
		.filter((m) => m.id !== 'context-workspaces')
		.map((m) => ({
			id: m.id,
			name: m.name,
			enabled: plugins.enabledPlugins.has(m.id),
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Apply plugin toggles for a space. Only toggles plugins explicitly listed.
 */
export async function applyPluginToggles(
	app: App,
	toggles: Record<string, boolean>,
): Promise<void> {
	const plugins = getCommunityPlugins(app);
	if (!plugins) return;

	for (const [pluginId, shouldEnable] of Object.entries(toggles)) {
		// Skip plugins that aren't installed
		if (!plugins.manifests[pluginId]) continue;

		const isEnabled = plugins.enabledPlugins.has(pluginId);
		if (shouldEnable && !isEnabled) {
			try {
				await plugins.enablePlugin(pluginId);
			} catch (error) {
				console.error(`Failed to enable plugin ${pluginId}:`, error);
			}
		} else if (!shouldEnable && isEnabled) {
			try {
				await plugins.disablePlugin(pluginId);
			} catch (error) {
				console.error(`Failed to disable plugin ${pluginId}:`, error);
			}
		}
	}
}
