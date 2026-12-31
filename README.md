# 맞수 바둑

이길수록 강해지고, 지난 판의 내 전략을 깨러 오는 바둑 AI. 서버와 외부 AI 없이 브라우저에서만 돌며 오프라인에서도 둘 수 있다.

- `public/js/board.js` 규칙, 계가, 대칭
- `public/js/mcts.js` MCTS 엔진, 레벨, 대책 가산점, 복기
- `public/js/profile.js` 레벨 조정, 기풍 분석
- `public/js/lessons.js` 기초 과정과 정석 (정석 수순은 Kogo 정석사전, Pachi, GNU Go 자료와 대조)
- `public/js/terms.js` 그림 용어 사전, 설명 속 용어 연결
- `public/js/tsumego.js` 사활 문제. `tsumego-data.js`는 `tools/tsumego.cpp`(생성과 증명), `tools/pick.py`(선별해 뒤에 이어 붙임)로 만든다
- `public/js/app.js` 화면, `worker.js` 엔진 스레드, `sw.js` 오프라인

`npm run dev`로 실행, `npm test`로 검사, `npm run selfplay 9 5 20`으로 레벨 9와 5를 20판 붙인다.
파일을 추가하면 `sw.js`의 `FILES`에도 넣어야 오프라인에서 열린다.
