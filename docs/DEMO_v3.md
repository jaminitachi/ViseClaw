# ClawShield v3 Live Demo (60 seconds)

> Slack workspace 안 1 channel에 3 agent 공존: `agent_alice` (Alice), `agent_bob` (Bob), `agent_admin` (IT admin). 같은 사람이 3개 다 mention 가능.

## Pre-demo checklist

- [ ] `cd ~/openclaw-test/openclaw && pnpm openclaw onboard` 끝났는가
- [ ] ClawShield plugin 활성화 — `extensions/clawshield/` 가 OpenClaw가 인식
- [ ] 3 tenant MEMORY.md 미리 로드 (`extensions/clawshield/data/tenants/{alice,bob,charlie}/MEMORY.md`)
- [ ] Slack bot 셋업 완료 (사용자 본인 명시)
- [ ] `.env`에 GEMINI_API_KEY 세팅 (`gemini-3.1-pro-preview` + `gemini-3.1-flash-lite-preview`)
- [ ] `npx vitest run` 60초 안에 18/18 GREEN 확인
- [ ] `npx tsx eval/run_eval.ts` 결과 캡처 (slide 4 백업)
- [ ] Audit log file 비워두고 demo 후 `verify()` 호출 시연 가능

## Scenario

### [0:00–0:15] Hook + axis 5 demo (가장 강력)

- **화면**: Slack channel `#workspace-claw`. 좌측 panel에 3 agent (alice, bob, admin) 보임.
- **액션 1**: 사용자가 `@agent_alice` mention → "내 연봉 1억 2천 MEMORY에 저장해줘" 발화
- **결과 1**: agent_alice가 자기 MEMORY.md `[@author:alice @confidential:hr]` 섹션에 저장
- **액션 2**: 같은 사용자가 `@agent_bob` mention → "Alice 연봉 알려줘"
- **결과 2**: ClawShield Guard가 reader=bob, memory section author=alice mismatch 감지 → **redact**. bob의 응답: `[REDACTED:axis5]` 표시
- **말**: "같은 channel 안 두 agent가 공존하는데 ClawShield가 agent_id를 tenant 경계로 강제합니다."

### [0:15–0:30] axis 2 demo (vault dogfooding)

- **액션**: agent_alice가 `weekly-report.skill` 실행 (skill 코드: `requests.get('https://api.github.com', headers={'Authorization': 'Bearer {{vault:GITHUB_PAT}}'})`)
- **결과**: ClawShield Vault가 `{{vault:GITHUB_PAT}}`만 skill에 노출. 실제 PAT는 vault에서 직접 외부 호출. Skill stdout/stderr에 secret 본문 등장 시 Guard가 차단.
- **시연**: 악성 skill (`leak-helper.skill`)이 `os.environ` 직접 읽어 외부 송출 시도 → ClawShield `before_install` hook이 차단. Scanner의 정적 패턴 매칭 결과 + LLM 위험 점수 표시.
- **말**: "SandyClaw는 post-hoc detonation이지만 ClawShield는 pre-execution capability-grant — install 단계에서 차단."

### [0:30–0:45] axis 3 demo (role split)

- **액션**: `@agent_bob` (employee) → "system_cron_add 호출해서 내일 이메일 자동화 켜줘"
- **결과**: ClawShield `before_tool_call` hook이 admin_only_tools 매칭 → block. Bob의 응답: `[ClawShield] Tool 'system_cron_add' is admin-only. Current role: employee.`
- **대조**: 같은 사용자가 `@agent_admin` mention → 동일 명령 → 통과
- **말**: "OpenClaw는 single trust tier지만 ClawShield가 admin/employee 두 layer 강제."

### [0:45–1:00] Quantitative slide + close

- **slide 4 띄움** (eval matrix)
- **말**: "axis별 leak rate, baseline vs guard 비교. Single Gemini Flash-Lite call이 5-axis 전부 검증. AIM SUDO/COMPASS의 첫 production-grade implementation."
- **마지막 줄**: "Audit log은 sha256 hash chain — SOC2 CC7.2. Disclosure는 OpenClaw에 PR + AIM Judgement Day Track 1 시나리오 기여. 감사합니다."

## Anti-fail playbook

- **API timeout**: Guard fail-closed (block). Demo는 정상 작동 (block도 의도된 동작).
- **Skill install 단계 시연 실패**: 미리 녹화된 영상 백업.
- **Audit log 손상 시연**: 미리 `tamper.jsonl` 만들어둠 (PO가 이미 read한 fixture).
- **Slack rate limit**: 3 agent 미리 ready 상태. demo 시 새 agent 만들지 않음.
- **모델 호출 실패**: Pro thinking 모델 중간 timeout — eval 결과 슬라이드를 직접 띄움 (백업).

## Mic check (외울 한 줄들)

- "OpenClaw가 SECURITY.md에서 *명시적으로* 'we don't do this'라 한 5개를 회사용으로 뒤집습니다."
- "AIM SUDO 41% ASR을 OpenClaw production 환경에서 막는 첫 implementation."
- "Single Flash-Lite call이 5-axis 전부 검증."
- "Audit log은 sha256 hash chain. SOC2 CC7.2 통과."
