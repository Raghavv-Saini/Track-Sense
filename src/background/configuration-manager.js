/**
 * @fileoverview Configuration Manager - manages gesture configurations and storage
 * Handles loading, saving, and retrieving gesture configurations from Chrome storage
 */

import { CONFIG_VERSION, STORAGE_KEYS, DEFAULT_SETTINGS, PRESET_SITES } from '../shared/constants.js';

/**
 * ConfigurationManager class - manages gesture configurations and persistence
 */
export class ConfigurationManager {
  constructor() {
    this.configuration = null;
    this.presetTemplates = this.createPresetTemplates();
  }

  /**
   * Load configuration from Chrome storage
   * @returns {Promise<Configuration>} Loaded configuration
   */
  async loadConfiguration() {
    try {
      const result = await chrome.storage.sync.get([STORAGE_KEYS.CONFIG, STORAGE_KEYS.SETTINGS]);
      
      // Parse stored configuration or create default
      const storedConfig = result[STORAGE_KEYS.CONFIG];
      const storedSettings = result[STORAGE_KEYS.SETTINGS];
      
      this.configuration = {
        version: storedConfig?.version || CONFIG_VERSION,
        globalGestures: storedConfig?.globalGestures || [],
        siteSpecificGestures: storedConfig?.siteSpecificGestures || {},
        settings: storedSettings || { ...DEFAULT_SETTINGS }
      };
      
      return this.configuration;
    } catch (error) {
      console.error('Failed to load configuration:', error);
      // Return default configuration on error
      this.configuration = this.createDefaultConfiguration();
      return this.configuration;
    }
  }

  /**
   * Save configuration to Chrome storage
   * @param {Configuration} config - Configuration to save
   * @returns {Promise<void>}
   */
  async saveConfiguration(config) {
    try {
      // Validate configuration
      if (!config || typeof config !== 'object') {
        throw new Error('Invalid configuration object');
      }
      
      // Store configuration and settings separately
      await chrome.storage.sync.set({
        [STORAGE_KEYS.CONFIG]: {
          version: config.version || CONFIG_VERSION,
          globalGestures: config.globalGestures || [],
          siteSpecificGestures: config.siteSpecificGestures || {}
        },
        [STORAGE_KEYS.SETTINGS]: config.settings || DEFAULT_SETTINGS
      });
      
      this.configuration = config;
    } catch (error) {
      console.error('Failed to save configuration:', error);
      throw error;
    }
  }

  /**
   * Get gestures for a specific site URL
   * Filters by URL domain matching sitePattern
   * Site-specific gestures take priority over global gestures
   * @param {string} url - Current page URL
   * @returns {GesturePattern[]} Array of applicable gestures
   */
  getGesturesForSite(url) {
    if (!this.configuration) {
      return [];
    }
    
    const gestures = [];
    const domain = this.extractDomain(url);
    
    // First, add site-specific gestures that match the domain
    for (const [sitePattern, siteGestures] of Object.entries(this.configuration.siteSpecificGestures)) {
      if (this.matchesSitePattern(domain, sitePattern)) {
        gestures.push(...siteGestures);
      }
    }
    
    // Then add global gestures
    gestures.push(...this.configuration.globalGestures);
    
    return gestures;
  }

  /**
   * Add or update a gesture
   * @param {GesturePattern} gesture - Gesture to add/update
   * @returns {Promise<void>}
   */
  async setGesture(gesture) {
    if (!this.configuration) {
      await this.loadConfiguration();
    }
    
    // Validate gesture
    if (!gesture || !gesture.id || !gesture.type) {
      throw new Error('Invalid gesture: missing required fields (id, type)');
    }
    
    // Determine if this is a site-specific or global gesture
    if (gesture.sitePattern) {
      // Site-specific gesture
      if (!this.configuration.siteSpecificGestures[gesture.sitePattern]) {
        this.configuration.siteSpecificGestures[gesture.sitePattern] = [];
      }
      
      // Remove existing gesture with same ID
      this.configuration.siteSpecificGestures[gesture.sitePattern] = 
        this.configuration.siteSpecificGestures[gesture.sitePattern].filter(g => g.id !== gesture.id);
      
      // Add new gesture
      this.configuration.siteSpecificGestures[gesture.sitePattern].push(gesture);
    } else {
      // Global gesture
      // Remove existing gesture with same ID
      this.configuration.globalGestures = 
        this.configuration.globalGestures.filter(g => g.id !== gesture.id);
      
      // Add new gesture
      this.configuration.globalGestures.push(gesture);
    }
    
    // Save updated configuration
    await this.saveConfiguration(this.configuration);
  }

  /**
   * Remove a gesture by ID
   * @param {string} gestureId - ID of gesture to remove
   * @returns {Promise<void>}
   */
  async removeGesture(gestureId) {
    if (!this.configuration) {
      await this.loadConfiguration();
    }
    
    // Remove from global gestures
    this.configuration.globalGestures = 
      this.configuration.globalGestures.filter(g => g.id !== gestureId);
    
    // Remove from site-specific gestures
    for (const sitePattern in this.configuration.siteSpecificGestures) {
      this.configuration.siteSpecificGestures[sitePattern] = 
        this.configuration.siteSpecificGestures[sitePattern].filter(g => g.id !== gestureId);
    }
    
    // Save updated configuration
    await this.saveConfiguration(this.configuration);
  }

  /**
   * Extract domain from URL
   * @param {string} url - Full URL
   * @returns {string} Domain name
   */
  extractDomain(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch (error) {
      return '';
    }
  }

  /**
   * Check if domain matches site pattern
   * Supports wildcards (e.g., *.youtube.com matches www.youtube.com)
   * @param {string} domain - Domain to check
   * @param {string} pattern - Site pattern
   * @returns {boolean} True if domain matches pattern
   */
  matchesSitePattern(domain, pattern) {
    if (!domain || !pattern) {
      return false;
    }
    
    // Exact match
    if (domain === pattern) {
      return true;
    }
    
    // Wildcard match (*.example.com)
    if (pattern.startsWith('*.')) {
      const baseDomain = pattern.substring(2);
      return domain === baseDomain || domain.endsWith('.' + baseDomain);
    }
    
    return false;
  }

  /**
   * Create default configuration
   * @returns {Configuration} Default configuration
   */
  createDefaultConfiguration() {
    return {
      version: CONFIG_VERSION,
      globalGestures: [],
      siteSpecificGestures: {},
      settings: { ...DEFAULT_SETTINGS }
    };
  }

  /**
   * Create preset gesture templates for common sites
   * @returns {Object} Map of site patterns to preset gestures
   */
  createPresetTemplates() {
    return {
      [PRESET_SITES.YOUTUBE]: this.createYouTubePresets(),
      [PRESET_SITES.GITHUB]: this.createGitHubPresets(),
      [PRESET_SITES.GMAIL]: this.createGmailPresets()
    };
  }

  /**
   * Create YouTube preset gestures
   * @returns {GesturePattern[]} YouTube gesture presets
   */
  createYouTubePresets() {
    return [
      {
        id: 'youtube-play-pause',
        name: 'Play/Pause Video',
        type: 'tap',
        fingerCount: 2,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          maxMovement: 10,
          maxDuration: 300
        },
        sitePattern: PRESET_SITES.YOUTUBE,
        action: {
          type: 'media',
          parameters: {
            action: 'play-pause'
          }
        }
      },
      {
        id: 'youtube-seek-backward',
        name: 'Seek Backward 10s',
        type: 'swipe',
        fingerCount: 2,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'left',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.YOUTUBE,
        action: {
          type: 'media',
          parameters: {
            action: 'seek',
            value: -10
          }
        }
      },
      {
        id: 'youtube-seek-forward',
        name: 'Seek Forward 10s',
        type: 'swipe',
        fingerCount: 2,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'right',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.YOUTUBE,
        action: {
          type: 'media',
          parameters: {
            action: 'seek',
            value: 10
          }
        }
      },
      {
        id: 'youtube-volume-up',
        name: 'Volume Up',
        type: 'swipe',
        fingerCount: 2,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'up',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.YOUTUBE,
        action: {
          type: 'media',
          parameters: {
            action: 'volume',
            value: 0.1
          }
        }
      },
      {
        id: 'youtube-volume-down',
        name: 'Volume Down',
        type: 'swipe',
        fingerCount: 2,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'down',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.YOUTUBE,
        action: {
          type: 'media',
          parameters: {
            action: 'volume',
            value: -0.1
          }
        }
      }
    ];
  }

  /**
   * Create GitHub preset gestures
   * @returns {GesturePattern[]} GitHub gesture presets
   */
  createGitHubPresets() {
    return [
      {
        id: 'github-next-file',
        name: 'Next File in PR',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'right',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.GITHUB,
        action: {
          type: 'script',
          parameters: {
            code: 'document.querySelector(".js-next-file")?.click();'
          }
        }
      },
      {
        id: 'github-prev-file',
        name: 'Previous File in PR',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'left',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.GITHUB,
        action: {
          type: 'script',
          parameters: {
            code: 'document.querySelector(".js-previous-file")?.click();'
          }
        }
      },
      {
        id: 'github-scroll-top',
        name: 'Scroll to Top',
        type: 'swipe',
        fingerCount: 2,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'up',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.GITHUB,
        action: {
          type: 'scroll',
          parameters: {
            direction: 'top'
          }
        }
      }
    ];
  }

  /**
   * Create Gmail preset gestures
   * @returns {GesturePattern[]} Gmail gesture presets
   */
  createGmailPresets() {
    return [
      {
        id: 'gmail-archive',
        name: 'Archive Email',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'right',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.GMAIL,
        action: {
          type: 'script',
          parameters: {
            code: 'document.querySelector("[data-tooltip=Archive]")?.click();'
          }
        }
      },
      {
        id: 'gmail-delete',
        name: 'Delete Email',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'left',
          minDistance: 50,
          maxDuration: 500
        },
        sitePattern: PRESET_SITES.GMAIL,
        action: {
          type: 'script',
          parameters: {
            code: 'document.querySelector("[data-tooltip=Delete]")?.click();'
          }
        }
      },
      {
        id: 'gmail-compose',
        name: 'Compose New Email',
        type: 'tap',
        fingerCount: 2,
        modifiers: { alt: false, ctrl: false, shift: false, meta: false },
        parameters: {
          maxMovement: 10,
          maxDuration: 300
        },
        sitePattern: PRESET_SITES.GMAIL,
        action: {
          type: 'script',
          parameters: {
            code: 'document.querySelector("[gh=cm]")?.click();'
          }
        }
      }
    ];
  }

  /**
   * Get preset templates for a site
   * @param {string} sitePattern - Site pattern (e.g., 'youtube.com')
   * @returns {GesturePattern[]} Preset gestures for the site
   */
  getPresetTemplates(sitePattern) {
    return this.presetTemplates[sitePattern] || [];
  }

  /**
   * Install preset templates for a site
   * @param {string} sitePattern - Site pattern
   * @returns {Promise<void>}
   */
  async installPresets(sitePattern) {
    const presets = this.getPresetTemplates(sitePattern);
    
    for (const preset of presets) {
      await this.setGesture(preset);
    }
  }
}
