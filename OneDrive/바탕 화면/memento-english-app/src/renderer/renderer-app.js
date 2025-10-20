/**
 * Memento English App - Renderer JavaScript
 * Extracted from index.html for better code organization
 *
 * This file contains all the UI logic and event handlers for the Memento English app.
 * Version: 1.0
 */

const { ipcRenderer } = require('electron');

async function testCustomVoiceOutput() {
    const textInput = document.getElementById('textInput');
    const statusMessage = document.getElementById('statusMessage');
    const text = textInput.value.trim();

    if (!text) {
        statusMessage.textContent = '❌ 텍스트를 입력해주세요';
        return;
    }

    statusMessage.textContent = `🔊 "${text}" 음성 생성 중...`;

    try {
        const result = await ipcRenderer.invoke('text-to-speech', text);
        if (result.success) {
            statusMessage.textContent = `✅ ${result.message} (크기: ${(result.audioSize / 1024).toFixed(1)}KB)`;
        } else {
            statusMessage.textContent = result.message;
        }
    } catch (error) {
        statusMessage.textContent = `❌ Error: ${error.message}`;
    }
}

// ==================== Phase 6: Whisper API 음성 인식 ====================
// MediaRecorder API를 사용한 로컬 녹음 → Whisper API 전송 방식

// Recording Variables
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;
let recordingStream = null;

/**
 * Initialize MediaRecorder for audio recording
 * MediaRecorder API는 Electron에서 완벽하게 작동합니다
 */
async function initializeRecording() {
    try {
        // Request microphone permission
        recordingStream = await navigator.mediaDevices.getUserMedia({
            audio: {
                channelCount: 1, // Mono for smaller file size
                sampleRate: 16000, // 16kHz is optimal for Whisper
                echoCancellation: true,
                noiseSuppression: true
            }
        });

        console.log('✅ Microphone permission granted');
        return true;
    } catch (error) {
        console.error('❌ Microphone permission denied:', error);
        document.getElementById('statusMessage').textContent =
            '❌ 마이크 권한이 거부되었습니다. 브라우저 설정에서 마이크 권한을 허용해주세요.';
        return false;
    }
}

/**
 * Start recording audio
 */
async function startRecording() {
    if (isRecording) {
        console.warn('⚠️ Recording already in progress');
        return;
    }

    // Initialize stream if not already done
    if (!recordingStream) {
        const initialized = await initializeRecording();
        if (!initialized) return;
    }

    // Reset audio chunks
    audioChunks = [];

    // Create MediaRecorder instance
    mediaRecorder = new MediaRecorder(recordingStream, {
        mimeType: 'audio/webm;codecs=opus' // Whisper supports webm
    });

    mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            audioChunks.push(event.data);
            console.log(`📦 Audio chunk received: ${event.data.size} bytes`);
        }
    };

    mediaRecorder.onstop = async () => {
        console.log('🎤 Recording stopped, processing audio...');
        await processRecording();
    };

    mediaRecorder.onerror = (event) => {
        console.error('❌ MediaRecorder error:', event.error);
        document.getElementById('statusMessage').textContent = '❌ 녹음 중 오류가 발생했습니다';
        isRecording = false;
        updateVoiceInputButton(false);
    };

    // Start recording
    mediaRecorder.start();
    isRecording = true;
    updateVoiceInputButton(true);

    console.log('🎤 Recording started...');
    document.getElementById('statusMessage').textContent = '🎤 녹음 중... 다시 버튼을 눌러 완료하세요';
}

/**
 * Stop recording audio
 */
function stopRecording() {
    if (!isRecording || !mediaRecorder) {
        console.warn('⚠️ No recording in progress');
        return;
    }

    mediaRecorder.stop();
    isRecording = false;
    updateVoiceInputButton(false);

    console.log('⏹️ Stopping recording...');
    document.getElementById('statusMessage').textContent = '⏹️ 녹음 완료, 음성 인식 처리 중...';
}

/**
 * Process recorded audio and send to Whisper API
 */
async function processRecording() {
    const startTime = Date.now();

    try {
        // Combine all audio chunks into a single Blob
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        console.log(`📦 Audio blob created: ${(audioBlob.size / 1024).toFixed(2)}KB`);

        if (audioBlob.size === 0) {
            throw new Error('녹음된 오디오가 없습니다');
        }

        // Convert Blob to ArrayBuffer
        const arrayBuffer = await audioBlob.arrayBuffer();
        const buffer = new Uint8Array(arrayBuffer);

        console.log('🚀 Sending audio to Whisper API via IPC...');
        document.getElementById('statusMessage').textContent = '🤖 Whisper API로 음성 인식 중...';

        // Send to main process for Whisper API call
        const result = await ipcRenderer.invoke('speech-to-text', buffer, 'recording.webm');

        const totalTime = Date.now() - startTime;

        if (result.success) {
            // Update text input with transcribed text
            document.getElementById('textInput').value = result.text;
            document.getElementById('statusMessage').textContent =
                `✅ 음성 인식 완료 (${totalTime}ms): "${result.text}"`;
            console.log('✅ Speech-to-text successful:', result.text);
        } else {
            throw new Error(result.error || 'Whisper API 호출 실패');
        }
    } catch (error) {
        const totalTime = Date.now() - startTime;
        console.error('❌ processRecording error:', error);
        document.getElementById('statusMessage').textContent =
            `❌ 음성 인식 실패 (${totalTime}ms): ${error.message}`;
    }
}

/**
 * Toggle recording on/off
 */
async function toggleRecording() {
    if (isRecording) {
        stopRecording();
    } else {
        await startRecording();
    }
}

/**
 * Update voice input button UI based on recording state
 */
function updateVoiceInputButton(recording) {
    const button = document.getElementById('voiceInputButton');
    if (recording) {
        button.textContent = '⏹️ Stop Recording';
        button.style.backgroundColor = '#ff6b6b';
        button.style.color = 'white';
        button.style.boxShadow = '0 0 20px rgba(255, 107, 107, 0.6)'; // Pulsing effect
    } else {
        button.textContent = '🎤 Start Voice Input';
        button.style.backgroundColor = '#61dafb';
        button.style.color = '#282c34';
        button.style.boxShadow = 'none';
    }
}

/**
 * Phase 6: Main voice input function using MediaRecorder + Whisper API
 * Replaces the old Web Speech API implementation
 */
async function testVoiceInput() {
    await toggleRecording();
}

function setPresetText(text) {
    const textInput = document.getElementById('textInput');
    textInput.value = text;
    textInput.focus();
}

function setChatPreset(text) {
    const chatInput = document.getElementById('chatInput');
    chatInput.value = text;
    chatInput.focus();
}

// Performance monitoring functions
async function updatePerformanceDisplay() {
    try {
        const result = await ipcRenderer.invoke('get-performance-stats');
        if (result.success) {
            const stats = result.stats;
            document.getElementById('totalRequests').textContent = stats.totalRequests;
            document.getElementById('cacheHitRate').textContent = stats.cacheHitRate;
            document.getElementById('averageTime').textContent = `${stats.averageResponseTime}ms`;
            document.getElementById('performanceGrade').textContent = stats.performanceGrade;

            const minMax = stats.fastestResponse > 0 && stats.slowestResponse > 0
                ? `${stats.fastestResponse}ms / ${stats.slowestResponse}ms`
                : 'N/A';
            document.getElementById('minMaxTime').textContent = minMax;
        }
    } catch (error) {
        console.error('Failed to update performance stats:', error);
    }
}

function togglePerformancePanel() {
    const panel = document.getElementById('performancePanel');
    const button = document.getElementById('showStatsButton');

    if (panel.style.display === 'none') {
        panel.style.display = 'block';
        button.style.display = 'none';
        updatePerformanceDisplay();
    } else {
        panel.style.display = 'none';
        button.style.display = 'inline-block';
    }
}

// Step 2.5: Conversation history with localStorage persistence
const MAX_HISTORY_LENGTH = 10; // Keep only recent 10 messages to save tokens

// Load conversation history from localStorage
function loadConversationHistory() {
    try {
        const saved = localStorage.getItem('mementoConversationHistory');
        if (saved) {
            const parsed = JSON.parse(saved);
            console.log('✅ Loaded conversation history from localStorage:', parsed.length, 'messages');
            return parsed;
        }
    } catch (error) {
        console.warn('⚠️ Failed to load conversation history:', error);
    }
    return [];
}

// Save conversation history to localStorage
function saveConversationHistory(history) {
    try {
        // Keep only the most recent messages to avoid token limits
        const trimmedHistory = history.slice(-MAX_HISTORY_LENGTH);
        localStorage.setItem('mementoConversationHistory', JSON.stringify(trimmedHistory));
        console.log('✅ Saved conversation history to localStorage:', trimmedHistory.length, 'messages');
        return trimmedHistory;
    } catch (error) {
        console.warn('⚠️ Failed to save conversation history:', error);
        return history;
    }
}

// Initialize conversation history
let conversationHistory = loadConversationHistory();

// Language statistics toggle function
function toggleLanguageStats() {
    const panel = document.getElementById('languageStatsPanel');
    const button = document.getElementById('showLanguageStatsButton');

    if (panel.style.display === 'none') {
        panel.style.display = 'block';
        button.style.display = 'none';
    } else {
        panel.style.display = 'none';
        button.style.display = 'inline-block';
    }
}

// Update language statistics display
function updateLanguageStatsDisplay(languageDetection, languageStats) {
    // Map language codes to Korean labels
    const languageLabels = {
        'korean': '한국어 메시지',
        'english': '영어 메시지',
        'mixed': '혼합 메시지',
        'unknown': '알 수 없음'
    };

    document.getElementById('currentLanguage').textContent = languageLabels[languageDetection.detected] || languageDetection.detected;
    document.getElementById('totalMsgs').textContent = languageStats.totalMessages;
    document.getElementById('englishMsgs').textContent = languageStats.englishMessages;
    document.getElementById('koreanMsgs').textContent = languageStats.koreanMessages;
    document.getElementById('mixedMsgs').textContent = languageStats.mixedMessages;
    document.getElementById('koreanUsageRate').textContent = `${languageStats.koreanUsageRate}%`;

    // Auto-show panel if Korean is detected
    if (languageDetection.hasKorean && document.getElementById('languageStatsPanel').style.display === 'none') {
        console.log('🔍 Korean detected! Auto-showing language stats panel');
        toggleLanguageStats();
    }
}

// Claude API conversation function
async function testClaudeConversation() {
    console.log('🔧 testClaudeConversation 호출됨');

    const chatInput = document.getElementById('chatInput');
    const statusMessage = document.getElementById('statusMessage');

    console.log('🔧 Elements found:', {
        chatInput: !!chatInput,
        statusMessage: !!statusMessage
    });

    const userMessage = chatInput.value.trim();
    console.log('🔧 User message:', userMessage);

    if (!userMessage) {
        statusMessage.textContent = '❌ 메시지를 입력해주세요';
        return;
    }

    statusMessage.textContent = `🤖 Claude에게 메시지 전송 중: "${userMessage}"`;
    console.log('🔧 IPC 호출 시작...');

    try {
        const result = await ipcRenderer.invoke('chat-with-claude', userMessage, conversationHistory);
        console.log('🔧 IPC 결과:', result);

        if (result.success) {
            // Add user message to history
            conversationHistory.push({
                role: 'user',
                content: userMessage
            });

            // Add AI response to history
            conversationHistory.push({
                role: 'assistant',
                content: result.message
            });

            // Step 2.5: Save to localStorage and trim if needed
            conversationHistory = saveConversationHistory(conversationHistory);

            // Update UI
            updateConversationDisplay();

            // Step 2.3: Update language statistics display
            if (result.languageDetection && result.languageStats) {
                updateLanguageStatsDisplay(result.languageDetection, result.languageStats);

                // Show language info in status message
                const langEmoji = result.languageDetection.detected === 'korean' ? '🇰🇷' :
                                 result.languageDetection.detected === 'english' ? '🇺🇸' : '🌐';
                statusMessage.textContent = `✅ Claude 응답 완료! (${result.responseTime}ms) ${langEmoji} 언어: ${result.languageDetection.detected}`;
            } else {
                statusMessage.textContent = `✅ Claude 응답 완료! (${result.responseTime}ms)`;
            }

            // Clear input
            chatInput.value = '';
        } else {
            statusMessage.textContent = `❌ Claude 오류: ${result.error}`;
        }
    } catch (error) {
        console.error('❌ testClaudeConversation error:', error);
        statusMessage.textContent = `❌ Error: ${error.message}`;
    }
}

// Full conversation test (Chat + Voice output)
// Phase 4.1: Enhanced integration with better feedback
async function testFullConversation() {
    const chatInput = document.getElementById('chatInput');
    const statusMessage = document.getElementById('statusMessage');
    const userMessage = chatInput.value.trim();

    if (!userMessage) {
        statusMessage.textContent = '❌ 메시지를 입력해주세요';
        return;
    }

    const startTime = Date.now();
    statusMessage.textContent = `🎭 통합 테스트 시작: "${userMessage}"`;

    try {
        // Step 1: Get Claude response
        statusMessage.textContent = `🤖 Claude AI가 생각하는 중...`;
        const claudeResult = await ipcRenderer.invoke('chat-with-claude', userMessage, conversationHistory);

        if (claudeResult.success) {
            // Add to conversation history
            conversationHistory.push({
                role: 'user',
                content: userMessage
            });

            conversationHistory.push({
                role: 'assistant',
                content: claudeResult.message
            });

            // Step 2.5: Save to localStorage and trim if needed
            conversationHistory = saveConversationHistory(conversationHistory);

            updateConversationDisplay();

            // Step 2.3: Update language statistics
            if (claudeResult.languageDetection && claudeResult.languageStats) {
                updateLanguageStatsDisplay(claudeResult.languageDetection, claudeResult.languageStats);
            }

            // Phase 4.1: Enhanced feedback with word count
            const responseWordCount = claudeResult.message.split(' ').length;
            statusMessage.textContent = `✅ Claude 응답 완료! (${claudeResult.responseTime}ms, ${responseWordCount}단어)\n🔊 Sarah 음성으로 변환 중...`;

            // Step 2: Convert Claude's response to speech
            const speechResult = await ipcRenderer.invoke('text-to-speech', claudeResult.message);

            const totalTime = Date.now() - startTime;

            if (speechResult.success) {
                const langEmoji = claudeResult.languageDetection ?
                    (claudeResult.languageDetection.detected === 'korean' ? '🇰🇷' :
                     claudeResult.languageDetection.detected === 'english' ? '🇺🇸' : '🌐') : '';

                // Phase 4.1: Comprehensive completion message
                statusMessage.textContent = `✅ 통합 테스트 완료! ${langEmoji}\n` +
                    `⏱️ 총 시간: ${totalTime}ms | ` +
                    `🤖 AI: ${claudeResult.responseTime}ms | ` +
                    `🔊 음성: ${speechResult.responseTime}ms | ` +
                    `📦 크기: ${(speechResult.audioSize / 1024).toFixed(1)}KB`;
            } else {
                statusMessage.textContent = `⚠️ Claude 성공 (${claudeResult.responseTime}ms), 음성 실패: ${speechResult.message}`;
            }

            // Clear input
            chatInput.value = '';
        } else {
            statusMessage.textContent = `❌ Claude 오류: ${claudeResult.error}`;
        }
    } catch (error) {
        console.error('❌ Full conversation error:', error);
        const totalTime = Date.now() - startTime;
        statusMessage.textContent = `❌ 통합 테스트 오류 (${totalTime}ms): ${error.message}`;
    }
}

// Update conversation display
function updateConversationDisplay() {
    const container = document.getElementById('conversationContainer');
    const history = document.getElementById('conversationHistory');

    // Show container
    container.style.display = 'block';

    // Build conversation HTML
    let html = '';
    conversationHistory.forEach((msg, index) => {
        const isUser = msg.role === 'user';
        const bgColor = isUser ? '#1e40af' : '#16a34a';
        const textColor = 'white';
        const label = isUser ? '👤 You' : '🤖 Sarah';

        html += `
            <div style="margin: 10px 0; padding: 10px; background-color: ${bgColor}; border-radius: 8px; color: ${textColor};">
                <div style="font-weight: bold; margin-bottom: 5px;">${label}:</div>
                <div style="line-height: 1.4;">${msg.content}</div>
            </div>
        `;
    });

    history.innerHTML = html;

    // Scroll to bottom
    container.scrollTop = container.scrollHeight;
}

// Clear conversation history
function clearConversation() {
    conversationHistory = [];
    // Step 2.5: Also clear localStorage
    localStorage.removeItem('mementoConversationHistory');
    document.getElementById('conversationContainer').style.display = 'none';
    document.getElementById('statusMessage').textContent = '✅ 대화 기록이 삭제되었습니다 (localStorage에서 제거됨)';
}

// Phase 6: Complete voice-to-voice conversation with MediaRecorder + Whisper
// Voice Input (MediaRecorder) → Whisper API → Claude AI → ElevenLabs TTS → Audio Output
async function startVoiceConversation() {
    const statusMessage = document.getElementById('statusMessage');
    const button = document.getElementById('voiceConversationButton');

    // 토글 기능: 녹음 중이면 중지
    if (isRecording) {
        console.log('⏹️ Stopping voice conversation recording...');
        mediaRecorder.stop();
        isRecording = false;

        // 버튼 UI 복원
        if (button) {
            button.textContent = '🎙️ 음성으로 대화하기';
            button.style.background = 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)';
            button.style.boxShadow = 'none';
        }

        statusMessage.textContent = '⏹️ 녹음 완료, 음성 인식 처리 중...';
        return;
    }

    // Initialize recording stream if needed
    if (!recordingStream) {
        const initialized = await initializeRecording();
        if (!initialized) {
            statusMessage.textContent = '❌ 마이크 권한이 거부되었습니다';
            return;
        }
    }

    statusMessage.textContent = '🎤 음성 대화 시작! 말씀해주세요...';

    // Reset audio chunks
    audioChunks = [];

    // Create MediaRecorder instance
    mediaRecorder = new MediaRecorder(recordingStream, {
        mimeType: 'audio/webm;codecs=opus'
    });

    mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            audioChunks.push(event.data);
        }
    };

    // Phase 6: Enhanced recording completion with full AI conversation flow
    mediaRecorder.onstop = async () => {
        console.log('🎤 Recording stopped, processing full conversation...');

        try {
            const startTime = Date.now();

            // Step 1: Convert audio to text using Whisper
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            if (audioBlob.size === 0) {
                throw new Error('녹음된 오디오가 없습니다');
            }

            const arrayBuffer = await audioBlob.arrayBuffer();
            const buffer = new Uint8Array(arrayBuffer);

            statusMessage.textContent = '🤖 Whisper API로 음성 인식 중...';
            const whisperResult = await ipcRenderer.invoke('speech-to-text', buffer, 'recording.webm');

            if (!whisperResult.success) {
                throw new Error(whisperResult.error || 'Whisper API 실패');
            }

            const userMessage = whisperResult.text;
            statusMessage.textContent = `✅ 음성 인식 완료: "${userMessage}"\n🤖 AI 응답 생성 중...`;

            // Step 2: Get AI response from Claude
            const claudeResult = await ipcRenderer.invoke('chat-with-claude', userMessage, conversationHistory);

            if (claudeResult.success) {
                // Add to conversation history
                conversationHistory.push({
                    role: 'user',
                    content: userMessage
                });

                conversationHistory.push({
                    role: 'assistant',
                    content: claudeResult.message
                });

                // Save to localStorage
                conversationHistory = saveConversationHistory(conversationHistory);
                updateConversationDisplay();

                // Update language statistics
                if (claudeResult.languageDetection && claudeResult.languageStats) {
                    updateLanguageStatsDisplay(claudeResult.languageDetection, claudeResult.languageStats);
                }

                statusMessage.textContent = `✅ AI 응답 완료 (${claudeResult.responseTime}ms)\n🔊 음성으로 변환 중...`;

                // Step 3: Convert AI response to speech
                const speechResult = await ipcRenderer.invoke('text-to-speech', claudeResult.message);

                const totalTime = Date.now() - startTime;

                if (speechResult.success) {
                    const langEmoji = claudeResult.languageDetection?.detected === 'korean' ? '🇰🇷' :
                                     claudeResult.languageDetection?.detected === 'english' ? '🇺🇸' : '🌐';

                    statusMessage.textContent = `✅ 음성 대화 완료! ${langEmoji}\n` +
                        `⏱️ 총 ${totalTime}ms | 🎤 Whisper: ${whisperResult.duration}ms | 🤖 AI: ${claudeResult.responseTime}ms | 🔊 음성: ${speechResult.responseTime}ms\n` +
                        `💾 대화 저장 완료! 🎤 계속 말씀하시려면 버튼을 다시 누르세요.`;
                } else {
                    statusMessage.textContent = `⚠️ AI 성공, 음성 실패: ${speechResult.message}\n💾 대화는 저장되었습니다.`;
                }
            } else {
                statusMessage.textContent = `❌ AI 오류: ${claudeResult.error}`;
            }
        } catch (error) {
            console.error('❌ Voice conversation error:', error);
            statusMessage.textContent = `❌ 오류 발생: ${error.message}`;
        }
    };

    mediaRecorder.onerror = (event) => {
        console.error('❌ MediaRecorder error:', event.error);
        statusMessage.textContent = '❌ 녹음 중 오류가 발생했습니다';
        isRecording = false;
        updateVoiceInputButton(false);
    };

    // Start recording
    mediaRecorder.start();
    isRecording = true;

    // 버튼 UI 녹음 중으로 변경
    if (button) {
        button.textContent = '⏹️ Stop Recording (녹음 중지)';
        button.style.background = '#ff6b6b';
        button.style.boxShadow = '0 0 20px rgba(255, 107, 107, 0.6)';
    }

    console.log('🎤 Voice conversation recording started...');
}

// DOM ready event - unified
document.addEventListener('DOMContentLoaded', function() {
    console.log('✅ DOM 로드 완료');

    const textInput = document.getElementById('textInput');
    const chatInput = document.getElementById('chatInput');

    console.log('✅ 요소 확인:', {
        textInput: !!textInput,
        chatInput: !!chatInput
    });

    // Step 2.5: Restore conversation history from localStorage on page load
    if (conversationHistory && conversationHistory.length > 0) {
        console.log('✅ Restoring conversation history on page load:', conversationHistory.length, 'messages');
        updateConversationDisplay();
    }

    // Original voice output enter key
    if (textInput) {
        textInput.addEventListener('keypress', function(event) {
            if (event.key === 'Enter') {
                testCustomVoiceOutput();
            }
        });
    }

    // Claude chat enter key
    if (chatInput) {
        chatInput.addEventListener('keypress', function(event) {
            if (event.key === 'Enter') {
                testClaudeConversation();
            }
        });
    }
});

// 파일 로드 확인
console.log('✅ Memento English 렌더러 앱이 로드되었습니다!');
console.log('🎯 Phase 1~5 완료!');
console.log('🚀 Phase 6 완료: Whisper API 음성 인식 통합!');
console.log('✅ MediaRecorder API + Whisper Speech-to-Text 구현 완료!');
