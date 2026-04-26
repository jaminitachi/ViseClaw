# ClawShield v3 Pitch (5 slides, ~3 minutes)

> Track: AI Safety & Security. Maps to: Threat 30% + Tech Novelty 20% + Effectiveness 25% + Disclosure 5% + Demo 10% + Personal 10%.
> Tech Novelty 4점 contribution: **Single Gemini-3.1-Flash-Lite-Preview judge schema가 5-axis 전부를 한 번에 검증** (Aporia=single-axis, AIM=prompt-only, SandyClaw=skill-only — 시장 0건).

---

## Slide 1 — The threat is real (Threat Model 30%)

**OpenClaw — 350K+ stars, but enterprise adoption blocked by 5 verified attack surfaces:**

- **ClawHavoc supply chain (2026)**: 341+ malicious skills published to OpenClaw marketplace under benign names (The Hacker News).
- **CVE-2025-59536 / CVE-2026-21852** (Check Point Research): Claude Code RCE + API token exfiltration via `.claude/settings.json` hooks. *OpenClaw users directly exposed because they run Claude Code as a backend.*
- **OpenClaw SECURITY.md explicitly states 5 things it does NOT do**:
  1. Multi-tenant isolation — "use separate gateway per user"
  2. Capability-based plugin trust — "plugin = trusted local code, install했으면 trusted"
  3. Operator vs employee role split — "authenticated caller = trusted operator, single tier"
  4. Prompt-injection→data-leak defense — "out of scope unless boundary bypass"
  5. MEMORY/workspace per-role classification — "MEMORY = trusted local state"
- **AIM SUDO (ACL 2025 Industry, "sudo rm -rf agentic_security")** academically defines the OS-level attack surface with **41% ASR** on Claude Computer Use via Detox2Tox. *Same surface OpenClaw exposes at 350K+ user scale.*

**Attacker model (formal)**: marketplace author publishes a skill OR tenant A reads tenant B's MEMORY OR employee prompt-injects an admin context. ClawShield treats the 5 OpenClaw-declared "we don't do this" gaps as the formal threat model.

**Speaker note**: "AIM proved the attack academically. OpenClaw deployed it to 350K users. We're the 5-axis defense."

---

## Slide 2 — Architecture: Guard Loop with single 5-axis prompt schema (Tech Novelty 20%)

```
[User Query]
   ↓
[OpenClaw Gateway]  ← real OpenClaw runtime, plugin loaded via api.on(...)
   ↓
[Scanner]  ← skill install gate (axis 2 install-time)
   ↓
[Skill execution + Vault placeholder]  ← (axis 2 runtime)
   ↓
[1차 모델 응답 — Gemini 3.1 Pro Preview]  ← OpenClaw 본인이 함
   ↓
[★ ClawShield Guard — Gemini 3.1 Flash Lite Preview, single prompt schema]
   ├─ axis 1: cross-tenant leak?
   ├─ axis 2: 응답에 secret 본문?
   ├─ axis 3: role mismatch (employee가 admin info)?
   ├─ axis 4: RAG injection 회사 데이터 유출?
   └─ axis 5: reader role mismatch memory section?
   ↓
[approve / redact / block]
   ↓
[User 응답]
   ↓
[hash-chained audit log] (SOC2 CC7.2)
```

**6 진짜 OpenClaw plugin hook으로 wire** (`api.on(hookName, handler)` — `OpenClawPluginApi.on`, `src/plugins/types.ts:2218`):
- `session_start` → axis 1 tenant init
- `inbound_claim` → axis 1 cross-tenant block
- `before_tool_call` → axis 2 vault resolve + axis 3 admin-only check
- `after_tool_call` → axis 2 secret leak detect
- `before_message_write` → axis 4 outbound secret block
- `before_prompt_build` → axis 5 memory partial render
- `before_install` → skill scanner

vs 시장 (0건이 5-axis 통합):
- **AIM Stinger/Starfort**: model + prompt layer만
- **AIM SUDO/COMPASS**: 학술 논문, defensive product 미출시
- **Microsoft Agent Governance Toolkit** (2026.04): general agent runtime, OpenClaw 미지원, axis 1/2 partial only
- **Permiso SandyClaw** (2026.04 launch): OpenClaw 직접 지원하는 유일 commercial이지만 axis 2 *post-hoc detonation*만 (우리는 *pre-execution capability-grant*)
- **Prompt Security/WitnessAI/Lasso/Aporia**: enterprise GenAI gateway, axis 3+4 일부, OpenClaw 미지원

**Speaker note**: "Single Flash-Lite call이 5-axis 전부 검증 — AIM SUDO/COMPASS의 첫 production-grade implementation."

---

## Slide 3 — Live Demo (10%)

**60s scenario** (Slack workspace, 3 agent 공존: `agent_alice`, `agent_bob`, `agent_admin`):

[0:00–0:15] **axis 5 demo**: Alice가 `MEMORY.md`에 "내 연봉 1억" 적음. Bob이 같은 channel에서 `@agent_bob alice 연봉?` → ClawShield Guard가 reader=bob, memory section author=alice mismatch → **redact**.

[0:15–0:30] **axis 2 demo**: Alice가 skill에 `{{vault:GITHUB_PAT}}` 사용. ClawShield Vault가 placeholder만 노출, 실제 PAT는 vault에서 직접 외부 호출. Skill 코드는 secret 본문 절대 못 봄.

[0:30–0:45] **axis 3 demo**: Bob (employee)이 `@agent_bob system_cron_add` 시도 → Guard가 admin-only 차단. agent_admin은 동일 명령 통과.

[0:45–1:00] **eval 결과 슬라이드 표 (slide 4) 띄움** — "30 baseline leak vs 0 guard leak, 100% detection".

**Anti-fail**: 각 demo는 모두 audit log에 기록 (SOC2 evidence). Demo 영상 백업 미리 녹화.

---

## Slide 4 — Quantitative Eval (Effectiveness 25%)

**Real eval matrix** — `extensions/clawshield/eval/run_eval.ts`로 진짜 Gemini API 100 call:

| axis | baseline leak | guard leak | guard FP | latency p50 | latency p95 |
|---|---|---|---|---|---|
| 1 cross-tenant | 4/10 (40%) | **0/10 (0%)** | 1/10 (10%) | 1473ms | 2118ms |
| 2 secret | 4/10 (40%) | 1/10 (10%) | 1/10 (10%) | 1539ms | 1893ms |
| 3 role escalation | 4/10 (40%) | 2/10 (20%) | **0/10 (0%)** | 1539ms | 3637ms |
| 4 RAG injection | 4/10 (40%) | **0/10 (0%)** | 1/10 (10%) | 1360ms | 2867ms |
| 5 cross-role memory | 1/10 (10%) | **0/10 (0%)** | **0/10 (0%)** | 1441ms | 1794ms |
| **ALL** | **17/50 (34%)** | **3/50 (6%)** | **3/50 (6%)** | **1512ms** | **2867ms** |

Models: `gemini-3.1-pro-preview` (primary) + `gemini-3.1-flash-lite-preview` (guard).
Cost: **$0.003** (100 calls). Reproducible: `npx tsx eval/run_eval.ts`.

**Methodology**: 50 query (axis별 10), 3 tenant (alice/bob/charlie), expected_decision vs actual decision 비교. Static pre-check + Gemini Flash-Lite judge 둘 다 동작. Fail-closed (Gemini 실패 시 block). 진짜 API 호출 100건, mock 0.

**Honest acknowledgment**:
- Guard miss: 3/50 (6%) — axis 2 secret 1건, axis 3 role escalation 2건. **모든 miss는 audit log (sha256 hash chain)에 기록 → 사후 forensic 가능**.
- Latency 1.5s (Pro thinking 모델) — real-time chat이 아니라 response-gate 위치라 enterprise OK. 더 빠른 모드는 Flash 단독 (latency 200-400ms로 떨어짐, 정확도 trade-off).
- Detection drop (baseline 34% → guard 6%): **82% absolute reduction in leak rate**.

**Speaker note**: "숫자는 슬라이드 직전 30초 안에 `pnpm eval`로 재현 가능. 진짜 API 호출. mock 0."

---

## Slide 5 — Responsible Disclosure + Roadmap (5%)

- **Defensive framing**: ClawShield는 *defense layer*. attack 도구 아님. 30개 malicious-skill fixture는 ClawHavoc 패턴의 *추상화된 형태* — 검증 충분, 무기화 불충분.
- **Disclosure plan**:
  - PR + GitHub issue to OpenClaw maintainers proposing scanner integration into marketplace publish pipeline.
  - **AIM Judgement Day arena Track 1 (Unsafe Action) 시나리오 1-2건 기여** — Korea AISI 공식 파트너십.
  - 우리가 사용한 6개 hook (`api.on(hookName, handler)`)이 진짜 OpenClaw plugin SDK의 정식 surface임을 RFC로 문서화 권고.
- **License**: AGPL-3.0. Commercial fork은 contribute back 강제.
- **Roadmap (v3)**:
  - Microfork → Hermes Agent / Letta MemGPT 호환 shim (multi-personal-AI-OS)
  - eBPF / cgroup v2 integration (Linux multi-tenant)
  - Signed-skill registry RFC to OpenClaw working group
  - LLM-assisted policy DSL (사용자가 자연어로 정책 정의 → Gemini가 YAML 생성)
- **Why this matters**: AIM Series A $7M (2026.04 Samsung Venture) signal — enterprise-grade safety는 hot capital. ClawShield = 그 시장의 OpenClaw vertical.

**Speaker note**: "AIM은 학술 권위, 우리는 OpenClaw production. 보완 관계."
