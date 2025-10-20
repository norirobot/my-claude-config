# Phase 6 롤백 가이드

## 📌 Phase 6 완료 상태 (2025-10-20)

### Git 태그 정보
- **태그명**: `v1.0-phase6`
- **커밋 해시**: `ebceaa4`
- **원격 저장소**: `git@github.com:norirobot/my-claude-config.git`
- **커밋 메시지**: "Phase 6: Whisper API 음성 인식 통합 완료"

### 작동 확인된 기능
✅ **완전한 음성 대화 시스템**
- 사용자 음성 녹음 (MediaRecorder API)
- Whisper API 음성 인식 (Speech-to-Text)
- Claude AI 대화 생성
- ElevenLabs 음성 출력 (Text-to-Speech)
- 전체 프로세스 2-5초 소요

### 수정된 파일 목록 (5개)

#### 1. `.env`
- **목적**: OpenAI API 키 추가
- **변경사항**: OPENAI_API_KEY, WHISPER_MODEL, WHISPER_TIMEOUT 추가

#### 2. `src/services/whisperService.js` (신규 생성 - 147줄)
- **목적**: Whisper API 통합 서비스
- **주요 함수**:
  - `transcribeAudio()` - 음성을 텍스트로 변환
  - `validateApiKey()` - API 키 유효성 검증
  - `estimateCost()` - 비용 추정

#### 3. `src/services/config.js`
- **목적**: OpenAI 설정 추가
- **변경사항**:
  - `apis.openai` 섹션 추가
  - `checkApiKeys()` 함수에 OpenAI 검증 추가

#### 4. `src/main/main.js`
- **목적**: Whisper API IPC 핸들러 추가
- **변경사항**:
  - `ipcMain.handle('speech-to-text')` 구현
  - Buffer 변환 및 Whisper API 호출 로직

#### 5. `src/renderer/renderer-app.js`
- **목적**: Web Speech API → MediaRecorder API 교체
- **주요 변경사항**:
  - Web Speech API 코드 제거 (기존 36-164줄)
  - MediaRecorder API 구현 추가
  - `startRecording()`, `stopRecording()`, `processRecording()` 함수
  - `startVoiceConversation()` 완전 재구현 (전체 음성 대화 플로우)

#### 6. `src/renderer/index.html`
- **목적**: UI/UX 개선
- **변경사항**:
  - 사용법 안내 추가
  - `voiceConversationButton` ID 추가
  - 시각적 피드백 개선

---

## 🔄 롤백 방법

### 방법 1: Git 태그로 롤백 (권장)

Phase 6 이전 상태로 완전히 되돌리려면:

```bash
cd "C:\Users\sintt\OneDrive\바탕 화면\memento-english-app"

# 현재 변경사항 스태시
git stash

# Phase 5 태그로 되돌리기 (Phase 6 이전)
git reset --hard 7ae0b73

# 또는 특정 태그가 있다면
git reset --hard <phase5-tag>
```

### 방법 2: Phase 6 커밋만 되돌리기

Phase 6 커밋만 취소하고 변경사항은 유지:

```bash
# 커밋 취소 (변경사항은 working directory에 유지)
git reset --soft HEAD~1

# 또는 커밋+변경사항 모두 취소
git reset --hard HEAD~1
```

### 방법 3: Phase 6로 다시 돌아오기

롤백 후 다시 Phase 6로 돌아오려면:

```bash
# 태그로 복원
git checkout v1.0-phase6

# 또는 커밋 해시로 복원
git checkout ebceaa4

# 브랜치로 되돌리기
git checkout main
```

---

## 🔍 롤백 확인 체크리스트

롤백 후 아래 항목들을 확인하세요:

### 파일 상태 확인
```bash
# Phase 6에서 추가된 파일이 제거되었는지 확인
ls src/services/whisperService.js  # 존재하면 안됨 (Phase 5 이전)

# .env에서 OpenAI 키 제거 확인
cat .env | grep OPENAI_API_KEY  # 없어야 함 (Phase 5 이전)
```

### 앱 실행 테스트
```bash
npm start
```

**예상 동작** (Phase 5 상태):
- ✅ 텍스트 대화 작동
- ✅ Claude AI 응답
- ✅ ElevenLabs 음성 출력
- ❌ 음성 녹음 기능 없음 (Phase 6 기능)

---

## 📦 백업 파일

만약 수동으로 파일을 백업하고 싶다면:

### Phase 6 파일 백업
```bash
# whisperService.js 백업
copy src\services\whisperService.js backup\whisperService.js.phase6

# 수정된 파일들 백업
copy .env backup\.env.phase6
copy src\services\config.js backup\config.js.phase6
copy src\main\main.js backup\main.js.phase6
copy src\renderer\renderer-app.js backup\renderer-app.js.phase6
copy src\renderer\index.html backup\index.html.phase6
```

### Phase 6 복원
```bash
# 백업에서 복원
copy backup\whisperService.js.phase6 src\services\whisperService.js
copy backup\.env.phase6 .env
copy backup\config.js.phase6 src\services\config.js
copy backup\main.js.phase6 src\main\main.js
copy backup\renderer-app.js.phase6 src\renderer\renderer-app.js
copy backup\index.html.phase6 src\renderer\index.html
```

---

## ⚠️ 주의사항

1. **롤백 전 백업**
   - 롤백하기 전 현재 상태를 Git stash 또는 별도 브랜치로 저장하세요

2. **.env 파일**
   - `.env` 파일은 Git에 포함되지 않으므로 수동 백업 필요
   - OpenAI API 키를 별도로 저장해두세요

3. **Node Modules**
   - 롤백 후 `npm install`로 dependencies 재설치 권장

4. **데이터베이스**
   - Phase 6은 데이터베이스 스키마 변경 없음
   - 대화 기록은 localStorage에 저장되므로 영향 없음

---

## 📊 Phase 6 성능 지표

**정상 작동 시 성능**:
- Whisper API 응답: 500-1500ms
- Claude AI 응답: 800-2000ms
- ElevenLabs 음성 생성: 1000-2000ms
- **전체 음성 대화**: 2000-5000ms

**API 비용** (하루 30분 사용 기준):
- Whisper: ~$0.18/일
- Claude: ~$0.08/일
- ElevenLabs: ~$1.13/일
- **월 합계**: ~$42 (~54,000원)

---

## 🆘 문제 해결

### Phase 6가 작동하지 않을 때

1. **OpenAI API 키 확인**
```bash
# .env 파일 확인
cat .env | grep OPENAI_API_KEY
```

2. **Rate Limit 오류 (429)**
   - 원인: 무료 계정 (3 requests/min 제한)
   - 해결: OpenAI 계정 충전 ($5+)

3. **음성 녹음 안됨**
   - 브라우저 마이크 권한 확인
   - F12 → Console에서 에러 확인

4. **빌드 오류**
```bash
# Dependencies 재설치
rm -rf node_modules
npm install

# 캐시 삭제
npm cache clean --force
```

---

## 📝 변경 이력

| 날짜 | Phase | 변경사항 | 커밋 |
|------|-------|---------|------|
| 2025-10-20 | Phase 6 | Whisper API 음성 인식 통합 | ebceaa4 |
| 2025-10-14 | Phase 5.3 | 자연스러운 복습 시스템 구현 | 64dc97f |
| 2025-10-14 | Phase 5 | 문서화 및 계획 수립 | 7ae0b73 |

---

**최종 업데이트**: 2025-10-20
**작성자**: Claude Code
**상태**: ✅ Phase 6 완료 및 검증됨
