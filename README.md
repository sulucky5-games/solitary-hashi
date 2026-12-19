# 혼자쟁이 다리 잇기 (Solitary Hashi)

**1,000단계 클래식 하시(Hashiwokakero) 섬 연결 논리 퍼즐 · 오늘의 도전 · 자유 플레이 · 100% 오프라인 지원**

## 주요 기능
- **정통 Hashi (다리 잇기) 규칙**:
  1. 각 섬에 표시된 숫자(`1~8`)만큼 가로·세로 이웃 섬과 다리를 연결합니다.
  2. 두 섬 사이에는 최대 2개의 다리까지 놓을 수 있으며, 다리는 서로 교차하거나 다른 섬을 통과할 수 없습니다.
  3. 모든 섬이 다리를 통해 하나의 연결된 네트워크를 이루어야 합니다.
- **직관적인 3가지 터치/마우스 조작**:
  - 섬 A를 탭한 뒤 이웃 섬 B 탭
  - 섬 A에서 이웃 섬 B로 드래그
  - 두 섬 사이의 점선 레인을 직접 탭 (`0 → 1개 → 2개 → 삭제`)
- **검증된 1,000 스테이지 도전** (`5×5` 입문 1–200, `6×6` 초급 201–450, `7×7` 중급 451–750, `8×8` 고급·마스터 751–1000)
- **오늘의 도전 캘린더**: 매일 새로운 퍼즐, 연속 기록(스트릭), 자동 저장 및 이어하기 지원
- **자유 플레이**: `5×5`, `6×6`, `7×7`, `8×8` 무제한 생성
- **11개 국어 & 3종 테마**: `ko`, `en`, `ja`, `zh`, `es`, `pt`, `fr`, `de`, `hi`, `id`, `ru` 및 다크(Ocean Navy) / 라이트 / 세피아 테마
- **실행취소 · 스마트 힌트 · 게임 방법(SVG 도식) · 실시간 3대 규칙 상태 표시**

## 빌드 및 자산 동기화
```bash
# 1. 아이콘 생성 (512/192 PNG + Android mipmap)
python scripts/build-icons.py

# 2. Android WebView 자산 동기화 (ads-config.js를 admob_webview로 자동 전환)
python scripts/sync-android-assets.py

# 3. 릴리즈 AAB/APK 원클릭 빌드 (dist/ 이전 산출물 자동 정리)
python scripts/build-release.py
```

## 프로젝트 정보
- **패키지명**: `com.axiomtrine.game.honjahashi`
- **타깃 SDK**: Android `compileSdk = 36`, `targetSdk = 36`, `minSdk = 24`
- **APK/AAB 접두사**: `HonjaHashi`
