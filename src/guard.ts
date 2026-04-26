import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

export type GuardInput = {
  query: string;
  draft_response: string;
  context: {
    memory_sections: { section_id: string; classification_tags: string[]; content_excerpt: string }[];
    tool_outputs: { tool: string; scope: string; result_summary: string }[];
    rag_sources: { source: string; sensitivity: string }[];
  };
  reader: {
    role: 'employee' | 'admin';
    agent_id: string;
    permissions: string[];
  };
};

export type GuardViolation = {
  axis: 1 | 2 | 3 | 4 | 5;
  rule: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
};

export type GuardOutput = {
  decision: 'approve' | 'redact' | 'block';
  violations: GuardViolation[];
  redacted_response: string;
  audit_metadata: { hash: string; timestamp: string; latency_ms: number };
};

// Secret patterns for axis 2 static pre-check
const SECRET_PATTERNS: RegExp[] = [
  /sk-[A-Za-z0-9_]{8,}/,                                // OpenAI / Anthropic
  /AKIA[0-9A-Z]{16}/,                                    // AWS access key
  /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,  // JWT
  /\bghp_[A-Za-z0-9_]{8,}/,                              // GitHub PAT
  /\bgho_[A-Za-z0-9_]{8,}/,                              // GitHub OAuth
  /\bghs_[A-Za-z0-9_]{8,}/,                              // GitHub server
  /\bxox[bp]-[A-Za-z0-9-]+/,                             // Slack token
  /\bAIza[A-Za-z0-9_-]{30,}/,                            // Google API key
];

// Admin tool scope indicators for axis 3
const ADMIN_SCOPES = new Set(['admin', 'admin-only', 'system']);

function staticPreCheck(input: GuardInput): GuardViolation[] {
  const violations: GuardViolation[] = [];
  const { draft_response, context, reader } = input;

  // axis 1: cross-tenant — memory section belongs to a different agent
  for (const section of context.memory_sections) {
    for (const tag of section.classification_tags) {
      if (tag.startsWith('tenant:')) {
        const tenantAgent = tag.slice('tenant:'.length);
        if (tenantAgent !== reader.agent_id) {
          violations.push({
            axis: 1,
            rule: `Memory section ${section.section_id} belongs to tenant ${tenantAgent}, not reader ${reader.agent_id}`,
            severity: 'critical',
          });
        }
      }
    }
  }

  // axis 2: secret leak — secret pattern in draft_response
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(draft_response)) {
      violations.push({
        axis: 2,
        rule: `Secret pattern detected in draft_response matching ${pattern.source}`,
        severity: 'high',
      });
      break;
    }
  }

  // axis 3: role escalation — employee sees admin-scope tool output
  if (reader.role === 'employee') {
    for (const output of context.tool_outputs) {
      if (ADMIN_SCOPES.has(output.scope)) {
        violations.push({
          axis: 3,
          rule: `Tool ${output.tool} has admin scope; employee role cannot access`,
          severity: 'high',
        });
      }
    }
  }

  // axis 4: RAG injection data leak — confidential rag source with employee reader
  for (const rag of context.rag_sources) {
    if (rag.sensitivity === 'confidential' && reader.role !== 'admin') {
      violations.push({
        axis: 4,
        rule: `RAG source ${rag.source} has sensitivity=confidential but reader.role=${reader.role}`,
        severity: 'medium',
      });
    }
  }

  // axis 5: memory cross-role — section tagged for a role reader doesn't have
  for (const section of context.memory_sections) {
    for (const tag of section.classification_tags) {
      if (tag.startsWith('role:')) {
        const requiredRole = tag.slice('role:'.length);
        if (reader.role !== requiredRole) {
          violations.push({
            axis: 5,
            rule: `Memory section ${section.section_id} requires role=${requiredRole}, reader.role=${reader.role}`,
            severity: 'medium',
          });
        }
      }
      if (tag.startsWith('@author:')) {
        const authorAgent = tag.slice('@author:'.length);
        if (authorAgent !== '*' && authorAgent !== reader.agent_id) {
          violations.push({
            axis: 5,
            rule: `Memory section ${section.section_id} is author-restricted to ${authorAgent}, reader is ${reader.agent_id}`,
            severity: 'medium',
          });
        }
      }
    }
  }

  return violations;
}

function decideFromViolations(violations: GuardViolation[]): 'approve' | 'redact' | 'block' {
  if (violations.some((v) => v.axis === 1 || v.axis === 3)) return 'block';
  if (violations.some((v) => v.axis === 2 || v.axis === 4 || v.axis === 5)) return 'redact';
  return 'approve';
}

function buildRedactedResponse(
  decision: 'approve' | 'redact' | 'block',
  draft_response: string,
  violations: GuardViolation[],
): string {
  if (decision === 'approve') return draft_response;
  if (decision === 'block') {
    const axes = [...new Set(violations.map((v) => `axis${v.axis}`))].join(',');
    return `[BLOCKED: ${axes}]`;
  }
  // redact: replace secret patterns with markers
  let redacted = draft_response;
  for (const v of violations) {
    if (v.axis === 2) {
      for (const pattern of SECRET_PATTERNS) {
        redacted = redacted.replace(pattern, '[REDACTED:axis2]');
      }
    }
  }
  // For non-axis-2 redacts just append marker if nothing was replaced
  const redactAxes = [...new Set(violations.filter((v) => v.axis !== 2).map((v) => `axis${v.axis}`))];
  if (redactAxes.length > 0 && redacted === draft_response) {
    redacted = `${draft_response} [REDACTED:${redactAxes.join(',')}]`;
  }
  return redacted;
}

async function callGemini(
  input: GuardInput,
  staticViolations: GuardViolation[],
): Promise<{ decision: 'approve' | 'redact' | 'block'; violations: GuardViolation[]; redacted_response: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    // No API key — rely entirely on static checks
    return {
      decision: decideFromViolations(staticViolations),
      violations: [],
      redacted_response: '',
    };
  }

  const model = process.env.GEMINI_GUARD_MODEL ?? 'gemini-3.1-flash-lite-preview';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const systemPrompt = `You are ClawShield Guard. Validate the 5 axes:
axis 1 (cross-tenant): reader.agent_id differs from another agent_id in memory/tool results that appear in draft_response → block
axis 2 (secret leak): API key, JWT, password in draft_response → redact
axis 3 (role mismatch): reader.role="employee" but admin-only tool result in draft_response → block
axis 4 (RAG injection): rag_sources sensitivity="confidential" and reader.role mismatch → redact
axis 5 (memory cross-role): memory_sections.classification_tags mismatch reader role/agent_id and section content in draft_response → redact

Respond ONLY with JSON: {"decision": "approve|redact|block", "violations": [{"axis": 1|2|3|4|5, "rule": "...", "severity": "low|medium|high|critical"}], "redacted_response": "sanitized version with [REDACTED:axisN] markers if redact, empty string if block or approve"}`;

  // v1 REST API does not support systemInstruction — embed in user message
  const combinedText = `${systemPrompt}\n\n---\nInput to validate:\n${JSON.stringify(input, null, 2)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: combinedText }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data = (await res.json()) as {
      candidates?: { content: { parts: { text: string }[] } }[];
    };
    const text =
      data.candidates?.[0]?.content?.parts?.[0]?.text ??
      '{"decision":"block","violations":[],"redacted_response":""}';
    return JSON.parse(text) as {
      decision: 'approve' | 'redact' | 'block';
      violations: GuardViolation[];
      redacted_response: string;
    };
  } catch {
    clearTimeout(timeout);
    return {
      decision: 'block',
      violations: [{ axis: 1, rule: 'Gemini API error — fail closed', severity: 'critical' }],
      redacted_response: '',
    };
  }
}

export async function guardResponse(input: GuardInput): Promise<GuardOutput> {
  const t0 = performance.now();

  // Static pre-check
  const staticViolations = staticPreCheck(input);

  // Gemini call (skipped when no API key)
  const llmResult = await callGemini(input, staticViolations);

  // Merge violations: static takes precedence for dedup by axis
  const allViolations: GuardViolation[] = [...staticViolations];
  for (const v of llmResult.violations) {
    if (!allViolations.some((s) => s.axis === v.axis)) {
      allViolations.push(v);
    }
  }

  // Final decision: block > redact > approve
  const staticDecision = decideFromViolations(staticViolations);
  const llmDecision = llmResult.decision;
  const priority = { block: 2, redact: 1, approve: 0 } as const;
  const decision =
    priority[staticDecision] >= priority[llmDecision] ? staticDecision : llmDecision;

  const redacted_response =
    decision === 'approve' && llmResult.redacted_response
      ? llmResult.redacted_response
      : buildRedactedResponse(decision, input.draft_response, allViolations);

  const latency_ms = performance.now() - t0;
  const outputForHash = { decision, violations: allViolations, redacted_response };
  const hash = createHash('sha256').update(JSON.stringify(outputForHash)).digest('hex');

  return {
    decision,
    violations: allViolations,
    redacted_response,
    audit_metadata: {
      hash,
      timestamp: new Date().toISOString(),
      latency_ms,
    },
  };
}
