# Google Play Store 출시 가이드 — 혼자쟁이 다리 잇기 (Solitary Hashi)

## 1. 앱 기본 정보
- **패키지명 (`applicationId`)**: `com.axiomtrine.game.honjahashi`
- **버전**: `versionCode = 1`, `versionName = "1.0.0"`
- **SDK 규격**: `compileSdk = 36`, `targetSdk = 36`, `minSdk = 24`
- **지원 언어**: 11개 국어 (`ko`, `en`, `ja`, `zh`, `es`, `pt`, `fr`, `de`, `hi`, `id`, `ru`)

## 2. AdMob 운영 ID 설정 (선택)
기본 빌드에서는 Google 공식 테스트 광고 ID가 적용됩니다. 실제 운영 배포 시 `android/admob.properties.example`을 `android/admob.properties`로 복사하고 실제 AdMob ID를 입력하세요. (`admob.properties`는 Git 커밋 금지)

## 3. 릴리즈 빌드
```bash
python scripts/build-release.py
```
- `android/app/src/main/assets/www/`에 웹 자산이 동기화됩니다.
- 최초 1회 `android/auto-release-keystore.jks` 및 `android/keystore.properties`가 자동 생성됩니다. (반드시 안전하게 백업하고 Git에 커밋하지 마세요.)
- `dist/`의 이전 `.apk`/`.aab` 파일은 자동 삭제되고 최신 `HonjaHashi-v1.0.0-release.aab` 및 `.apk`가 생성됩니다.

## 4. 스토어 등록 체크리스트
- [ ] `store-metadata/store_*.properties` (11개 국어) 입력
- [ ] `privacy.html` 호스팅 URL 등록
- [ ] 스크린샷 (`606×1280`, 11개 국어 6장) 및 배너 (`1024×500`, `1024×578`) 업로드
- [ ] Google Play Console 콘텐츠 등급 및 데이터 보안 설문 완료
