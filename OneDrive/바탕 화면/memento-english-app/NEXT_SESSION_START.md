# 🚀 다음 세션 시작 가이드

**날짜**: 2025-10-20 작성
**다음 작업**: Phase 7 구현

---

## ⏰ 세션 시작하자마자 할 일

### 1️⃣ 사용자 확인사항

**이미지 준비 완료 여부 확인:**

```
위치: C:\Users\sintt\OneDrive\바탕 화면\memento-english-app\assets\images\sarah\

필요한 파일 4개:
✅ neutral.png     (512x512 px, PNG)
✅ listening.png   (512x512 px, PNG)
✅ speaking.png    (512x512 px, PNG)
✅ thinking.png    (512x512 px, PNG)
```

### 2️⃣ Claude에게 말하기

**이미지 준비 완료 시:**
```
"이미지 준비했어. Phase 7 시작하자"
```

**이미지 아직 준비 안 된 경우:**
```
"임시로 이모지 버전으로 시작할게"
```

---

## 📋 Claude가 해야 할 작업

### Step 1: 프로젝트 상태 확인
```bash
cd "C:\Users\sintt\OneDrive\바탕 화면\memento-english-app"
git status
npm start  # 앱이 정상 작동하는지 확인
```

### Step 2: 이미지 확인
```bash
dir assets\images\sarah
# 파일 4개 있는지 확인
```

### Step 3: Phase 7a 구현 시작

**파일 3개 생성/수정:**

1. **src/services/characterAnimator.js** (새 파일)
```javascript
/**
 * Character Animation System
 * Manages Sarah's avatar states and transitions
 */

class CharacterAnimator {
  constructor() {
    this.currentState = 'neutral';
    this.avatar = null;
    this.isInitialized = false;
  }

  initialize() {
    this.avatar = document.getElementById('sarah-avatar');

    if (!this.avatar) {
      console.error('❌ Avatar element not found');
      return false;
    }

    // 이미지 로드 에러 처리
    this.avatar.onerror = () => {
      console.warn('⚠️ Image failed to load, using fallback');
      this.avatar.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><text x="50%" y="50%" text-anchor="middle" font-size="200">😊</text></svg>';
    };

    this.isInitialized = true;
    console.log('✅ CharacterAnimator initialized');
    return true;
  }

  setState(state) {
    if (!this.isInitialized) {
      console.warn('⚠️ CharacterAnimator not initialized');
      return;
    }

    // 유효한 상태: neutral, listening, speaking, thinking
    const validStates = ['neutral', 'listening', 'speaking', 'thinking'];

    if (!validStates.includes(state)) {
      console.warn(`⚠️ Invalid state: ${state}`);
      return;
    }

    this.currentState = state;
    this.updateAvatar();
  }

  updateAvatar() {
    const imagePath = `assets/images/sarah/${this.currentState}.png`;

    // 이미지 교체
    this.avatar.src = imagePath;

    // CSS 클래스 업데이트 (애니메이션용)
    this.avatar.className = `avatar avatar-${this.currentState}`;

    console.log(`🎨 Avatar state: ${this.currentState}`);
  }

  getCurrentState() {
    return this.currentState;
  }
}

// Electron renderer에서 사용
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CharacterAnimator;
}
```

2. **src/renderer/index.html** 수정

```html
<!-- 기존 <div class="container"> 내부 상단에 추가 -->
<div class="container">
    <h1>Memento English 📚</h1>

    <!-- 캐릭터 영역 추가 (새로 추가) -->
    <div class="character-container">
        <img id="sarah-avatar"
             src="assets/images/sarah/neutral.png"
             alt="Sarah"
             class="avatar avatar-neutral">
    </div>

    <!-- 나머지 기존 코드... -->
</div>

<!-- CSS에 추가 (</style> 전에) -->
<style>
    /* 캐릭터 컨테이너 */
    .character-container {
        display: flex;
        justify-content: center;
        margin: 20px 0;
    }

    /* 아바타 기본 스타일 */
    .avatar {
        width: 300px;
        height: 300px;
        border-radius: 50%;
        object-fit: cover;
        transition: all 0.3s ease;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
    }

    /* 상태별 애니메이션 */
    .avatar-neutral {
        filter: brightness(100%);
    }

    .avatar-listening {
        animation: pulse 1.5s infinite;
        border: 3px solid #3b82f6;
    }

    .avatar-thinking {
        animation: rotate 2s ease-in-out infinite;
        filter: brightness(110%);
    }

    .avatar-speaking {
        animation: bounce 0.5s ease-in-out infinite;
        border: 3px solid #22c55e;
    }

    /* 애니메이션 정의 */
    @keyframes pulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.05); }
    }

    @keyframes rotate {
        0%, 100% { transform: rotate(-5deg); }
        50% { transform: rotate(5deg); }
    }

    @keyframes bounce {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-10px); }
    }
</style>
```

3. **src/renderer/renderer-app.js** 수정

```javascript
// 파일 상단에 추가
const CharacterAnimator = require('../services/characterAnimator');

// 전역 변수로 선언 (기존 변수들 아래)
let animator;

// DOMContentLoaded 이벤트에서 초기화
window.addEventListener('DOMContentLoaded', () => {
  // ... 기존 코드 ...

  // CharacterAnimator 초기화 추가
  animator = new CharacterAnimator();
  animator.initialize();
});

// 각 함수에 상태 전환 추가:

// 1. 녹음 시작 시
async function startRecording() {
  if (isRecording) {
    console.warn('⚠️ 이미 녹음이 진행 중입니다');
    return;
  }

  animator.setState('listening');  // ← 추가

  // ... 기존 코드 ...
}

// 2. 녹음 중지 시
async function stopRecording() {
  // ... 기존 코드 ...

  animator.setState('thinking');  // ← 추가 (AI 응답 대기)
}

// 3. startVoiceConversation 함수 수정
async function startVoiceConversation() {
  // ... 녹음 시작 부분 ...

  mediaRecorder.onstop = async () => {
    try {
      animator.setState('thinking');  // ← 추가 (AI 응답 대기)

      // Whisper API 호출
      const whisperResult = await ipcRenderer.invoke('speech-to-text', buffer, 'recording.webm');

      // Claude AI 호출
      const claudeResult = await ipcRenderer.invoke('chat-with-claude', userMessage, conversationHistory);

      animator.setState('speaking');  // ← 추가 (음성 재생 전)

      // ElevenLabs 음성 출력
      const speechResult = await ipcRenderer.invoke('text-to-speech', claudeResult.message);

      // 완료 후
      animator.setState('neutral');  // ← 추가 (대화 종료)

    } catch (error) {
      console.error('❌ Voice conversation error:', error);
      animator.setState('neutral');  // ← 추가 (에러 시에도 복귀)
    }
  };
}

// 4. testClaudeConversation 함수에도 추가
async function testClaudeConversation() {
  animator.setState('thinking');  // ← 추가

  // ... 기존 코드 ...

  if (result.success) {
    // ... 기존 코드 ...
    animator.setState('neutral');  // ← 추가
  } else {
    animator.setState('neutral');  // ← 추가
  }
}

// 5. testFullConversation 함수에도 추가
async function testFullConversation() {
  animator.setState('thinking');  // ← 추가

  // ... Claude API 호출 ...

  animator.setState('speaking');  // ← 추가

  // ... 음성 출력 ...

  animator.setState('neutral');  // ← 추가
}
```

### Step 4: 테스트

```bash
# 앱 실행
npm start

# 테스트 시나리오:
1. 앱 시작 → neutral 표정 확인
2. 🎙️ 음성으로 대화하기 클릭 → listening 표정으로 변경 확인
3. 말한 후 다시 클릭 → thinking 표정으로 변경 확인
4. AI 응답 재생 → speaking 표정으로 변경 확인
5. 완료 → neutral 표정 복귀 확인
```

### Step 5: 문제 해결

**이미지가 안 보이는 경우:**
```javascript
// 브라우저 콘솔 (F12) 확인:
- "Image failed to load" → 경로 확인
- "Avatar element not found" → HTML id 확인
- "Invalid state" → setState 호출 부분 확인
```

**애니메이션이 안 움직이는 경우:**
```css
/* CSS 클래스가 제대로 적용되는지 확인 */
/* 브라우저 개발자 도구 (F12) → Elements 탭에서 확인 */
```

### Step 6: Git 커밋

```bash
git add src/services/characterAnimator.js
git add src/renderer/index.html
git add src/renderer/renderer-app.js
git commit -m "Phase 7a: 기본 아바타 시스템 구현 완료

- CharacterAnimator 모듈 생성
- 상태별 이미지 전환 (neutral/listening/speaking/thinking)
- CSS 애니메이션 효과 추가
- renderer-app.js 통합 완료"

git push origin main
```

---

## 🔍 참고 문서

- **전체 작업 일지**: `SESSION_LOG_2025-10-20.md`
- **이미지 준비 가이드**: `PHASE_7_PREPARATION.md`
- **롤백 가이드**: `PHASE_6_ROLLBACK.md`
- **코드 품질 감사**: `CODE_ORGANIZATION_AUDIT.md`

---

## 📞 문제 발생 시

1. **이미지가 없는 경우**
   → PHASE_7_PREPARATION.md의 "임시 이미지 테스트" 섹션 참조
   → 이모지로 대체 가능

2. **기존 기능이 안 되는 경우**
   → `git checkout v1.0-phase6` 으로 Phase 6 복원
   → PHASE_6_ROLLBACK.md 참조

3. **코드 에러**
   → F12 → Console 탭 확인
   → 에러 메시지 분석 후 수정

---

**작성일**: 2025-10-20
**다음 작업 예상 시간**: 1-2시간
