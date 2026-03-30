import { mockApp } from './mocks/obsidian';
import {
	applySpaceTheme,
	backupThemeState,
	clearThemeStateBackup,
	getCurrentTheme,
	restoreThemeStateSync,
} from '../src/utils/obsidian-utils';
import type { App } from 'obsidian';

const app = mockApp as unknown as App;

beforeEach(() => {
	clearThemeStateBackup();
	mockApp.customCss.theme = 'obsidian';
	mockApp.customCss.setTheme.mockClear();
	// Re-implement setTheme to track theme state
	mockApp.customCss.setTheme.mockImplementation((themeName: string) => {
		mockApp.customCss.theme = themeName;
	});
	mockApp.vault.config.theme = 'obsidian';
	mockApp.vault.config.themeMode = 'system';
	document.body.classList.remove('theme-dark', 'theme-light');
});

describe('Phase 6: End-to-end theme switching', () => {
	test('create space with theme -> switch -> verify theme applied', () => {
		backupThemeState(app);

		applySpaceTheme(app, 'catppuccin', 'dark');

		expect(mockApp.customCss.setTheme).toHaveBeenCalledWith('catppuccin');
		expect(getCurrentTheme(app)).toBe('catppuccin');
		expect(document.body.classList.contains('theme-dark')).toBe(true);
	});

	test('switch to space with different theme -> verify theme changes', () => {
		backupThemeState(app);

		// Switch to space with catppuccin
		applySpaceTheme(app, 'catppuccin', 'dark');
		expect(getCurrentTheme(app)).toBe('catppuccin');

		// Switch to space with minimal
		applySpaceTheme(app, 'minimal', 'light');
		expect(getCurrentTheme(app)).toBe('minimal');
		expect(document.body.classList.contains('theme-light')).toBe(true);
	});

	test('switch to space with no theme -> original theme restored', () => {
		backupThemeState(app);

		// Apply a space theme
		applySpaceTheme(app, 'catppuccin', 'dark');
		expect(getCurrentTheme(app)).toBe('catppuccin');

		// Switch to space with no theme -> restore original
		restoreThemeStateSync(app);
		expect(getCurrentTheme(app)).toBe('obsidian');
	});

	test('rapid switching (3 spaces) -> final theme matches final space', () => {
		backupThemeState(app);

		applySpaceTheme(app, 'catppuccin', 'dark');
		applySpaceTheme(app, 'minimal', 'light');
		applySpaceTheme(app, 'nord', 'dark');

		expect(getCurrentTheme(app)).toBe('nord');
		expect(document.body.classList.contains('theme-dark')).toBe(true);
	});

	test('full lifecycle: backup -> switch spaces -> restore original', () => {
		// Simulate onload
		backupThemeState(app);
		expect(getCurrentTheme(app)).toBe('obsidian');

		// Switch to space with catppuccin
		applySpaceTheme(app, 'catppuccin', 'dark');
		expect(getCurrentTheme(app)).toBe('catppuccin');

		// Switch to space with minimal
		applySpaceTheme(app, 'minimal', 'light');
		expect(getCurrentTheme(app)).toBe('minimal');

		// Simulate onunload
		restoreThemeStateSync(app);
		expect(getCurrentTheme(app)).toBe('obsidian');
	});

	test('disable/re-enable cycle restores fresh backup', () => {
		// First session
		backupThemeState(app);
		applySpaceTheme(app, 'catppuccin', 'dark');
		expect(getCurrentTheme(app)).toBe('catppuccin');

		// Simulate onunload
		restoreThemeStateSync(app);
		expect(getCurrentTheme(app)).toBe('obsidian');

		// Simulate re-enable: user changed theme to 'nord' while plugin was off
		mockApp.customCss.theme = 'nord';

		// New session - must clear stale backup
		clearThemeStateBackup();
		backupThemeState(app);

		// Switch to space
		applySpaceTheme(app, 'catppuccin', 'dark');
		expect(getCurrentTheme(app)).toBe('catppuccin');

		// Unload again - should restore to 'nord' not 'obsidian'
		restoreThemeStateSync(app);
		expect(getCurrentTheme(app)).toBe('nord');
	});
});
