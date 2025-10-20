# Phase 7 준비 가이드

**날짜**: 2025-10-20
**목표**: Sarah 캐릭터 애니메이션 시스템 구축

---

## ✅ 준비 체크리스트

### 1. 이미지 에셋 준비 (필수)

**필요한 이미지: 4장**

```
assets/images/sarah/
├── neutral.png     ← 기본 대기 표정 (미소)
├── listening.png   ← 듣고 있는 표정 (집중)
├── speaking.png    ← 말하는 표정 (입 벌림)
└── thinking.png    ← 생각하는 표정 (고민)
```

**이미지 사양:**
- 크기: 512x512 픽셀 (정사각형)
- 포맷: PNG (투명 배경 권장)
- 스타일: 일관된 캐릭터 (같은 사람)
- 구도: 얼굴 중심, 상반신까지

---

## 🎨 이미지 준비 방법

### Option 1: Ready Player Me (추천 - 가장 빠름)

**소요 시간: 10분**

1. https://readyplayer.me/ 접속
2. "Create Avatar" 클릭
3. 캐릭터 커스터마이징:
   - 성별: 여성
   - 헤어: 금발 (Sarah 이미지)
   - 표정: 밝고 친근한 미소
4. 완성 후 다음 4가지 표정으로 스크린샷:
   ```
   Pose 1: 기본 미소 → neutral.png
   Pose 2: 귀 기울이는 표정 → listening.png
   Pose 3: 말하는 표정 (입 벌림) → speaking.png
   Pose 4: 생각하는 표정 → thinking.png
   ```
5. 이미지 저장:
   - Windows: Snipping Tool (Win + Shift + S)
   - 크기 조절: 512x512로 리사이즈
   - 저장 위치: `assets/images/sarah/`

**장점:**
- ✅ 무료
- ✅ 10분 안에 완성
- ✅ 3D 캐릭터 (일관성 보장)
- ✅ 다양한 표정 가능

**단점:**
- ⚠️ 3D 게임 스타일 (약간 캐주얼)

---

### Option 2: Leonardo.ai (AI 생성 - 사실적)

**소요 시간: 30분 (무료 계정)**

1. https://leonardo.ai/ 회원가입 (무료 150 크레딧/일)
2. "Image Generation" 클릭
3. 프롬프트 입력:

**Neutral (기본 표정):**
```
A friendly 28-year-old woman named Sarah,
California style, blonde hair, warm smile,
professional portrait, digital art,
clean white background, high quality
```

**Listening (듣는 표정):**
```
Same woman, attentive expression,
listening carefully, slightly tilted head,
focused eyes, professional portrait
```

**Speaking (말하는 표정):**
```
Same woman, speaking with enthusiasm,
mouth slightly open, expressive face,
professional portrait
```

**Thinking (생각하는 표정):**
```
Same woman, thoughtful expression,
hand on chin, contemplating,
professional portrait
```

4. "Generate" 클릭 → 다운로드
5. 이미지 리사이즈 → 512x512

**장점:**
- ✅ 고품질, 사실적
- ✅ 2D 일러스트 스타일

**단점:**
- ⚠️ 4장이 완전히 같은 사람인지 보장 어려움
- ⚠️ 프롬프트 작성 필요

---

### Option 3: Picrew (2D 일러스트 - 귀여운 스타일)

**소요 시간: 15분**

1. https://picrew.me/ 접속
2. "female character maker" 검색
3. 인기 메이커 선택 (표정 옵션 많은 것)
4. 캐릭터 커스터마이징:
   - 헤어: 금발
   - 표정: neutral, listening, speaking, thinking
5. 각 표정 저장

**장점:**
- ✅ 완전 무료
- ✅ 귀여운 애니메이션 스타일
- ✅ 일관된 캐릭터 보장

**단점:**
- ⚠️ 표정 옵션 제한적
- ⚠️ 애니메이션 스타일 (실사 아님)

---

### Option 4: 외주 제작 (완성도 최고)

**크몽 / Fiverr**

검색어: "캐릭터 표정 시트" / "Character expression sheet"

**요청 내용:**
```
캐릭터명: Sarah
나이: 28세
특징: 금발, 밝은 성격, 캘리포니아 스타일
표정: 4가지 (neutral/listening/speaking/thinking)
크기: 512x512px
포맷: PNG (투명 배경)
구도: 상반신 포트레이트
```

**예상 비용:**
- 크몽: 5-10만원
- Fiverr: $20-50 (3-7만원)

**소요 시간:** 3-7일

**장점:**
- ✅ 프로페셔널한 품질
- ✅ 원하는 스타일 정확히 구현
- ✅ 일관성 100% 보장

**단점:**
- ⚠️ 비용 발생
- ⚠️ 시간 소요

---

## 🛠️ 이미지 편집 도구

### 크기 조절 (512x512)

**온라인 도구 (무료):**
- https://www.iloveimg.com/resize-image
- https://www.resizepixel.com/

**데스크톱 프로그램:**
- Paint.NET (Windows, 무료)
- GIMP (무료)
- Photoshop (유료)

### 배경 제거 (투명 배경)

**온라인 도구:**
- https://www.remove.bg/ (무료 - 하루 50장)
- https://pixlr.com/remove-background/

**방법:**
1. 이미지 업로드
2. "Remove Background" 클릭
3. PNG 다운로드
4. 크기 조절 → 512x512

---

## 📁 폴더 구조 확인

**현재 생성된 폴더:**
```
memento-english-app/
├── assets/
│   └── images/
│       └── sarah/
│           ├── .gitkeep (폴더 추적용)
│           ├── neutral.png     ← 여기에 저장
│           ├── listening.png   ← 여기에 저장
│           ├── speaking.png    ← 여기에 저장
│           └── thinking.png    ← 여기에 저장
├── src/
├── package.json
└── ...
```

**확인 방법:**
```bash
cd "C:\Users\sintt\OneDrive\바탕 화면\memento-english-app"
dir assets\images\sarah
```

---

## ✅ 준비 완료 체크리스트

- [ ] assets/images/sarah/ 폴더 생성됨
- [ ] neutral.png 파일 준비 완료
- [ ] listening.png 파일 준비 완료
- [ ] speaking.png 파일 준비 완료
- [ ] thinking.png 파일 준비 완료
- [ ] 모든 이미지 크기 512x512 확인
- [ ] PNG 포맷 확인
- [ ] 일관된 캐릭터 스타일 확인

---

## 🚀 다음 단계 (이미지 준비 후)

준비가 완료되면 Claude에게 이렇게 요청하세요:

```
"Phase 7 시작합니다!

✅ 준비 완료:
- assets/images/sarah/ 폴더에 4개 이미지 준비됨
- neutral.png, listening.png, speaking.png, thinking.png

🎯 구현 요청:
1. src/services/characterAnimator.js 생성
2. index.html에 캐릭터 이미지 영역 추가
3. renderer-app.js에서 상태별 이미지 전환
4. CSS 애니메이션 효과 추가

기존 코드 최소 수정으로 구현해주세요!"
```

---

## 💡 임시 이미지로 테스트 (선택사항)

이미지 준비가 어려우면 **임시 색상 이미지**로 테스트 가능:

```html
<!-- 임시로 이렇게 시작 가능 -->
<div id="sarah-avatar" style="
  width: 512px;
  height: 512px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
">
  😊
</div>
```

상태별로 이모지 변경:
- neutral: 😊
- listening: 🎧
- speaking: 🗣️
- thinking: 🤔

**나중에 실제 이미지로 교체하면 됨!**

---

## 📞 도움이 필요하면

- 이미지 생성 문제: Ready Player Me 추천 (가장 쉬움)
- 크기 조절 문제: iloveimg.com 사용
- 배경 제거 문제: remove.bg 사용
- 스타일 고민: 일단 임시 이모지로 시작!

---

**작성일**: 2025-10-20
**다음 단계**: 이미지 준비 → Claude에게 Phase 7 구현 요청
