import { mockApp } from './mocks/obsidian';

// Mock the Plugin class's registerInterval
const registerIntervalMock = jest.fn((id: number) => id);

// We test that initializeWorkspaceSync uses registerInterval by checking
// that the plugin calls this.registerInterval during init.
describe('Phase 3: setInterval leak fix', () => {
	test('initializeWorkspaceSync uses registerInterval', async () => {
		// Dynamically import main to get the plugin class
		const { default: ContextWorkspacesPlugin } = await import('../src/main');

		// Create a minimal plugin instance
		const plugin = new ContextWorkspacesPlugin(mockApp, { id: 'test', name: 'test', version: '0.1.0' });
		plugin.registerInterval = registerIntervalMock;
		plugin.settings = {
			spaces: {},
			spaceOrder: [],
			currentSpaceId: '',
			sidebarViewMode: 'icon',
		};

		// Mock the methods called during init
		plugin.syncMissingWorkspacesFromObsidian = jest.fn().mockResolvedValue(undefined);

		await plugin.initializeWorkspaceSync();

		expect(registerIntervalMock).toHaveBeenCalled();
		// The argument should be a number (the interval ID)
		expect(typeof registerIntervalMock.mock.calls[0][0]).toBe('number');
	});
});
