const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// Import services modules
const { config } = require('../services/config');
const { generateSarahPersona } = require('../services/sarahPersona');
const { detectLanguage, updateLanguageStats } = require('../services/languageDetection');
const DatabaseService = require('../services/database');
const LearningAnalytics = require('../services/learningAnalytics');
const { transcribeAudio, validateApiKey } = require('../services/whisperService');

// Performance optimization: use built-in fetch in Electron
// Electron includes fetch by default, no need for external package

// Keep a global reference of the window object
let mainWindow;

// Database instance (Phase 3.2)
let db = null;
let currentUser = null;
let currentSessionId = null;

// Learning Analytics instance (Phase 3.3)
let analytics = null;

// Performance optimization: Audio cache for repeated texts
const audioCache = new Map();

// Performance optimization: Connection pool for reuse
let apiHeaders = null;

// Performance monitoring system
const performanceStats = {
  totalRequests: 0,
  cacheHits: 0,
  apiCalls: 0,
  totalResponseTime: 0,
  fastestResponse: Infinity,
  slowestResponse: 0,
  averageResponseTime: 0
};

function updatePerformanceStats(responseTime, cached = false) {
  performanceStats.totalRequests++;

  if (cached) {
    performanceStats.cacheHits++;
  } else {
    performanceStats.apiCalls++;
    performanceStats.totalResponseTime += responseTime;
    performanceStats.fastestResponse = Math.min(performanceStats.fastestResponse, responseTime);
    performanceStats.slowestResponse = Math.max(performanceStats.slowestResponse, responseTime);

    if (performanceStats.apiCalls > 0) {
      performanceStats.averageResponseTime = Math.round(performanceStats.totalResponseTime / performanceStats.apiCalls);
    }
  }

  // Log performance summary every 5 requests
  if (performanceStats.totalRequests % 5 === 0) {
    console.log('📊 Performance Summary:', {
      totalRequests: performanceStats.totalRequests,
      cacheHitRate: `${Math.round((performanceStats.cacheHits / performanceStats.totalRequests) * 100)}%`,
      averageApiTime: `${performanceStats.averageResponseTime}ms`,
      fastestApi: performanceStats.fastestResponse === Infinity ? 'N/A' : `${performanceStats.fastestResponse}ms`,
      slowestApi: performanceStats.slowestResponse === 0 ? 'N/A' : `${performanceStats.slowestResponse}ms`
    });
  }
}

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true,
      webSecurity: false, // 음성 인식 API 접근을 위해 임시 해제
      allowRunningInsecureContent: true // HTTPS 문제 해결
    }
  });

  // Load the HTML file directly (simple setup for now)
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  // Open DevTools for development
  mainWindow.webContents.openDevTools();

  // Emitted when the window is closed
  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

// Initialize database on app startup (Phase 3.2)
async function initializeDatabase() {
  try {
    db = new DatabaseService();
    await db.initialize();
    console.log('✅ Database initialized successfully');

    // Create or get default user
    currentUser = await db.getOrCreateUser('default_user');
    console.log('✅ Current user:', currentUser.username);

    // Create new session
    currentSessionId = `session_${Date.now()}`;
    await db.startSession(currentUser.id, currentSessionId);
    console.log('✅ Session started:', currentSessionId);

    // Phase 3.3: Initialize Learning Analytics
    analytics = new LearningAnalytics(db);
    console.log('✅ Learning Analytics initialized');
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
  }
}

// This method will be called when Electron has finished initialization
app.whenReady().then(async () => {
  await initializeDatabase();
  createWindow();
});

// Quit when all windows are closed
app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', function () {
  if (mainWindow === null) createWindow();
});

// IPC handlers for voice services
ipcMain.handle('text-to-speech', async (event, text) => {
  const startTime = Date.now();
  console.log('🎵 Text to speech requested:', text);

  try {
    // Input validation
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      throw new Error('텍스트를 입력해주세요');
    }

    if (text.length > 1000) {
      throw new Error('텍스트는 1000자 이하로 입력해주세요');
    }

    const cleanText = text.trim();

    // Performance optimization: Check cache first
    const cacheKey = `${cleanText}_${process.env.VOICE_ID || 'pNInz6obpgDQGcFmaJgB'}`;
    if (audioCache.has(cacheKey)) {
      const cachedData = audioCache.get(cacheKey);
      const responseTime = Date.now() - startTime;

      console.log(`🚀 Cache hit! Response time: ${responseTime}ms`);

      // Save cached audio and play it
      const timestamp = Date.now();
      const tempDir = path.join(__dirname, '../../temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      const tempAudioPath = path.join(tempDir, `audio_${timestamp}.mp3`);
      fs.writeFileSync(tempAudioPath, cachedData.buffer);

      // Play the audio file
      const { shell } = require('electron');
      try {
        await shell.openPath(tempAudioPath);
      } catch (playError) {
        console.warn('⚠️ 오디오 자동 재생 실패');
      }

      // Clean up temp file
      setTimeout(() => {
        try {
          if (fs.existsSync(tempAudioPath)) {
            fs.unlinkSync(tempAudioPath);
          }
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError.message);
        }
      }, config.performance.audioCleanupDelay);

      // Update performance stats for cache hit
      updatePerformanceStats(responseTime, true);

      return {
        success: true,
        message: `✅ 캐시된 음성 출력! (${responseTime}ms) 🚀`,
        responseTime: responseTime,
        audioSize: cachedData.size,
        cached: true
      };
    }

    const apiKey = config.apis.elevenlabs.apiKey;
    const voiceId = config.apis.elevenlabs.voiceId;

    if (!apiKey || apiKey === 'your_elevenlabs_api_key_here') {
      throw new Error('ElevenLabs API 키가 설정되지 않았습니다. .env 파일을 확인해주세요');
    }

    console.log('🔑 API Key found, making request to ElevenLabs...');

    // Performance optimization: Prepare headers once
    if (!apiHeaders) {
      apiHeaders = {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': apiKey
      };
    }

    // Timeout for API request
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.performance.elevenlabsTimeout);

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: apiHeaders,
      body: JSON.stringify({
        text: cleanText,
        model_id: config.apis.elevenlabs.model,
        voice_settings: {
          stability: config.voice.stability,
          similarity_boost: config.voice.similarityBoost,
          style: config.voice.style,
          use_speaker_boost: config.voice.useSpeakerBoost
        },
        pronunciation_dictionary_locators: [],
        seed: null,
        previous_text: null,
        next_text: null
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorMessage = `API 요청 실패 (상태: ${response.status})`;

      try {
        const errorText = await response.text();
        if (response.status === 401) {
          errorMessage = 'API 키가 유효하지 않습니다';
        } else if (response.status === 422) {
          errorMessage = '요청 데이터가 올바르지 않습니다';
        } else if (response.status >= 500) {
          errorMessage = 'ElevenLabs 서버에 문제가 있습니다. 잠시 후 다시 시도해주세요';
        } else {
          errorMessage += `: ${errorText}`;
        }
      } catch (e) {
        // Failed to parse error response
      }

      throw new Error(errorMessage);
    }

    // Get audio data as buffer
    const audioBuffer = await response.arrayBuffer();
    const responseTime = Date.now() - startTime;

    if (audioBuffer.byteLength === 0) {
      throw new Error('생성된 오디오가 비어있습니다');
    }

    console.log(`✅ Audio generated successfully! Response time: ${responseTime}ms, Size: ${audioBuffer.byteLength} bytes`);

    // Performance optimization: Cache the audio data
    const audioBufferCopy = Buffer.from(audioBuffer);

    // Manage cache size
    if (audioCache.size >= config.performance.maxCacheSize) {
      const firstKey = audioCache.keys().next().value;
      audioCache.delete(firstKey);
      console.log('🗑️ Cache cleaned: removed oldest entry');
    }

    audioCache.set(cacheKey, {
      buffer: audioBufferCopy,
      size: audioBuffer.byteLength,
      timestamp: Date.now()
    });
    console.log(`💾 Audio cached for: "${cleanText}" (Cache size: ${audioCache.size}/${config.performance.maxCacheSize})`);

    // Create temp directory if it doesn't exist
    const tempDir = path.join(__dirname, '../../temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Save audio temporarily and play it
    const timestamp = Date.now();
    const tempAudioPath = path.join(tempDir, `audio_${timestamp}.mp3`);

    try {
      fs.writeFileSync(tempAudioPath, audioBufferCopy);
    } catch (writeError) {
      throw new Error('오디오 파일 저장에 실패했습니다');
    }

    // Play the audio file
    const { shell } = require('electron');
    try {
      await shell.openPath(tempAudioPath);
    } catch (playError) {
      console.warn('⚠️ 오디오 자동 재생 실패. 시스템 기본 플레이어를 찾을 수 없습니다.');
    }

    // Clean up temp file after a delay
    setTimeout(() => {
      try {
        if (fs.existsSync(tempAudioPath)) {
          fs.unlinkSync(tempAudioPath);
          console.log('🗑️ Temp audio file cleaned up');
        }
      } catch (cleanupError) {
        console.warn('⚠️ Failed to cleanup temp file:', cleanupError.message);
      }
    }, config.performance.audioCleanupDelay);

    // Update performance stats for API call
    updatePerformanceStats(responseTime, false);

    return {
      success: true,
      message: `✅ 음성 출력 성공! (${responseTime}ms)`,
      responseTime: responseTime,
      audioSize: audioBuffer.byteLength,
      cached: false
    };

  } catch (error) {
    const responseTime = Date.now() - startTime;

    // Log detailed error for debugging
    console.error('❌ Text to speech error details:', {
      message: error.message,
      name: error.name,
      responseTime: responseTime
    });

    // Handle specific error types
    let userMessage = error.message;
    if (error.name === 'AbortError') {
      userMessage = '요청 시간이 초과되었습니다. 네트워크 연결을 확인해주세요';
    } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
      userMessage = '네트워크 연결에 문제가 있습니다';
    }

    return {
      success: false,
      message: `❌ ${userMessage}`,
      responseTime: responseTime,
      errorType: error.name
    };
  }
});

// Phase 6: Whisper API Speech-to-Text handler
ipcMain.handle('speech-to-text', async (event, audioBuffer, filename = 'recording.webm') => {
  const startTime = Date.now();
  console.log('🎤 Speech-to-text requested via Whisper API');

  try {
    // Validate API key first
    if (!validateApiKey()) {
      throw new Error('OpenAI API key is not configured. Please add OPENAI_API_KEY to .env file');
    }

    // Convert audioBuffer to Buffer if needed
    const buffer = Buffer.isBuffer(audioBuffer) ? audioBuffer : Buffer.from(audioBuffer);

    if (buffer.length === 0) {
      throw new Error('Audio data is empty. Please record some audio first');
    }

    console.log(`📦 Received audio data: ${(buffer.length / 1024).toFixed(2)}KB`);

    // Call Whisper API
    const result = await transcribeAudio(buffer, filename);

    if (!result.success) {
      throw new Error(result.error || 'Transcription failed');
    }

    const totalTime = Date.now() - startTime;
    console.log(`✅ Speech-to-text completed in ${totalTime}ms`);

    return {
      success: true,
      text: result.text,
      duration: totalTime,
      message: `✅ 음성 인식 완료 (${totalTime}ms): "${result.text}"`
    };

  } catch (error) {
    const totalTime = Date.now() - startTime;
    console.error('❌ Speech-to-text error:', error.message);

    return {
      success: false,
      error: error.message,
      duration: totalTime,
      message: `❌ 음성 인식 실패: ${error.message}`
    };
  }
});

// Claude API conversation handler
ipcMain.handle('chat-with-claude', async (event, userMessage, conversationHistory) => {
  console.log('🗣️ Chat with Claude requested:', userMessage);
  return await callClaudeAPI(userMessage, conversationHistory);
});

// Performance statistics handler
ipcMain.handle('get-performance-stats', async (event) => {
  const cacheHitRate = performanceStats.totalRequests > 0
    ? Math.round((performanceStats.cacheHits / performanceStats.totalRequests) * 100)
    : 0;

  return {
    success: true,
    stats: {
      ...performanceStats,
      cacheHitRate: `${cacheHitRate}%`,
      fastestResponse: performanceStats.fastestResponse === Infinity ? 0 : performanceStats.fastestResponse,
      performanceGrade: getPerformanceGrade(performanceStats.averageResponseTime)
    }
  };
});

function getPerformanceGrade(avgTime) {
  if (avgTime === 0) return 'N/A';
  if (avgTime < config.performance.excellentThreshold) return 'Excellent';
  if (avgTime < config.performance.goodThreshold) return 'Good';
  if (avgTime < config.performance.fairThreshold) return 'Fair';
  return 'Poor';
}

// Claude API integration for AI conversation
async function callClaudeAPI(userMessage, conversationHistory = []) {
  const startTime = Date.now();

  try {
    console.log('🤖 Starting Claude API call...');
    console.log('🔑 API Key exists:', !!config.apis.claude.apiKey);
    console.log('💬 User message:', userMessage);
    console.log('📋 Conversation history length:', conversationHistory.length);

    if (!config.apis.claude.apiKey) {
      throw new Error('Claude API 키가 설정되지 않았습니다');
    }

    if (!userMessage || typeof userMessage !== 'string' || userMessage.trim().length === 0) {
      throw new Error('메시지가 비어있습니다');
    }

    // Step 2.3: Detect language and update statistics
    const languageDetection = detectLanguage(userMessage);
    const stats = updateLanguageStats(languageDetection, userMessage);

    console.log('🔍 Language Detection:', {
      language: languageDetection.language,
      koreanPercentage: `${languageDetection.koreanPercentage}%`,
      hasKorean: languageDetection.hasKorean,
      hasEnglish: languageDetection.hasEnglish
    });

    // Phase 5.3: Get error patterns for review
    let reviewPatterns = [];
    if (db && currentUser) {
      try {
        reviewPatterns = await db.getErrorPatternsForReview(currentUser.id);
        if (reviewPatterns.length > 0) {
          console.log(`📚 Found ${reviewPatterns.length} error patterns for review`);
        }
      } catch (reviewError) {
        console.warn('⚠️ Failed to get review patterns:', reviewError.message);
      }
    }

    // Generate Sarah persona using modular service
    const sarahPersona = generateSarahPersona(stats, languageDetection, conversationHistory, reviewPatterns);

    // Build conversation messages (system message goes as top-level parameter)
    const messages = [];

    // Add conversation history
    conversationHistory.forEach(msg => {
      messages.push({
        role: msg.role,
        content: msg.content
      });
    });

    // Add current user message
    messages.push({
      role: "user",
      content: userMessage.trim()
    });

    const requestBody = {
      model: config.apis.claude.model,
      max_tokens: config.apis.claude.maxTokens,
      temperature: config.apis.claude.temperature,
      system: sarahPersona,
      messages: messages
    };

    // Log the request body for debugging
    console.log('📝 Request body:', JSON.stringify(requestBody, null, 2));

    console.log('📤 Sending request to Claude API...');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, config.performance.claudeTimeout);

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apis.claude.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    console.log('📡 Response status:', response.status);
    console.log('📡 Response headers:', response.headers);

    if (!response.ok) {
      let errorMessage = `Claude API 요청 실패 (상태: ${response.status})`;

      try {
        const errorData = await response.json();
        console.log('❌ Error response data:', errorData);

        if (response.status === 401) {
          errorMessage = 'Claude API 키가 유효하지 않습니다';
        } else if (response.status === 400) {
          errorMessage = `요청 형식이 올바르지 않습니다: ${errorData.error?.message || JSON.stringify(errorData)}`;
        } else if (response.status === 429) {
          errorMessage = 'API 사용량 한도를 초과했습니다';
        } else if (response.status >= 500) {
          errorMessage = 'Claude 서버에 문제가 있습니다. 잠시 후 다시 시도해주세요';
        } else {
          errorMessage += `: ${errorData.error?.message || 'Unknown error'}`;
        }
      } catch (e) {
        console.log('❌ Failed to parse error response:', e);
      }

      throw new Error(errorMessage);
    }

    const data = await response.json();
    const responseTime = Date.now() - startTime;

    if (!data.content || !data.content[0] || !data.content[0].text) {
      throw new Error('Claude API에서 유효한 응답을 받지 못했습니다');
    }

    let aiResponse = data.content[0].text.trim();
    let errorPatterns = null;

    // Phase 5.2: Parse ERROR_ANALYSIS from Sarah's response
    const errorAnalysisMatch = aiResponse.match(/<<<ERROR_ANALYSIS>>>([\s\S]*?)<<<END_ERROR_ANALYSIS>>>/);
    if (errorAnalysisMatch) {
      try {
        const errorJson = errorAnalysisMatch[1].trim();
        errorPatterns = JSON.parse(errorJson);

        // Remove ERROR_ANALYSIS section from user-visible response
        aiResponse = aiResponse.replace(/<<<ERROR_ANALYSIS>>>[\s\S]*?<<<END_ERROR_ANALYSIS>>>/, '').trim();

        console.log('🔍 Error patterns detected:', errorPatterns.errors.length);
      } catch (parseError) {
        console.warn('⚠️ Failed to parse ERROR_ANALYSIS:', parseError.message);
      }
    }

    console.log(`✅ Claude API 응답 성공! Response time: ${responseTime}ms`);
    console.log(`📝 AI Response: ${aiResponse.substring(0, 100)}...`);

    // Phase 3.2: Save conversation to database
    if (db && currentUser) {
      try {
        // Save user message
        const userMessageId = await db.saveMessage(
          currentUser.id,
          'user',
          userMessage.trim(),
          languageDetection.language,
          currentSessionId
        );

        // Save AI response
        await db.saveMessage(
          currentUser.id,
          'assistant',
          aiResponse,
          'english', // Sarah always responds in English
          currentSessionId
        );

        console.log('💾 Conversation saved to database');

        // Phase 5.2: Save error patterns to database
        if (errorPatterns && errorPatterns.errors && errorPatterns.errors.length > 0) {
          console.log('📝 Saving error patterns to database...');
          for (const error of errorPatterns.errors) {
            try {
              await db.saveErrorPattern(
                currentUser.id,
                {
                  error_type: error.type,
                  original_phrase: error.original,
                  corrected_phrase: error.corrected,
                  explanation: error.explanation,
                  context: error.context
                },
                userMessageId
              );
              console.log(`✅ Error pattern saved: "${error.original}" → "${error.corrected}"`);
            } catch (errorSaveError) {
              console.error('❌ Failed to save error pattern:', errorSaveError);
            }
          }
        }
      } catch (dbError) {
        console.error('❌ Failed to save conversation:', dbError);
        // Don't fail the request if database save fails
      }
    }

    return {
      success: true,
      message: aiResponse,
      responseTime: responseTime,
      usage: data.usage || {},
      // Step 2.3: Include language detection data
      languageDetection: {
        detected: languageDetection.language,
        koreanPercentage: languageDetection.koreanPercentage,
        hasKorean: languageDetection.hasKorean,
        hasEnglish: languageDetection.hasEnglish
      },
      languageStats: {
        totalMessages: stats.totalMessages,
        koreanMessages: stats.koreanMessages,
        englishMessages: stats.englishMessages,
        mixedMessages: stats.mixedMessages,
        koreanUsageRate: stats.totalMessages > 0
          ? Math.round((stats.koreanMessages / stats.totalMessages) * 100)
          : 0
      }
    };

  } catch (error) {
    const responseTime = Date.now() - startTime;

    if (error.name === 'AbortError') {
      console.error('❌ Claude API 타임아웃');
      return {
        success: false,
        error: 'Claude API 응답 시간이 너무 오래 걸립니다. 다시 시도해주세요.',
        responseTime: responseTime
      };
    }

    console.error('❌ Claude API 에러:', error.message);
    return {
      success: false,
      error: error.message,
      responseTime: responseTime
    };
  }
}

// ========================================
// Phase 3.3: Learning Analytics IPC Handlers
// ========================================

// Get full dashboard summary
ipcMain.handle('get-learning-dashboard', async (event, days = 30) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    console.log(`📊 Fetching dashboard summary for last ${days} days...`);
    const dashboard = await analytics.getDashboardSummary(currentUser.id, days);

    return {
      success: true,
      data: dashboard
    };
  } catch (error) {
    console.error('❌ Failed to get dashboard:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get overview statistics
ipcMain.handle('get-learning-overview', async (event, days = 30) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const overview = await analytics.getOverviewStats(currentUser.id, days);

    return {
      success: true,
      data: overview
    };
  } catch (error) {
    console.error('❌ Failed to get overview:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get learning trends (daily breakdown)
ipcMain.handle('get-learning-trends', async (event, days = 30) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const trends = await analytics.getLearningTrends(currentUser.id, days);

    return {
      success: true,
      data: trends
    };
  } catch (error) {
    console.error('❌ Failed to get trends:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get weekly comparison
ipcMain.handle('get-weekly-comparison', async (event) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const comparison = await analytics.getWeeklyComparison(currentUser.id);

    return {
      success: true,
      data: comparison
    };
  } catch (error) {
    console.error('❌ Failed to get weekly comparison:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get hourly activity pattern
ipcMain.handle('get-hourly-pattern', async (event, days = 30) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const pattern = await analytics.getHourlyPattern(currentUser.id, days);

    return {
      success: true,
      data: pattern
    };
  } catch (error) {
    console.error('❌ Failed to get hourly pattern:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get weekday activity pattern
ipcMain.handle('get-weekday-pattern', async (event, days = 30) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const pattern = await analytics.getWeekdayPattern(currentUser.id, days);

    return {
      success: true,
      data: pattern
    };
  } catch (error) {
    console.error('❌ Failed to get weekday pattern:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get progress analysis (3 periods)
ipcMain.handle('get-progress-analysis', async (event) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const progress = await analytics.getProgressAnalysis(currentUser.id);

    return {
      success: true,
      data: progress
    };
  } catch (error) {
    console.error('❌ Failed to get progress analysis:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get goal progress for today
ipcMain.handle('get-goal-progress', async (event, dailyGoal = 20) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const goalProgress = await analytics.getGoalProgress(currentUser.id, dailyGoal);

    return {
      success: true,
      data: goalProgress
    };
  } catch (error) {
    console.error('❌ Failed to get goal progress:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get best records (personal bests)
ipcMain.handle('get-best-records', async (event) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const records = await analytics.getBestRecords(currentUser.id);

    return {
      success: true,
      data: records
    };
  } catch (error) {
    console.error('❌ Failed to get best records:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// Get recent activity
ipcMain.handle('get-recent-activity', async (event, days = 7) => {
  try {
    if (!analytics || !currentUser) {
      throw new Error('Analytics not initialized');
    }

    const activity = await analytics.getRecentActivity(currentUser.id, days);

    return {
      success: true,
      data: activity
    };
  } catch (error) {
    console.error('❌ Failed to get recent activity:', error);
    return {
      success: false,
      error: error.message
    };
  }
});