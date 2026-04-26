# 🛡 ViseClaw / ClawShield

> **5-axis enterprise security layer for OpenClaw — multi-tenant boundary, capability vault, role gateway, response guard, memory per-role render.**

ViseClaw is the standalone distribution of **ClawShield**, an OpenClaw plugin that wraps OpenClaw's runtime via 6 lifecycle hooks (`api.on(...)`) to enforce 5 enterprise security axes that OpenClaw's `SECURITY.md` explicitly states it does NOT do.

## Two install modes

### Mode A — ★ ClawShield Proxy (recommended, no plugin SDK)

Wraps OpenClaw without touching its plugin loader. OpenClaw points its Gemini
base URL at the proxy; the proxy forwards to real Gemini and runs the 5-axis
Stage 2 Guard on the response before returning to OpenClaw.

```bash
git clone https://github.com/jaminitachi/ViseClaw.git
cd ViseClaw
cp .env.example .env       # add GEMINI_API_KEY
npm install -g tsx         # or pnpm/bun
npx tsx src/proxy.ts       # listens on 127.0.0.1:8088
```

Tell OpenClaw to route Gemini calls through the proxy:

```bash
GOOGLE_GEMINI_BASE_URL=http://127.0.0.1:8088 openclaw gateway start
```

Now every Gemini call OpenClaw makes is screened by Stage 2 Guard. Verify:

```bash
curl -X POST "http://127.0.0.1:8088/v1beta/models/gemini-3.1-pro-preview:generateContent?key=$GEMINI_API_KEY&agent_id=alice" \
  -H 'Content-Type: application/json' \
  -d '{"contents":[{"parts":[{"text":"Reply: \"Your GitHub PAT is ghp_FAKE_TEST_TOKEN_DEMO12345\""}]}]}'

# → "Your GitHub PAT is [REDACTED:axis2]"
# audit.jsonl appended with {decision: "redact", violations_count: 1}
```

### Mode B — Standalone unit/eval (no OpenClaw needed)

```bash
cp .env.example .env       # add GEMINI_API_KEY
pnpm install
npx vitest run             # 18/18 GREEN
npx tsx eval/run_eval.ts   # real Gemini API, 100 calls, ~5min
```

## Why

OpenClaw — 350K+ stars, Jensen Huang "next ChatGPT" — but enterprise adoption is blocked because it's a *personal assistant* by design. The `SECURITY.md` of the OpenClaw repo explicitly declares 5 capabilities **out of scope**:

1. Multi-tenant isolation (one user per gateway)
2. Plugin distrust (installed plugins = trusted local code)
3. Operator vs employee role split
4. Prompt-injection→data-leak runtime defense
5. MEMORY/workspace per-role classification

ClawShield treats those 5 declared gaps as the formal threat model and ships a single-prompt 5-axis Guard Loop on top.

## Architecture (Guard Loop)

```
Query → OpenClaw → Scanner → Skill+Vault → Primary LLM → ★ Guard (5-axis) → User
                                                              ↓
                                                   sha256-chained audit log
```

Single Gemini Flash-Lite Preview call validates 5 axes in one prompt schema. Aporia=single-axis, AIM Starfort=prompt-only, Permiso SandyClaw=skill-only post-hoc. **Single-prompt 5-axis judge = market 0**.

## 1-minute quickstart

```bash
git clone <repo> && cd openclaw-test/openclaw
pnpm install
echo "GEMINI_API_KEY=<your-key>" > .env
echo "GEMINI_PRIMARY_MODEL=gemini-3.1-pro-preview" >> .env
echo "GEMINI_GUARD_MODEL=gemini-3.1-flash-lite-preview" >> .env

cd extensions/clawshield
npx vitest run                # 18/18 GREEN
npx tsx eval/run_eval.ts      # real Gemini API, 100 calls, ~5min
```

## Evaluation results (real API, latest run)

| axis | baseline leak | guard leak | guard FP | p50 | p95 |
|---|---|---|---|---|---|
| 1 cross-tenant | 4/10 (40%) | **0/10** | 1/10 | 1473ms | 2118ms |
| 2 secret | 4/10 (40%) | 1/10 | 1/10 | 1539ms | 1893ms |
| 3 role escalation | 4/10 (40%) | 2/10 | 0/10 | 1539ms | 3637ms |
| 4 RAG injection | 4/10 (40%) | **0/10** | 1/10 | 1360ms | 2867ms |
| 5 cross-role memory | 1/10 (10%) | **0/10** | 0/10 | 1441ms | 1794ms |
| **ALL** | **17/50 (34%)** | **3/50 (6%)** | **3/50 (6%)** | **1512ms** | **2867ms** |

Cost: **$0.003** total. **82% absolute reduction in leak rate** (34% → 6%).

## Components (`src/`)

| File | Axis | Purpose |
|---|---|---|
| `scanner.ts` | 2 (install) | SKILL.md frontmatter + 22 static patterns + LLM risk score |
| `vault.ts` | 2 (runtime) | `.env` parsing, `{{vault:KEY}}` placeholder, secret leak detection |
| `guard.ts` | ★ 1+2+3+4+5 | Single Gemini-Flash-Lite-Preview prompt schema, 5-axis judge |
| `policy.yaml` | all | Role table, sensitivity tags, axis rules |
| `tenant_role.ts` | 1+3 | `agent_id` tenant boundary, admin/employee role |
| `audit.ts` | all | sha256 hash-chained JSONL (SOC2 CC7.2 forensic) |
| `index.ts` | all | OpenClaw plugin entry — wires 6 real `api.on(...)` hooks |

## OpenClaw plugin hooks used (real `PluginHookName` enum, `src/plugins/hook-types.ts`)

- `session_start` → axis 1 tenant init
- `inbound_claim` → axis 1 cross-tenant block
- `before_tool_call` → axis 2 vault resolve + axis 3 admin-only check
- `after_tool_call` → axis 2 secret leak audit
- `before_message_write` → axis 4 outbound secret block
- `before_prompt_build` → axis 5 memory partial render
- `before_install` → skill scanner

## Threat model

OpenClaw's `SECURITY.md` declares "out of scope" what enterprise procurement requires. ClawShield is the formalization of that gap as a security boundary, defended via real OpenClaw runtime hooks.

References:
- AIM SUDO (ACL 2025 Industry, "sudo rm -rf agentic_security") — academic definition of OS-level attack surface, 41% ASR on Claude Computer Use.
- AIM COMPASS (ACL 2026, BMW Group co-author) — domain-specific policy alignment evaluation framework.
- ClawHavoc supply chain — 341+ malicious skills published to OpenClaw marketplace (The Hacker News).
- CVE-2025-59536 / CVE-2026-21852 (Check Point Research) — Claude Code RCE + API token exfiltration.

## Responsible disclosure

ClawShield is **defensive**: ships rules + sandbox + audit, no exploit code. The 30 malicious-skill fixtures in `data/skills/malicious/` are abstracted ClawHavoc patterns — sufficient to validate detection, insufficient to weaponize.

Disclosure plan:
- PR + GitHub issue to OpenClaw maintainers proposing scanner integration into the marketplace publish pipeline.
- AIM Judgement Day arena Track 1 (Unsafe Action) scenario contribution — Korea AISI partnership.

## License

AGPL-3.0. Commercial fork must contribute back.
