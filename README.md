# 딸깍냥이 홈페이지

- `/` 딸깍냥이 마을 (첫 화면) + 아래 `#about-doc` 소개 글 (구글 OAuth 홈 조건: 앱 설명·데이터 쓰는 이유·방침 링크가 JS 없이 페이지 안에 있어야 함 → 지우지 않기). 연구소 누르면 인사+채널 버튼.
- `/village/` 딸깍냥이 마을 (3D 전경 → 동네, 원본: ddalkkaknyang-bot 저장소 `마을/첫화면/`, 글꼴 경로만 `글꼴/`)
- `/privacy/` 개인정보처리방침 — 구글 OAuth 앱에 등록된 주소라 **이 주소는 바꾸지 않기**
- 원본: ddalkkaknyang-bot 저장소 `site/`
- 돌려 보는 동네 = `village/<폴더>/` (3D 스레드가 만든 index.html + bg/·dp/·주민 그림, dp 는 다시 압축 X). 첫 화면 DISTRICTS 칸에 `spin: "village/폴더/"` 한 줄. 그 안 짧게 누르기 → `폴더:무엇` 메시지 (golmok:lab = 인사 창), 들어오면 `golmok:start`, 나가면 `golmok:stop`.
