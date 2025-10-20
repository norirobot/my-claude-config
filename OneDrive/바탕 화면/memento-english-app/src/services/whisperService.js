/**
 * OpenAI Whisper API Service
 * Speech-to-Text conversion using Whisper-1 model
 *
 * API Docs: https://platform.openai.com/docs/guides/speech-to-text
 * Pricing: $0.006 per minute (~420원/시간)
 */

const axios = require('axios');
const FormData = require('form-data');
const { config } = require('./config');

/**
 * Transcribe audio to text using OpenAI Whisper API
 *
 * @param {Buffer} audioBuffer - Audio file buffer (webm, mp3, wav, etc.)
 * @param {string} filename - Original filename (with extension)
 * @returns {Promise<{success: boolean, text?: string, duration?: number, error?: string}>}
 */
async function transcribeAudio(audioBuffer, filename = 'audio.webm') {
  const startTime = Date.now();

  try {
    console.log(`🎤 Starting Whisper transcription for "${filename}"...`);
    console.log(`📦 Audio size: ${(audioBuffer.length / 1024).toFixed(2)}KB`);

    // Validate API key
    if (!config.apis.openai?.apiKey || config.apis.openai.apiKey === 'your_openai_api_key_here') {
      throw new Error('OpenAI API key is not configured. Please add OPENAI_API_KEY to .env file');
    }

    // Create form data
    const formData = new FormData();
    formData.append('file', audioBuffer, {
      filename: filename,
      contentType: 'audio/webm'
    });
    formData.append('model', config.apis.openai.whisperModel || 'whisper-1');
    formData.append('language', 'en'); // English for better accuracy
    formData.append('response_format', 'text'); // Plain text response

    // Call Whisper API
    const response = await axios.post(
      'https://api.openai.com/v1/audio/transcriptions',
      formData,
      {
        headers: {
          'Authorization': `Bearer ${config.apis.openai.apiKey}`,
          ...formData.getHeaders()
        },
        timeout: config.apis.openai.transcriptionTimeout || 15000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity
      }
    );

    const duration = Date.now() - startTime;
    const text = response.data.trim();

    console.log(`✅ Whisper transcription successful (${duration}ms)`);
    console.log(`📝 Transcribed text: "${text}"`);
    console.log(`💰 Estimated cost: $${(audioBuffer.length / 1024 / 1024 * 0.006).toFixed(6)}`);

    return {
      success: true,
      text: text,
      duration: duration
    };

  } catch (error) {
    const duration = Date.now() - startTime;

    // Detailed error handling
    let errorMessage = error.message;

    if (error.response) {
      // API responded with error
      const status = error.response.status;
      const data = error.response.data;

      if (status === 401) {
        errorMessage = 'Invalid OpenAI API key. Please check your OPENAI_API_KEY in .env file';
      } else if (status === 429) {
        errorMessage = 'OpenAI API rate limit exceeded. Please try again later';
      } else if (status === 413) {
        errorMessage = 'Audio file too large (max 25MB). Please record shorter audio';
      } else {
        errorMessage = `OpenAI API error (${status}): ${data.error?.message || 'Unknown error'}`;
      }
    } else if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      errorMessage = 'Request timeout. Please check your internet connection';
    } else if (error.code === 'ENOTFOUND') {
      errorMessage = 'Cannot connect to OpenAI API. Please check your internet connection';
    }

    console.error(`❌ Whisper API error (${duration}ms):`, errorMessage);

    return {
      success: false,
      error: errorMessage,
      duration: duration
    };
  }
}

/**
 * Validate OpenAI API key configuration
 *
 * @returns {boolean}
 */
function validateApiKey() {
  const apiKey = config.apis.openai?.apiKey;

  if (!apiKey || apiKey === 'your_openai_api_key_here') {
    console.error('❌ OpenAI API key is not configured');
    console.error('   Please add OPENAI_API_KEY to your .env file');
    console.error('   Get your API key from: https://platform.openai.com/api-keys');
    return false;
  }

  if (!apiKey.startsWith('sk-')) {
    console.error('❌ Invalid OpenAI API key format (should start with "sk-")');
    return false;
  }

  console.log('✅ OpenAI API key is configured');
  return true;
}

/**
 * Calculate estimated cost for audio transcription
 *
 * @param {number} audioLengthInBytes - Audio file size in bytes
 * @returns {number} Estimated cost in USD
 */
function estimateCost(audioLengthInBytes) {
  // Whisper API: $0.006 per minute
  // Approximate: 1MB ≈ 1 minute for typical voice recording
  const estimatedMinutes = audioLengthInBytes / 1024 / 1024;
  return estimatedMinutes * 0.006;
}

module.exports = {
  transcribeAudio,
  validateApiKey,
  estimateCost
};
