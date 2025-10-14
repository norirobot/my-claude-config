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

// Speech Recognition Variables
let recognition = null;
let isListening = false;

async function initializeSpeechRecognition() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        console.error('Speech recognition not supported');
        return false;
    }

    // Request microphone permission first
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop()); // Stop immediately, we just needed permission
        console.log('✅ Microphone permission granted');
    } catch (error) {
        console.error('❌ Microphone permission denied:', error);
        return false;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();

    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 1;

    recognition.onstart = function() {
        isListening = true;
        console.log('🎤 Speech recognition started');
        updateVoiceInputButton(true);
    };

    recognition.onresult = function(event) {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                interimTranscript += transcript;
            }
        }

        if (finalTranscript) {
            document.getElementById('textInput').value = finalTranscript.trim();
            document.getElementById('statusMessage').textContent = `✅ 음성 인식 완료: "${finalTranscript.trim()}"`;
        } else if (interimTranscript) {
            document.getElementById('statusMessage').textContent = `🎤 인식 중: "${interimTranscript}"`;
        }
    };

    recognition.onerror = function(event) {
        console.error('Speech recognition error:', event.error);
        let errorMessage = '음성 인식 실패';
        let suggestion = '';

        switch(event.error) {
            case 'no-speech':
                errorMessage = '음성이 감지되지 않았습니다';
                suggestion = '마이크에 가까이 말씀해주세요';
                break;
            case 'audio-capture':
                errorMessage = '마이크 오류';
                suggestion = '마이크가 제대로 연결되어 있는지 확인해주세요';
                break;
            case 'not-allowed':
                errorMessage = '마이크 권한이 거부되었습니다';
                suggestion = '브라우저 설정에서 마이크 권한을 허용해주세요';
                break;
            case 'network':
                errorMessage = '네트워크 오류로 음성 인식에 실패했습니다';
                suggestion = '인터넷 연결을 확인해주세요';
                break;
            default:
                errorMessage = `음성 인식 실패: ${event.error}`;
                suggestion = '다시 시도해주세요';
        }

        document.getElementById('statusMessage').innerHTML = `❌ ${errorMessage}<br>💡 ${suggestion}`;
        updateVoiceInputButton(false);
    };

    recognition.onend = function() {
        isListening = false;
        console.log('✅ Speech recognition ended');
        updateVoiceInputButton(false);
    };

    return true;
}

function updateVoiceInputButton(listening) {
    const button = document.getElementById('voiceInputButton');
    if (listening) {
        button.textContent = '⏹️ Stop Listening';
        button.style.backgroundColor = '#ff6b6b';
        button.style.color = 'white';
    } else {
        button.textContent = '🎤 Start Voice Input';
        button.style.backgroundColor = '#61dafb';
        button.style.color = '#282c34';
    }
}

async function testVoiceInput() {
    if (!recognition) {
        const initialized = await initializeSpeechRecognition();
        if (!initialized) {
            document.getElementById('statusMessage').textContent = '❌ 이 브라우저는 음성 인식을 지원하지 않거나 마이크 권한이 거부되었습니다';
            return;
        }
    }

    if (isListening) {
        recognition.stop();
        document.getElementById('statusMessage').textContent = '✅ 음성 인식을 중지했습니다';
    } else {
        document.getElementById('statusMessage').textContent = '🎤 음성 인식을 시작합니다. 말씀해주세요...';
        try {
            recognition.start();
        } catch (error) {
            console.error('Failed to start recognition:', error);
            document.getElementById('statusMessage').textContent = '❌ 음성 인식 시작에 실패했습니다';
        }
    }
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

// Phase 4.3: Complete voice-to-voice conversation with auto-save
// Voice Input → AI Response → Voice Output → DB Save (Fully Automated)
async function startVoiceConversation() {
    const statusMessage = document.getElementById('statusMessage');

    if (!recognition) {
        const initialized = await initializeSpeechRecognition();
        if (!initialized) {
            statusMessage.textContent = '❌ 이 브라우저는 음성 인식을 지원하지 않거나 마이크 권한이 거부되었습니다';
            return;
        }
    }

    if (isListening) {
        statusMessage.textContent = '⚠️ 이미 음성 인식이 진행 중입니다';
        return;
    }

    statusMessage.textContent = '🎤 음성 대화 시작! 말씀해주세요...';

    // Store original handlers
    const originalOnResult = recognition.onresult;
    const originalOnEnd = recognition.onend;

    // Phase 4.3: Enhanced voice recognition with auto-conversation
    recognition.onresult = async function(event) {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                interimTranscript += transcript;
            }
        }

        if (interimTranscript) {
            statusMessage.textContent = `🎤 인식 중: "${interimTranscript}"`;
        }

        if (finalTranscript) {
            const userMessage = finalTranscript.trim();
            statusMessage.textContent = `✅ 음성 인식 완료: "${userMessage}"\n🤖 AI 응답 생성 중...`;

            try {
                const startTime = Date.now();

                // Step 1: Get AI response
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

                    // Step 2: Convert to speech
                    const speechResult = await ipcRenderer.invoke('text-to-speech', claudeResult.message);

                    const totalTime = Date.now() - startTime;

                    if (speechResult.success) {
                        const langEmoji = claudeResult.languageDetection?.detected === 'korean' ? '🇰🇷' :
                                         claudeResult.languageDetection?.detected === 'english' ? '🇺🇸' : '🌐';

                        statusMessage.textContent = `✅ 음성 대화 완료! ${langEmoji}\n` +
                            `⏱️ 총 ${totalTime}ms | 🤖 AI: ${claudeResult.responseTime}ms | 🔊 음성: ${speechResult.responseTime}ms\n` +
                            `💾 데이터베이스 저장 완료! 🎤 계속 말씀하시려면 버튼을 다시 누르세요.`;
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
        }
    };

    recognition.onend = function() {
        isListening = false;
        updateVoiceInputButton(false);
        // Restore original handlers
        recognition.onresult = originalOnResult;
        recognition.onend = originalOnEnd;
    };

    try {
        recognition.start();
    } catch (error) {
        console.error('Failed to start voice conversation:', error);
        statusMessage.textContent = '❌ 음성 인식 시작 실패';
    }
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
console.log('🎯 Phase 1~3 완료!');
console.log('🚀 Phase 4 진행 중: 통합 및 최적화');
console.log('✅ Step 4.1: 음성 + AI 통합 개선 완료!');
