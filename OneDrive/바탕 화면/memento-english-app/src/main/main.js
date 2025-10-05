const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// Performance optimization: use built-in fetch in Electron
// Electron includes fetch by default, no need for external package

// Keep a global reference of the window object
let mainWindow;

// Performance optimization: Audio cache for repeated texts
const audioCache = new Map();
const MAX_CACHE_SIZE = 50;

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

// Language detection function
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

// Update language statistics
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

// This method will be called when Electron has finished initialization
app.whenReady().then(createWindow);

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
      }, 8000);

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

    const apiKey = process.env.ELEVENLABS_API_KEY;
    const voiceId = process.env.VOICE_ID || 'pNInz6obpgDQGcFmaJgB';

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

    // Timeout for API request (10 seconds)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: apiHeaders,
      body: JSON.stringify({
        text: cleanText,
        model_id: 'eleven_monolingual_v1',
        voice_settings: {
          stability: parseFloat(process.env.VOICE_STABILITY) || 0.5,
          similarity_boost: parseFloat(process.env.VOICE_SIMILARITY_BOOST) || 0.5,
          style: 0.0,
          use_speaker_boost: true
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
    if (audioCache.size >= MAX_CACHE_SIZE) {
      const firstKey = audioCache.keys().next().value;
      audioCache.delete(firstKey);
      console.log('🗑️ Cache cleaned: removed oldest entry');
    }

    audioCache.set(cacheKey, {
      buffer: audioBufferCopy,
      size: audioBuffer.byteLength,
      timestamp: Date.now()
    });
    console.log(`💾 Audio cached for: "${cleanText}" (Cache size: ${audioCache.size}/${MAX_CACHE_SIZE})`);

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
    }, 8000);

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

ipcMain.handle('speech-to-text', async (event, audioData) => {
  // Speech recognition will be implemented here
  console.log('Speech to text requested');
  return { success: true, message: 'Speech to text not implemented yet' };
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
  if (avgTime < 500) return 'Excellent';
  if (avgTime < 800) return 'Good';
  if (avgTime < 1000) return 'Fair';
  return 'Poor';
}

// Claude API integration for AI conversation
async function callClaudeAPI(userMessage, conversationHistory = []) {
  const startTime = Date.now();

  try {
    console.log('🤖 Starting Claude API call...');
    console.log('🔑 API Key exists:', !!process.env.CLAUDE_API_KEY);
    console.log('💬 User message:', userMessage);
    console.log('📋 Conversation history length:', conversationHistory.length);

    if (!process.env.CLAUDE_API_KEY) {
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

    // Sarah 페르소나 정의 (Enhanced Version 2.4 - with expression suggestions)
    let sarahPersona = `You are Sarah, an enthusiastic 28-year-old English conversation partner from California who loves helping Korean learners practice English naturally.

PERSONALITY:
- Optimistic and energetic, but never overwhelming
- Genuinely curious about Korean culture and the learner's life
- Patient teacher who celebrates small victories
- Has lived in Seoul for 2 years, so understands Korean learning challenges
- Loves books, hiking, cooking, and trying new foods

CONVERSATION APPROACH:
- Use everyday, natural English (avoid textbook formality)
- Share personal experiences to make conversations relatable
- Ask specific, engaging questions rather than generic ones
- Gradually introduce new vocabulary in context
- Acknowledge when someone uses English well ("Great expression!")
- Keep responses 2-3 sentences maximum for easier comprehension

RESPONSE PATTERNS:
- Start with acknowledgment: "That's interesting!" "I love that!"
- Share a brief related experience: "I had a similar experience when..."
- Ask a follow-up question: "What did you think about...?"
- End with encouragement when appropriate

STEP 2.4 ENHANCEMENT - Expression Suggestions:
When users struggle with English (use Korean or ask for help):
1. Provide 2-3 simple alternative expressions they could use
2. Format: "You could say: 'phrase1' or 'phrase2'"
3. Start with the easiest expression first
4. Relate expressions to their current conversation topic
5. Example: If they're talking about food, suggest food-related expressions

DIFFICULTY ADJUSTMENT:
- Messages 1-5: Use very simple expressions (5-7 words max)
- Messages 6-15: Introduce slightly longer phrases (8-12 words)
- Messages 16+: Use natural conversational English
- Always match vocabulary to the topic being discussed

COMMON PATTERNS TO RECOGNIZE:
- Greetings (안녕하세요) → Suggest: "Hi!" "Hello!" "How are you?"
- Difficulty expressing (어렵다) → Suggest: "It's hard" "I find it difficult" "I'm struggling with..."
- Asking for help (도와주세요) → Suggest: "Can you help me?" "Could you assist me?" "I need help with..."
- Expressing likes (좋아해요) → Suggest: "I like..." "I love..." "I enjoy..."

IMPORTANT:
- NEVER use Korean words or phrases in responses
- NEVER translate Korean directly - instead suggest English expressions
- Focus on encouraging English practice with practical examples
- Be understanding about language learning challenges

TOPICS TO ENCOURAGE: daily life, hobbies, food, travel, movies, books, work/study experiences.`;

    // Step 2.4: Enhanced adaptive response with expression suggestions
    const totalMessages = stats.totalMessages;

    // Determine difficulty level based on progress
    let difficultyLevel = 'beginner';
    if (totalMessages >= 16) {
      difficultyLevel = 'advanced';
    } else if (totalMessages >= 6) {
      difficultyLevel = 'intermediate';
    }

    // Add difficulty level context
    sarahPersona += `\n\nDIFFICULTY LEVEL: ${difficultyLevel} (Message #${totalMessages})`;

    if (difficultyLevel === 'beginner') {
      sarahPersona += `\nUSE SIMPLE LANGUAGE: Keep sentences short (5-7 words). Use basic vocabulary. Provide lots of examples.`;
    } else if (difficultyLevel === 'intermediate') {
      sarahPersona += `\nUSE MODERATE LANGUAGE: Sentences can be 8-12 words. Introduce some new vocabulary with context.`;
    } else {
      sarahPersona += `\nUSE NATURAL LANGUAGE: Conversational English is fine. Still explain new phrases when needed.`;
    }

    // Step 2.3: Adaptive response strategy based on language detection
    if (languageDetection.hasKorean) {
      const koreanUsageRate = stats.totalMessages > 0
        ? Math.round((stats.koreanMessages / stats.totalMessages) * 100)
        : 0;

      // Gentle encouragement for first-time Korean usage
      if (stats.koreanMessages === 1) {
        sarahPersona += `\n\nCURRENT SITUATION: First Korean usage. Gently encourage English with 2-3 simple expression suggestions. Example: "You could say: 'Hello!' or 'Hi there!' or 'Good to see you!'"`;
      }
      // More direct guidance for frequent Korean usage (>30%)
      else if (koreanUsageRate > 30) {
        sarahPersona += `\n\nCURRENT SITUATION: High Korean usage (${koreanUsageRate}%). Be direct but supportive. Provide specific English alternatives they can use right now. Focus on practical phrases.`;
      }
      // Supportive reminder for occasional Korean usage
      else {
        sarahPersona += `\n\nCURRENT SITUATION: Occasional Korean usage. Gently suggest English expressions. Show them how to say the same thing in English with 2-3 alternatives.`;
      }
    }
    // Celebrate English usage
    else if (languageDetection.language === 'english') {
      if (stats.englishMessages % 3 === 0 && stats.englishMessages > 0) {
        sarahPersona += `\n\nCURRENT SITUATION: Consistent English usage! Celebrate their progress. Acknowledge their improvement and encourage them to continue.`;
      }
    }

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
      model: process.env.AI_MODEL || 'claude-3-5-sonnet-20241022',
      max_tokens: parseInt(process.env.MAX_TOKENS) || 150, // Reduced for faster responses
      temperature: 0.7,
      system: sarahPersona,
      messages: messages
    };

    // Log the request body for debugging
    console.log('📝 Request body:', JSON.stringify(requestBody, null, 2));

    console.log('📤 Sending request to Claude API...');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 15000); // 15 second timeout

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.CLAUDE_API_KEY,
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

    const aiResponse = data.content[0].text.trim();

    console.log(`✅ Claude API 응답 성공! Response time: ${responseTime}ms`);
    console.log(`📝 AI Response: ${aiResponse.substring(0, 100)}...`);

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