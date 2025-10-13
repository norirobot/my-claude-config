/**
 * Language Detection Module
 * Detects Korean/English usage and tracks language statistics
 *
 * This module provides language detection capabilities for adaptive
 * English learning strategies in the Memento app.
 *
 * Version: 1.0
 */

// Language detection and tracking system (Step 2.3)
const languageStats = {
  totalMessages: 0,
  koreanMessages: 0,
  englishMessages: 0,
  mixedMessages: 0,
  koreanCharCount: 0,
  totalCharCount: 0,
  lastLanguage: null
};

/**
 * Detect language in user message
 *
 * @param {string} text - User message to analyze
 * @returns {object} - Language detection result
 */
function detectLanguage(text) {
  if (!text || typeof text !== 'string') {
    return { language: 'unknown', hasKorean: false, hasEnglish: false, koreanPercentage: 0 };
  }

  // Regular expressions for detection
  const koreanRegex = /[\u3131-\u3163\uac00-\ud7a3]/g;
  const englishRegex = /[a-zA-Z]/g;

  const koreanMatches = text.match(koreanRegex) || [];
  const englishMatches = text.match(englishRegex) || [];

  const koreanCount = koreanMatches.length;
  const englishCount = englishMatches.length;
  const totalChars = text.replace(/\s/g, '').length; // Exclude whitespace

  const hasKorean = koreanCount > 0;
  const hasEnglish = englishCount > 0;

  let language = 'unknown';
  let koreanPercentage = 0;

  if (totalChars > 0) {
    koreanPercentage = Math.round((koreanCount / totalChars) * 100);

    if (hasKorean && hasEnglish) {
      language = 'mixed';
    } else if (hasKorean) {
      language = 'korean';
    } else if (hasEnglish) {
      language = 'english';
    }
  }

  return {
    language,
    hasKorean,
    hasEnglish,
    koreanPercentage,
    koreanCount,
    englishCount,
    totalChars
  };
}

/**
 * Update language statistics based on detection result
 *
 * @param {object} detectionResult - Result from detectLanguage()
 * @param {string} messageText - Original message text
 * @returns {object} - Updated language statistics
 */
function updateLanguageStats(detectionResult, messageText) {
  languageStats.totalMessages++;
  languageStats.totalCharCount += detectionResult.totalChars;
  languageStats.koreanCharCount += detectionResult.koreanCount;
  languageStats.lastLanguage = detectionResult.language;

  switch (detectionResult.language) {
    case 'korean':
      languageStats.koreanMessages++;
      break;
    case 'english':
      languageStats.englishMessages++;
      break;
    case 'mixed':
      languageStats.mixedMessages++;
      break;
  }

  // Log statistics every 5 messages
  if (languageStats.totalMessages % 5 === 0) {
    const koreanUsageRate = languageStats.totalMessages > 0
      ? Math.round((languageStats.koreanMessages / languageStats.totalMessages) * 100)
      : 0;

    console.log('📊 Language Usage Stats:', {
      totalMessages: languageStats.totalMessages,
      korean: `${languageStats.koreanMessages} (${koreanUsageRate}%)`,
      english: `${languageStats.englishMessages}`,
      mixed: `${languageStats.mixedMessages}`,
      overallKoreanUsage: `${Math.round((languageStats.koreanCharCount / languageStats.totalCharCount) * 100)}%`
    });
  }

  return languageStats;
}

/**
 * Get current language statistics
 *
 * @returns {object} - Current language statistics
 */
function getLanguageStats() {
  return { ...languageStats };
}

/**
 * Reset language statistics (useful for testing)
 *
 * @returns {object} - Reset statistics
 */
function resetLanguageStats() {
  languageStats.totalMessages = 0;
  languageStats.koreanMessages = 0;
  languageStats.englishMessages = 0;
  languageStats.mixedMessages = 0;
  languageStats.koreanCharCount = 0;
  languageStats.totalCharCount = 0;
  languageStats.lastLanguage = null;

  return languageStats;
}

module.exports = {
  detectLanguage,
  updateLanguageStats,
  getLanguageStats,
  resetLanguageStats
};
