/**
 * Configuration Management Module
 * Centralizes all application settings and environment variables
 *
 * This file loads settings from .env and provides a single source of truth
 * for all configuration values used throughout the application.
 */

require('dotenv').config();

/**
 * Application Configuration Object
 */
const config = {
  // ==================== API Keys ====================
  apis: {
    elevenlabs: {
      apiKey: process.env.ELEVENLABS_API_KEY || '',
      voiceId: process.env.VOICE_ID || 'pNInz6obpgDQGcFmaJgB',
      model: process.env.VOICE_MODEL || 'eleven_monolingual_v1'
    },
    claude: {
      apiKey: process.env.CLAUDE_API_KEY || '',
      model: process.env.AI_MODEL || 'claude-3-5-sonnet-20241022',
      maxTokens: parseInt(process.env.MAX_TOKENS) || 300,
      temperature: parseFloat(process.env.TEMPERATURE) || 0.7
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY || '',
      whisperModel: process.env.WHISPER_MODEL || 'whisper-1',
      transcriptionTimeout: parseInt(process.env.WHISPER_TIMEOUT) || 15000
    }
  },

  // ==================== Voice Settings ====================
  voice: {
    stability: parseFloat(process.env.VOICE_STABILITY) || 0.5,
    similarityBoost: parseFloat(process.env.VOICE_SIMILARITY_BOOST) || 0.5,
    style: 0.0,
    useSpeakerBoost: true
  },

  // ==================== Performance Settings ====================
  performance: {
    // Audio cache settings
    maxCacheSize: parseInt(process.env.MAX_CACHE_SIZE) || 50,
    audioCleanupDelay: parseInt(process.env.AUDIO_CLEANUP_DELAY) || 8000, // milliseconds

    // API timeout settings
    elevenlabsTimeout: parseInt(process.env.ELEVENLABS_TIMEOUT) || 10000, // 10 seconds
    claudeTimeout: parseInt(process.env.CLAUDE_TIMEOUT) || 15000, // 15 seconds

    // Performance monitoring
    statsReportInterval: parseInt(process.env.STATS_REPORT_INTERVAL) || 5, // Report stats every N requests

    // Performance grade thresholds
    excellentThreshold: parseInt(process.env.PERFORMANCE_EXCELLENT_THRESHOLD) || 500,
    goodThreshold: parseInt(process.env.PERFORMANCE_GOOD_THRESHOLD) || 800,
    fairThreshold: parseInt(process.env.PERFORMANCE_FAIR_THRESHOLD) || 1000
  },

  // ==================== Conversation Settings ====================
  conversation: {
    maxHistoryLength: 10, // Maximum conversation messages to keep
    maxMessageLength: 1000, // Maximum user message length

    // Difficulty progression thresholds
    beginnerThreshold: 5, // Messages 1-5
    intermediateThreshold: 15 // Messages 6-15, 16+ is advanced
  },

  // ==================== Language Detection Settings ====================
  languageDetection: {
    koreanRegex: /[\u3131-\u3163\uac00-\ud7a3]/g,
    englishRegex: /[a-zA-Z]/g,

    // Korean usage thresholds for adaptive responses
    highKoreanUsageThreshold: 30, // Percentage
    englishCelebrationInterval: 3 // Celebrate every N English messages
  },

  // ==================== Electron Window Settings ====================
  window: {
    width: 1200,
    height: 800,
    openDevTools: true // Set to false for production
  },

  // ==================== File Paths ====================
  paths: {
    tempDir: '../../temp',
    audioFilePrefix: 'audio_'
  },

  // ==================== Validation Rules ====================
  validation: {
    minTextLength: 1,
    maxTextLength: 1000
  }
};

/**
 * Validate required configuration
 * Throws errors if critical settings are missing
 */
function validateConfig() {
  const errors = [];

  // Check ElevenLabs API key
  if (!config.apis.elevenlabs.apiKey ||
      config.apis.elevenlabs.apiKey === 'your_elevenlabs_api_key_here') {
    errors.push('ElevenLabs API key is not configured');
  }

  // Check Claude API key
  if (!config.apis.claude.apiKey ||
      config.apis.claude.apiKey === 'your_claude_api_key_here') {
    errors.push('Claude API key is not configured');
  }

  // Check voice ID
  if (!config.apis.elevenlabs.voiceId) {
    errors.push('Voice ID is not configured');
  }

  return {
    isValid: errors.length === 0,
    errors: errors
  };
}

/**
 * Get configuration value by path
 * Example: getConfig('apis.claude.model')
 *
 * @param {string} path - Dot-notation path to config value
 * @returns {*} - Configuration value
 */
function getConfig(path) {
  return path.split('.').reduce((obj, key) => obj?.[key], config);
}

/**
 * Check if API keys are configured
 *
 * @returns {object} - Status of API key configuration
 */
function checkApiKeys() {
  return {
    elevenlabs: !!config.apis.elevenlabs.apiKey &&
                config.apis.elevenlabs.apiKey !== 'your_elevenlabs_api_key_here',
    claude: !!config.apis.claude.apiKey &&
            config.apis.claude.apiKey !== 'your_claude_api_key_here',
    openai: !!config.apis.openai.apiKey &&
            config.apis.openai.apiKey !== 'your_openai_api_key_here'
  };
}

module.exports = {
  config,
  validateConfig,
  getConfig,
  checkApiKeys
};
