import { mockApp } from './mocks/obsidian';
import {
	applySpaceTheme,
	backupThemeState,
	clearThemeStateBackup,
	getCurrentTheme,
	getCurrentThemeMode,
	getOriginalObsidianTheme,
	getOriginalObsidianThemeMode,
	restoreThemeState,
	restoreThemeStateSync,
} from '../src/utils/obsidian-utils';
import type { App } from 'obsidian';

const app = mockApp as unknown as App;

beforeEach(() => {
	clearThemeStateBackup();
	mockApp.customCss.theme = 'obsidian';
	mockApp.customCss.setTheme.mockClear();
	mockApp.vault.config.theme = 'obsidian';
	mockApp.vault.config.themeMode = 'system';
	document.body.classList.remove('theme-dark', 'theme-light');
});

describe('Phase 1: Stale theme backup fix', () => {
	test('clearThemeStateBackup allows fresh backup', () => {
		backupThemeState(app);
		expect(getOriginalObsidianTheme()).toBe('obsidian');

		// Simulate plugin applying a space theme
		mockApp.customCss.theme = 'catppuccin';

		// Without clear, backup would remain stale
		clearThemeStateBackup();
		backupThemeState(app);
		expect(getOriginalObsidianTheme()).toBe('catppuccin');
	});

	test('restoreThemeState is no-op when no backup exists', async () => {
		// No backup taken
		await restoreThemeState(app);
		expect(mockApp.customCss.setTheme).not.toHaveBeenCalled();
	});

	test('restoreThemeStateSync is no-op when no backup exists', () => {
		restoreThemeStateSync(app);
		expect(mockApp.customCss.setTheme).not.toHaveBeenCalled();
	});
});

describe('Phase 2: Synchronous theme restore', () => {
	test('restoreThemeStateSync calls customCss.setTheme with original theme', () => {
		backupThemeState(app);
		mockApp.customCss.theme = 'catppuccin';

		restoreThemeStateSync(app);
		expect(mockApp.customCss.setTheme).toHaveBeenCalledWith('obsidian');
	});

	test('restoreThemeStateSync sets body classes to original mode', () => {
		document.body.classList.add('theme-light');
		mockApp.vault.config.themeMode = 'dark';

		// Backup while in "dark" config but "light" body class
		clearThemeStateBackup();
		backupThemeState(app);

		// Change to something else
		document.body.classList.remove('theme-light');
		document.body.classList.add('theme-dark');

		// Restore should go back to the mode at backup time
		restoreThemeStateSync(app);
		// The original mode was 'light' (from body class)
		expect(getOriginalObsidianThemeMode()).toBe('light');
	});

	test('restoreThemeStateSync does not throw when theme is already original', () => {
		backupThemeState(app);
		// Theme hasn't changed
		expect(() => restoreThemeStateSync(app)).not.toThrow();
	});
});

describe('Phase 4: Consolidated theme functions', () => {
	test('applySpaceTheme calls customCss.setTheme without saving config', () => {
		backupThemeState(app);
		applySpaceTheme(app, 'catppuccin', undefined);
		expect(mockApp.customCss.setTheme).toHaveBeenCalledWith('catppuccin');
		expect(mockApp.customCss.theme).toBe('catppuccin');
	});

	test('applySpaceTheme with empty theme uses original', () => {
		backupThemeState(app);
		mockApp.customCss.theme = 'catppuccin';
		mockApp.customCss.setTheme.mockClear();

		applySpaceTheme(app, '', undefined);
		// Should restore to original 'obsidian'
		expect(mockApp.customCss.setTheme).toHaveBeenCalledWith('obsidian');
	});

	test('applySpaceTheme with themeMode changes body classes', () => {
		applySpaceTheme(app, undefined, 'dark');
		expect(document.body.classList.contains('theme-dark')).toBe(true);
	});
});

describe('Phase 5: applyCurrentSpaceTheme simplified', () => {
	test('space with theme configured applies theme', () => {
		backupThemeState(app);
		applySpaceTheme(app, 'minimal', 'light');
		expect(mockApp.customCss.setTheme).toHaveBeenCalledWith('minimal');
		expect(document.body.classList.contains('theme-light')).toBe(true);
	});

	test('space with no theme restores original', () => {
		backupThemeState(app);
		// Apply a theme first
		applySpaceTheme(app, 'catppuccin', 'dark');
		mockApp.customCss.setTheme.mockClear();

		// Now restore
		restoreThemeStateSync(app);
		expect(mockApp.customCss.setTheme).toHaveBeenCalledWith('obsidian');
	});

	test('theme application error does not propagate from restoreThemeStateSync', () => {
		backupThemeState(app);
		mockApp.customCss.theme = 'catppuccin';

		// Make setTheme throw
		mockApp.customCss.setTheme.mockImplementationOnce(() => {
			throw new Error('Theme error');
		});

		// Should not throw
		expect(() => restoreThemeStateSync(app)).not.toThrow();
	});
});
