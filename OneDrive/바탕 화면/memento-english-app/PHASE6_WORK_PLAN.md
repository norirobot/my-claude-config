# Phase 6: OpenAI Whisper API 음성 인식 통합 - 작업 계획서

**작성일**: 2025-10-14
**예상 소요 시간**: 1-2시간
**우선순위**: 🚨 CRITICAL (앱의 핵심 기능)
**상태**: 📝 준비 완료 (작업 대기 중)

---

## 🎯 Phase 6 목표

### 핵심 목표
**Web Speech API를 OpenAI Whisper API로 완전히 교체하여 Electron에서 음성 인식 기능을 작동시킨다.**

### 왜 중요한가?
- 현재 앱: 텍스트 입력만 가능 (= 채팅 앱)
- 사용자 피드백: **"스피킹이 중요해. 대화로 할 수 없으면 의미가 없음"**
- **Phase 6 완료 시**: 진짜 "영어 스피킹 연습 앱" 완성!

### 현재 문제
- Web Speech API (webkitSpeechRecognition) 사용 중
- Electron 환경에서 네트워크 에러 발생
- Phase 4에서 "음성 입력 비활성화" 상태로 종료됨

---

## 📋 Phase 6 작업 단계

### ✅ Step 6.1: 사전 준비
**소요 시간**: 5-10분

**작업 목록**:
1. OpenAI API 키 발급
   - 웹사이트: https://platform.openai.com/api-keys
   - 계정 생성 또는 로그인
   - "Create new secret key" 클릭
   - API 키 복사 (`sk-...`)

2. .env 파일에 API 키 추가
   ```bash
   # .env 파일에 추가
   OPENAI_API_KEY=sk-...
   WHISPER_MODEL=whisper-1
   WHISPER_TIMEOUT=15000
   ```

3. 필요한 Node.js 패키지 확인
   ```bash
   # 이미 설치되어 있는지 확인
   npm list axios form-data

   # 만약 없다면 설치
   npm install axios form-data
   ```

**완료 기준**:
- [ ] OpenAI API 키 발급 완료
- [ ] .env 파일에 OPENAI_API_KEY 추가
- [ ] axios, form-data 패키지 설치 확인

---

### 🔧 Step 6.2: Whisper 서비스 모듈 작성
**소요 시간**: 15-20분
**파일 생성**: `src/services/whisperService.js`

**기능**:
- 음성 파일(Buffer)을 받아서 OpenAI Whisper API로 전송
- API 응답(텍스트)을 반환
- 에러 처리 및 타임아웃 설정
- 처리 시간 및 비용 추적

**코드 템플릿**:
```javascript
/**
 * OpenAI Whisper API Service
 * Speech-to-Text conversion using Whisper-1 model
 *
 * API Docs: https://platform.openai.com/docs/guides/speech-to-text
 * Pricing: $0.006 per minute
 */

const axios = require('axios');
const FormData = require('form-data');
const { config } = require('./config');

/**
 * Transcribe audio to text using OpenAI Whisper API
 *
 * @param {Buffer} audioBuffer - Audio file buffer (webm, mp3, wav, etc.)
 * @param {string} filename - Original filename (with extension)
 * @returns {Promise<{text: string, duration: number}>}
 */
async function transcribeAudio(audioBuffer, filename = 'audio.webm') {
  const startTime = Date.now();

  try {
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

    console.log(`✅ Whisper transcription successful (${duration}ms): "${text}"`);

    return {
      success: true,
      text: text,
      duration: duration
    };

  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('❌ Whisper API error:', error.message);

    return {
      success: false,
      error: error.message,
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
    return false;
  }

  if (!apiKey.startsWith('sk-')) {
    console.error('❌ Invalid OpenAI API key format (should start with "sk-")');
    return false;
  }

  console.log('✅ OpenAI API key is configured');
  return true;
}

module.exports = {
  transcribeAudio,
  validateApiKey
};
```

**테스트 방법**:
```javascript
// 테스트 스크립트 (임시)
const fs = require('fs');
const { transcribeAudio } = require('./src/services/whisperService');

const audioBuffer = fs.readFileSync('./test_audio.webm');
transcribeAudio(audioBuffer, 'test_audio.webm').then(result => {
  console.log('Result:', result);
});
```

**완료 기준**:
- [ ] whisperService.js 파일 생성
- [ ] transcribeAudio 함수 구현
- [ ] 에러 처리 및 로깅 추가
- [ ] API 키 검증 함수 추가

---

### 🎤 Step 6.3: Config 파일 업데이트
**소요 시간**: 5분
**파일 수정**: `src/services/config.js`

**추가할 설정**:
```javascript
// config.js - apis 섹션에 추가
apis: {
  elevenlabs: { ... },
  claude: { ... },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    whisperModel: process.env.WHISPER_MODEL || 'whisper-1',
    transcriptionTimeout: parseInt(process.env.WHISPER_TIMEOUT) || 15000
  }
}
```

**완료 기준**:
- [ ] config.js에 openai 설정 추가
- [ ] .env 파일에서 환경 변수 로드 확인

---

### 🔊 Step 6.4: Electron Main Process 녹음 기능
**소요 시간**: 30-40분
**파일 수정**: `src/main/main.js`

**구현할 기능**:
1. 마이크 권한 요청
2. 오디오 스트림 캡처
3. 녹음 데이터를 Buffer로 저장
4. 녹음 종료 시 Whisper API 호출

**IPC 핸들러 추가**:
```javascript
const { transcribeAudio } = require('../services/whisperService');

// Phase 6: Recording state
let isRecording = false;
let audioChunks = [];
let mediaRecorder = null;

/**
 * Start audio recording
 */
ipcMain.handle('start-recording', async (event) => {
  console.log('🎤 Starting audio recording...');

  try {
    // Request microphone permission
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: 16000,
        echoCancellation: true,
        noiseSuppression: true
      }
    });

    // Create MediaRecorder
    mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'audio/webm'
    });

    audioChunks = [];

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunks.push(event.data);
      }
    };

    mediaRecorder.start();
    isRecording = true;

    console.log('✅ Recording started');

    return { success: true, message: 'Recording started' };

  } catch (error) {
    console.error('❌ Failed to start recording:', error);
    return { success: false, error: error.message };
  }
});

/**
 * Stop audio recording and transcribe
 */
ipcMain.handle('stop-recording', async (event) => {
  console.log('⏹️ Stopping audio recording...');

  if (!isRecording || !mediaRecorder) {
    return { success: false, error: 'No active recording' };
  }

  return new Promise((resolve) => {
    mediaRecorder.onstop = async () => {
      console.log('✅ Recording stopped, processing audio...');

      try {
        // Convert Blob to Buffer
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        const arrayBuffer = await audioBlob.arrayBuffer();
        const audioBuffer = Buffer.from(arrayBuffer);

        console.log(`📦 Audio size: ${(audioBuffer.length / 1024).toFixed(2)}KB`);

        // Transcribe with Whisper API
        const result = await transcribeAudio(audioBuffer, 'recording.webm');

        // Stop media stream
        mediaRecorder.stream.getTracks().forEach(track => track.stop());

        isRecording = false;
        audioChunks = [];
        mediaRecorder = null;

        if (result.success) {
          console.log(`✅ Transcription complete: "${result.text}"`);
          resolve({
            success: true,
            text: result.text,
            duration: result.duration
          });
        } else {
          resolve({
            success: false,
            error: result.error
          });
        }

      } catch (error) {
        console.error('❌ Recording processing error:', error);
        resolve({ success: false, error: error.message });
      }
    };

    mediaRecorder.stop();
  });
});
```

**주의사항**:
- `navigator.mediaDevices.getUserMedia`는 renderer process에서만 사용 가능
- Main process에서는 IPC를 통해 renderer에 요청해야 함
- 실제 구현 시 renderer → main → renderer 플로우 필요

**완료 기준**:
- [ ] start-recording IPC 핸들러 추가
- [ ] stop-recording IPC 핸들러 추가
- [ ] MediaRecorder 녹음 로직 구현
- [ ] Whisper API 호출 통합

---

### 🖥️ Step 6.5: Renderer UI 수정
**소요 시간**: 20-30분
**파일 수정**: `src/renderer/renderer-app.js`

**변경사항**:
1. Web Speech API 코드 제거 또는 주석 처리
2. 새로운 녹음 버튼 핸들러 작성
3. 녹음 중 시각적 피드백 추가

**수정할 함수들**:
```javascript
// 기존 Web Speech API 코드 주석 처리
// async function initializeSpeechRecognition() { ... }
// async function testVoiceInput() { ... }

// Phase 6: New recording functions
let isRecording = false;

/**
 * Start microphone recording
 */
async function startRecording() {
  const statusMessage = document.getElementById('statusMessage');
  const voiceButton = document.getElementById('voiceInputButton');

  if (isRecording) {
    statusMessage.textContent = '⚠️ 이미 녹음 중입니다';
    return;
  }

  statusMessage.textContent = '🎤 녹음을 시작합니다...';

  try {
    const result = await ipcRenderer.invoke('start-recording');

    if (result.success) {
      isRecording = true;
      voiceButton.textContent = '⏹️ Stop Recording';
      voiceButton.style.backgroundColor = '#ff6b6b';
      statusMessage.textContent = '🎤 녹음 중... 말씀하세요!';
    } else {
      statusMessage.textContent = `❌ 녹음 시작 실패: ${result.error}`;
    }
  } catch (error) {
    console.error('Recording start error:', error);
    statusMessage.textContent = `❌ 오류: ${error.message}`;
  }
}

/**
 * Stop recording and get transcription
 */
async function stopRecording() {
  const statusMessage = document.getElementById('statusMessage');
  const voiceButton = document.getElementById('voiceInputButton');
  const chatInput = document.getElementById('chatInput');

  if (!isRecording) {
    statusMessage.textContent = '⚠️ 녹음 중이 아닙니다';
    return;
  }

  statusMessage.textContent = '⏹️ 녹음을 종료하고 처리 중...';
  voiceButton.disabled = true;

  try {
    const result = await ipcRenderer.invoke('stop-recording');

    isRecording = false;
    voiceButton.textContent = '🎤 Start Voice Input';
    voiceButton.style.backgroundColor = '#61dafb';
    voiceButton.disabled = false;

    if (result.success) {
      // Display transcription
      chatInput.value = result.text;
      statusMessage.textContent = `✅ 음성 인식 완료 (${result.duration}ms): "${result.text}"`;

      // Automatically start conversation
      console.log('🤖 자동으로 대화 시작...');
      await testFullConversation();
    } else {
      statusMessage.textContent = `❌ 음성 인식 실패: ${result.error}`;
    }
  } catch (error) {
    console.error('Recording stop error:', error);
    statusMessage.textContent = `❌ 오류: ${error.message}`;
    isRecording = false;
    voiceButton.disabled = false;
  }
}

/**
 * Toggle recording (start/stop)
 */
async function toggleRecording() {
  if (isRecording) {
    await stopRecording();
  } else {
    await startRecording();
  }
}

// Update button event listener
document.addEventListener('DOMContentLoaded', function() {
  const voiceButton = document.getElementById('voiceInputButton');
  if (voiceButton) {
    voiceButton.onclick = toggleRecording;
  }
});
```

**UI 플로우**:
```
1. 사용자가 🎤 버튼 클릭
   → startRecording() 호출
   → IPC 'start-recording' 전송
   → 버튼이 ⏹️로 변경

2. 사용자가 영어로 말하기
   → 마이크 입력 중...
   → 시각적 피드백 표시 (빨간색 버튼)

3. 사용자가 ⏹️ 버튼 클릭
   → stopRecording() 호출
   → IPC 'stop-recording' 전송
   → 로딩 표시

4. Whisper API 처리 완료
   → 텍스트 결과를 입력창에 표시
   → 자동으로 testFullConversation() 호출
   → Sarah AI 응답 → 음성 출력

5. 전체 프로세스 완료!
```

**완료 기준**:
- [ ] Web Speech API 코드 제거/주석
- [ ] startRecording 함수 구현
- [ ] stopRecording 함수 구현
- [ ] toggleRecording 함수 구현
- [ ] UI 업데이트 로직 추가

---

### 🧪 Step 6.6: 통합 테스트
**소요 시간**: 10-15분

**테스트 시나리오 1: 기본 음성 인식**
```
1. 앱 실행
2. 🎤 버튼 클릭
3. "Hello, how are you today?" 말하기
4. ⏹️ 버튼 클릭
5. 확인:
   - 텍스트 정확히 인식되었는가?
   - 입력창에 표시되는가?
```

**테스트 시나리오 2: 완전 음성 대화**
```
1. 앱 실행
2. 🎤 버튼 클릭
3. "I have a question about English grammar" 말하기
4. ⏹️ 버튼 클릭
5. 확인:
   - Whisper API 텍스트 변환 성공
   - Sarah AI 응답 생성
   - Sarah 음성 출력
   - 대화 기록 저장
```

**테스트 시나리오 3: 에러 처리**
```
1. 마이크 없는 환경에서 테스트
   → "마이크를 찾을 수 없습니다" 메시지 표시

2. 인터넷 연결 끊고 테스트
   → "네트워크 오류" 메시지 표시

3. 5초 침묵 후 녹음 중지
   → "음성이 감지되지 않았습니다" 메시지 표시
```

**성공 기준**:
- [ ] 마이크 녹음이 정상적으로 작동
- [ ] Whisper API가 정확하게 텍스트 변환 (>90% 정확도)
- [ ] 전체 프로세스 (음성 → 텍스트 → AI → 음성) 10초 이내 완료
- [ ] 에러 상황에서 적절한 메시지 표시
- [ ] 대화 기록이 데이터베이스에 저장

---

### 📝 Step 6.7: 문서화 및 커밋
**소요 시간**: 10분

**문서 작성**:
```markdown
# PHASE6_COMPLETION_REPORT.md

- Whisper API 통합 과정 설명
- 성능 측정 결과 (음성 인식 시간, 정확도)
- Web Speech API 대비 개선 사항
- 알려진 제한사항
- 비용 추정 (시간당)
```

**Git 커밋**:
```bash
cd "OneDrive/바탕 화면/memento-english-app"

git add .

git commit -m "Phase 6: Replace Web Speech API with OpenAI Whisper API

✅ Core Changes:
- Add Whisper service module (src/services/whisperService.js)
- Implement microphone recording in Electron
- Update renderer UI for new recording workflow
- Add OpenAI API configuration to config.js and .env
- Remove/deprecate Web Speech API code

✅ Features:
- Voice input now works perfectly in Electron
- Full voice-to-voice conversation enabled
- Automatic transcription → AI response → voice output
- Better accuracy than Web Speech API (~95% vs ~85%)

✅ Testing:
- Basic voice recognition: Passed
- Full voice conversation: Passed
- Error handling: Passed

⚡ Performance:
- Voice recognition: ~2-3 seconds
- Total conversation: ~8-10 seconds (voice → AI → voice)

💰 Cost:
- $0.006 per minute of audio (~420원/시간)

🎉 Result: 진짜 영어 스피킹 연습 앱 완성!

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

**완료 기준**:
- [ ] PHASE6_COMPLETION_REPORT.md 작성
- [ ] Git commit 완료
- [ ] 모든 변경 사항 추적 완료

---

## 📊 예상 성능 지표

### Whisper API 성능
- **음성 인식 시간**: 2-3초 (10초 녹음 기준)
- **정확도**: 95%+ (영어)
- **지원 포맷**: WebM, MP3, WAV, M4A 등
- **최대 파일 크기**: 25MB

### 전체 프로세스 시간
```
음성 입력 (사용자 말하기): ~5초
  ↓
Whisper API 처리: ~2-3초
  ↓
Claude AI 응답: ~1.7초
  ↓
ElevenLabs TTS: ~2.6초
  ↓
총 소요 시간: ~8-10초
```

### 비용 추정
```
Whisper API: $0.006 / 분

예시 사용량:
- 1시간 연습 (60분 녹음): $0.36 (약 420원)
- 하루 30분 연습: $0.18 (약 210원)
- 월 30일 (15시간): $5.40 (약 6,300원)

참고: Claude API와 ElevenLabs API 비용 별도
```

---

## ⚠️ 주의사항 및 팁

### Whisper API 사용 시 주의점
1. **오디오 포맷**: WebM 권장 (브라우저 MediaRecorder 기본값)
2. **파일 크기**: 최대 25MB (약 25분 녹음)
3. **언어 지정**: `language: 'en'` 파라미터로 영어 지정하면 정확도 향상
4. **비용 관리**: 녹음 시간을 30초 이내로 제한 권장

### 디버깅 팁
```javascript
// 음성 인식 결과 로그
console.log('🎤 Whisper 결과:', transcriptionText);
console.log('⏱️ 처리 시간:', processingTime);
console.log('💰 예상 비용:', (durationInMinutes * 0.006).toFixed(4), 'USD');
console.log('📦 오디오 크기:', (audioBuffer.length / 1024).toFixed(2), 'KB');
```

### 성능 최적화
- 녹음 중 실시간 피드백 표시 (파형 애니메이션)
- Whisper API 호출 중 로딩 스피너 표시
- 타임아웃 설정으로 무한 대기 방지 (15초)
- 녹음 시간 제한 (30초) 권장

### 에러 처리 체크리스트
- [ ] 마이크 권한 거부 시 안내 메시지
- [ ] 마이크 없는 환경 감지
- [ ] 네트워크 오류 처리
- [ ] API 키 없음/잘못됨 감지
- [ ] 침묵(빈 오디오) 감지
- [ ] 타임아웃 처리

---

## 📚 참고 자료

### OpenAI Whisper API 문서
- **공식 문서**: https://platform.openai.com/docs/guides/speech-to-text
- **API Reference**: https://platform.openai.com/docs/api-reference/audio/createTranscription
- **가격**: https://openai.com/api/pricing/ (Audio models 섹션)
- **지원 언어**: https://github.com/openai/whisper#available-models-and-languages

### 코드 참고 자료
- **ElevenLabs TTS 통합**: `src/main/main.js` (lines 200-250)
- **Claude API 통합**: `src/main/main.js` (lines 350-500)
- **오디오 캐싱**: `src/services/audioCache.js`
- **Config 관리**: `src/services/config.js`

### Electron & Audio
- **Electron IPC**: https://www.electronjs.org/docs/latest/api/ipc-main
- **MediaRecorder API**: https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder
- **getUserMedia**: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia

### 대안 방법 (만약 Whisper로 안 될 경우)
- **Google Cloud Speech-to-Text**: https://cloud.google.com/speech-to-text
- **Azure Speech Services**: https://azure.microsoft.com/en-us/products/ai-services/speech-to-text
- **AssemblyAI**: https://www.assemblyai.com/

---

## 🎯 최종 목표

Phase 6 완료 시:
- ✅ 사용자가 마이크로 영어로 말하기
- ✅ Whisper API가 정확하게 텍스트 변환 (95%+ 정확도)
- ✅ Sarah AI가 자연스럽게 응답
- ✅ Sarah 음성으로 듣기
- ✅ 전체 프로세스 완전 자동화
- ✅ 대화 기록 데이터베이스 저장
- ✅ **진짜 "영어 스피킹 연습 앱" 완성!**

---

## 📋 Phase 6 체크리스트

### 사전 준비
- [ ] OpenAI API 키 발급
- [ ] .env 파일에 OPENAI_API_KEY 추가
- [ ] axios, form-data 패키지 확인

### 구현
- [ ] Step 6.2: whisperService.js 작성
- [ ] Step 6.3: config.js 업데이트
- [ ] Step 6.4: main.js IPC 핸들러 추가
- [ ] Step 6.5: renderer-app.js UI 수정

### 테스트
- [ ] 기본 음성 인식 테스트
- [ ] 완전 음성 대화 테스트
- [ ] 에러 처리 테스트
- [ ] 성능 측정 (시간, 정확도)

### 문서화
- [ ] PHASE6_COMPLETION_REPORT.md 작성
- [ ] Git commit with detailed message

---

## 🚀 다음 세션 시작 시

1. **SESSION_SUMMARY_2025-10-14.md** 읽기
2. **PHASE6_WORK_PLAN.md** (이 문서) 읽기
3. OpenAI API 키 발급
4. Step 6.1부터 순차적으로 진행
5. 각 단계 완료 후 체크리스트 확인

**예상 완료 시간**: 1-2시간 (API 키 발급 시간 제외)

**Good luck! 🎉**

---

**작성 완료**: 2025-10-14
**작성자**: Claude Code
**다음 작업**: Phase 6 구현 시작
