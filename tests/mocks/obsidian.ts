// ABOUTME: Mock implementations of Obsidian API classes and objects for testing.
// Provides Notice, Modal, Plugin, App mocks and DOM helper utilities.

interface CreateElementOptions {
	cls?: string;
	text?: string;
	placeholder?: string;
	rows?: number;
	type?: string;
}

type ObsidianElement = HTMLElement & Record<string, unknown>;

export class Notice {
	// Notice functionality for testing
}

// Helper function to add Obsidian methods to DOM elements
function addObsidianMethods(element: HTMLElement): ObsidianElement {
	const el = element as ObsidianElement;
	el.empty = () => {
		while (element.firstChild) {
			element.removeChild(element.firstChild);
		}
	};

	el.addClass = (...classes: string[]) => {
		classes.forEach((cls) => {
			element.classList.add(cls);
		});
	};

	el.createDiv = (className?: string) => {
		const div = document.createElement('div') as HTMLDivElement;
		if (className) {
			div.className = className;
		}
		element.appendChild(div);
		return addObsidianMethods(div) as unknown as HTMLDivElement & ObsidianElement;
	};

	el.createEl = <K extends keyof HTMLElementTagNameMap>(
		tag: K,
		options?: CreateElementOptions,
	): HTMLElementTagNameMap[K] => {
		const createdElement = document.createElement(tag);
		if (options?.cls) {
			createdElement.className = options.cls;
		}
		if (options?.text) {
			createdElement.textContent = options.text;
		}
		if (options?.placeholder) {
			(createdElement as HTMLInputElement).placeholder = options.placeholder;
		}
		if (options?.rows) {
			(createdElement as HTMLTextAreaElement).rows = options.rows;
		}
		if (options?.type) {
			(createdElement as HTMLInputElement).type = options.type;
		}
		return addObsidianMethods(createdElement) as unknown as HTMLElementTagNameMap[K];
	};

	return el;
}

export class Modal {
	app: unknown;
	contentEl: ObsidianElement;
	titleEl: ObsidianElement;

	constructor(app: unknown) {
		this.app = app;
		this.contentEl = addObsidianMethods(document.createElement('div'));
		this.titleEl = addObsidianMethods(document.createElement('div'));
	}

	open() {
		// Modal open logic
	}

	close() {
		// Modal close logic
	}
}

export class ItemView {
	leaf: unknown;
	containerEl: ObsidianElement;
	contentEl: ObsidianElement;

	constructor(leaf: unknown) {
		this.leaf = leaf;
		this.containerEl = addObsidianMethods(document.createElement('div'));
		this.contentEl = addObsidianMethods(document.createElement('div'));
	}

	getViewType(): string {
		return '';
	}

	getDisplayText(): string {
		return '';
	}
}

export class Plugin {
	app: unknown;
	settings: Record<string, unknown>;

	constructor(app: unknown, _manifest: unknown) {
		this.app = app;
		this.settings = {};
	}

	async loadData() {
		return this.settings;
	}

	async saveData(data: Record<string, unknown>) {
		this.settings = data;
	}

	registerInterval(_id: number): number {
		return _id;
	}

	registerView(_type: string, _viewCreator: unknown): void {
		// no-op
	}

	registerEvent(_event: unknown): void {
		// no-op
	}

	addRibbonIcon(_icon: string, _title: string, _callback: () => void): void {
		// no-op
	}

	addCommand(_command: unknown): void {
		// no-op
	}

	addSettingTab(_tab: unknown): void {
		// no-op
	}
}

export class PluginSettingTab {
	app: unknown;
	plugin: unknown;
	containerEl: ObsidianElement;

	constructor(app: unknown, plugin: unknown) {
		this.app = app;
		this.plugin = plugin;
		this.containerEl = addObsidianMethods(document.createElement('div'));
	}
}

export type WorkspaceLeaf = unknown;

// App mock
export const mockApp = {
	workspace: {
		on: jest.fn(),
		leftSplit: {
			containerEl: addObsidianMethods(document.createElement('div')),
		},
	},
	internalPlugins: {
		plugins: {
			workspaces: {
				enabled: true,
				instance: {
					workspaces: {} as Record<string, unknown>,
					saveData: jest.fn().mockResolvedValue(undefined),
					loadWorkspace: jest.fn().mockResolvedValue(undefined),
					saveWorkspace: jest.fn(),
					getCurrentWorkspace: jest.fn().mockReturnValue(null),
				},
			},
		},
	},
	vault: {
		config: {
			theme: 'obsidian',
			themeMode: 'system',
		},
		saveConfig: jest.fn().mockResolvedValue(undefined),
	},
	customCss: {
		theme: 'obsidian',
		themes: {
			obsidian: {},
			dark: {},
			light: {},
		},
		setTheme: jest.fn((themeName: string) => {
			mockApp.customCss.theme = themeName;
		}),
	},
};

// TFile type mock
export interface TFile {
	path: string;
	name: string;
	basename: string;
	extension: string;
}

// Other Obsidian types
export type App = typeof mockApp;
