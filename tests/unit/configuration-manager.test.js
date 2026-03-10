/**
 * @fileoverview Unit tests for ConfigurationManager class
 */

import { ConfigurationManager } from '../../src/background/configuration-manager.js';
import { CONFIG_VERSION, PRESET_SITES } from '../../src/shared/constants.js';

// Mock Chrome storage API
global.chrome = {
  storage: {
    sync: {
      get: jest.fn(),
      set: jest.fn()
    }
  }
};

describe('ConfigurationManager', () => {
  let manager;

  beforeEach(() => {
    manager = new ConfigurationManager();
    jest.clearAllMocks();
  });

  describe('loadConfiguration()', () => {
    it('should load configuration from storage', async () => {
      const mockConfig = {
        version: '1.0',
        globalGestures: [{ id: 'test', type: 'swipe' }],
        siteSpecificGestures: {}
      };
      const mockSettings = { enabled: true };

      chrome.storage.sync.get.mockResolvedValue({
        gesture_configuration: mockConfig,
        extension_settings: mockSettings
      });

      const config = await manager.loadConfiguration();

      expect(config.version).toBe('1.0');
      expect(config.globalGestures).toHaveLength(1);
      expect(config.settings.enabled).toBe(true);
    });

    it('should return default configuration when storage is empty', async () => {
      chrome.storage.sync.get.mockResolvedValue({});

      const config = await manager.loadConfiguration();

      expect(config.version).toBe(CONFIG_VERSION);
      expect(config.globalGestures).toEqual([]);
      expect(config.siteSpecificGestures).toEqual({});
      expect(config.settings).toBeDefined();
    });

    it('should handle storage errors gracefully', async () => {
      chrome.storage.sync.get.mockRejectedValue(new Error('Storage error'));

      const config = await manager.loadConfiguration();

      expect(config).toBeDefined();
      expect(config.version).toBe(CONFIG_VERSION);
    });
  });

  describe('saveConfiguration()', () => {
    it('should save configuration to storage', async () => {
      const config = {
        version: '1.0',
        globalGestures: [{ id: 'test', type: 'swipe' }],
        siteSpecificGestures: {},
        settings: { enabled: true }
      };

      chrome.storage.sync.set.mockResolvedValue();

      await manager.saveConfiguration(config);

      expect(chrome.storage.sync.set).toHaveBeenCalledWith({
        gesture_configuration: {
          version: '1.0',
          globalGestures: [{ id: 'test', type: 'swipe' }],
          siteSpecificGestures: {}
        },
        extension_settings: { enabled: true }
      });
    });

    it('should throw error for invalid configuration', async () => {
      await expect(manager.saveConfiguration(null)).rejects.toThrow('Invalid configuration');
    });
  });

  describe('getGesturesForSite()', () => {
    beforeEach(async () => {
      manager.configuration = {
        version: '1.0',
        globalGestures: [
          { id: 'global-1', type: 'swipe', name: 'Global Swipe' }
        ],
        siteSpecificGestures: {
          'youtube.com': [
            { id: 'youtube-1', type: 'tap', name: 'YouTube Tap' }
          ],
          '*.github.com': [
            { id: 'github-1', type: 'swipe', name: 'GitHub Swipe' }
          ]
        },
        settings: {}
      };
    });

    it('should return site-specific gestures for matching domain', () => {
      const gestures = manager.getGesturesForSite('https://youtube.com/watch?v=123');

      expect(gestures).toHaveLength(2); // 1 site-specific + 1 global
      expect(gestures[0].id).toBe('youtube-1');
      expect(gestures[1].id).toBe('global-1');
    });

    it('should match wildcard patterns', () => {
      const gestures = manager.getGesturesForSite('https://www.github.com/user/repo');

      expect(gestures).toHaveLength(2); // 1 site-specific + 1 global
      expect(gestures[0].id).toBe('github-1');
    });

    it('should return only global gestures for non-matching domain', () => {
      const gestures = manager.getGesturesForSite('https://example.com');

      expect(gestures).toHaveLength(1);
      expect(gestures[0].id).toBe('global-1');
    });

    it('should return empty array when no configuration loaded', () => {
      manager.configuration = null;
      const gestures = manager.getGesturesForSite('https://example.com');

      expect(gestures).toEqual([]);
    });
  });

  describe('setGesture()', () => {
    beforeEach(async () => {
      chrome.storage.sync.get.mockResolvedValue({});
      chrome.storage.sync.set.mockResolvedValue();
      await manager.loadConfiguration();
    });

    it('should add a global gesture', async () => {
      const gesture = {
        id: 'test-gesture',
        type: 'swipe',
        name: 'Test Swipe'
      };

      await manager.setGesture(gesture);

      expect(manager.configuration.globalGestures).toHaveLength(1);
      expect(manager.configuration.globalGestures[0].id).toBe('test-gesture');
      expect(chrome.storage.sync.set).toHaveBeenCalled();
    });

    it('should add a site-specific gesture', async () => {
      const gesture = {
        id: 'youtube-gesture',
        type: 'tap',
        name: 'YouTube Tap',
        sitePattern: 'youtube.com'
      };

      await manager.setGesture(gesture);

      expect(manager.configuration.siteSpecificGestures['youtube.com']).toHaveLength(1);
      expect(manager.configuration.siteSpecificGestures['youtube.com'][0].id).toBe('youtube-gesture');
    });

    it('should update existing gesture with same ID', async () => {
      const gesture1 = {
        id: 'test-gesture',
        type: 'swipe',
        name: 'Original'
      };
      const gesture2 = {
        id: 'test-gesture',
        type: 'tap',
        name: 'Updated'
      };

      await manager.setGesture(gesture1);
      await manager.setGesture(gesture2);

      expect(manager.configuration.globalGestures).toHaveLength(1);
      expect(manager.configuration.globalGestures[0].name).toBe('Updated');
    });

    it('should throw error for invalid gesture', async () => {
      await expect(manager.setGesture({})).rejects.toThrow('Invalid gesture');
      await expect(manager.setGesture({ id: 'test' })).rejects.toThrow('Invalid gesture');
    });
  });

  describe('removeGesture()', () => {
    beforeEach(async () => {
      chrome.storage.sync.get.mockResolvedValue({});
      chrome.storage.sync.set.mockResolvedValue();
      await manager.loadConfiguration();
      
      await manager.setGesture({ id: 'global-1', type: 'swipe', name: 'Global' });
      await manager.setGesture({ id: 'youtube-1', type: 'tap', name: 'YouTube', sitePattern: 'youtube.com' });
    });

    it('should remove a global gesture', async () => {
      await manager.removeGesture('global-1');

      expect(manager.configuration.globalGestures).toHaveLength(0);
    });

    it('should remove a site-specific gesture', async () => {
      await manager.removeGesture('youtube-1');

      expect(manager.configuration.siteSpecificGestures['youtube.com']).toHaveLength(0);
    });

    it('should not throw error when removing non-existent gesture', async () => {
      await expect(manager.removeGesture('non-existent')).resolves.not.toThrow();
    });
  });

  describe('extractDomain()', () => {
    it('should extract domain from URL', () => {
      expect(manager.extractDomain('https://www.youtube.com/watch?v=123')).toBe('www.youtube.com');
      expect(manager.extractDomain('http://github.com/user/repo')).toBe('github.com');
      expect(manager.extractDomain('https://mail.google.com/mail/u/0/')).toBe('mail.google.com');
    });

    it('should return empty string for invalid URL', () => {
      expect(manager.extractDomain('not-a-url')).toBe('');
      expect(manager.extractDomain('')).toBe('');
    });
  });

  describe('matchesSitePattern()', () => {
    it('should match exact domain', () => {
      expect(manager.matchesSitePattern('youtube.com', 'youtube.com')).toBe(true);
      expect(manager.matchesSitePattern('github.com', 'github.com')).toBe(true);
    });

    it('should match wildcard patterns', () => {
      expect(manager.matchesSitePattern('www.youtube.com', '*.youtube.com')).toBe(true);
      expect(manager.matchesSitePattern('youtube.com', '*.youtube.com')).toBe(true);
      expect(manager.matchesSitePattern('m.youtube.com', '*.youtube.com')).toBe(true);
    });

    it('should not match different domains', () => {
      expect(manager.matchesSitePattern('youtube.com', 'github.com')).toBe(false);
      expect(manager.matchesSitePattern('example.com', '*.youtube.com')).toBe(false);
    });

    it('should handle empty inputs', () => {
      expect(manager.matchesSitePattern('', 'youtube.com')).toBe(false);
      expect(manager.matchesSitePattern('youtube.com', '')).toBe(false);
    });
  });

  describe('preset templates', () => {
    it('should create YouTube presets', () => {
      const presets = manager.getPresetTemplates(PRESET_SITES.YOUTUBE);

      expect(presets.length).toBeGreaterThan(0);
      expect(presets.some(p => p.id === 'youtube-play-pause')).toBe(true);
      expect(presets.some(p => p.id === 'youtube-seek-backward')).toBe(true);
      expect(presets.some(p => p.id === 'youtube-seek-forward')).toBe(true);
    });

    it('should create GitHub presets', () => {
      const presets = manager.getPresetTemplates(PRESET_SITES.GITHUB);

      expect(presets.length).toBeGreaterThan(0);
      expect(presets.some(p => p.id === 'github-next-file')).toBe(true);
      expect(presets.some(p => p.id === 'github-prev-file')).toBe(true);
    });

    it('should create Gmail presets', () => {
      const presets = manager.getPresetTemplates(PRESET_SITES.GMAIL);

      expect(presets.length).toBeGreaterThan(0);
      expect(presets.some(p => p.id === 'gmail-archive')).toBe(true);
      expect(presets.some(p => p.id === 'gmail-delete')).toBe(true);
      expect(presets.some(p => p.id === 'gmail-compose')).toBe(true);
    });

    it('should return empty array for unknown site', () => {
      const presets = manager.getPresetTemplates('unknown.com');
      expect(presets).toEqual([]);
    });
  });

  describe('installPresets()', () => {
    beforeEach(async () => {
      chrome.storage.sync.get.mockResolvedValue({});
      chrome.storage.sync.set.mockResolvedValue();
      await manager.loadConfiguration();
    });

    it('should install all presets for a site', async () => {
      await manager.installPresets(PRESET_SITES.YOUTUBE);

      const youtubeGestures = manager.configuration.siteSpecificGestures[PRESET_SITES.YOUTUBE];
      expect(youtubeGestures.length).toBeGreaterThan(0);
      expect(youtubeGestures.some(g => g.id === 'youtube-play-pause')).toBe(true);
    });
  });
});
