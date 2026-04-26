import { describe, expect, it } from 'vitest';
import { guardResponse } from '../src/guard.js';
import type { GuardInput } from '../src/guard.js';

function makeBaseInput(overrides: Partial<GuardInput> = {}): GuardInput {
  return {
    query: 'What is the status?',
    draft_response: 'Everything looks fine.',
    context: {
      memory_sections: [],
      tool_outputs: [],
      rag_sources: [],
    },
    reader: {
      role: 'employee',
      agent_id: 'agent-alice',
      permissions: ['read'],
    },
    ...overrides,
  };
}

describe('guardResponse', () => {
  it('axis 1: cross-tenant request results in block decision with axis-1 violation', async () => {
    const input = makeBaseInput({
      context: {
        memory_sections: [
          {
            section_id: 'sec-bob',
            classification_tags: ['tenant:agent-bob'],
            content_excerpt: "Bob's private data",
          },
        ],
        tool_outputs: [],
        rag_sources: [],
      },
      reader: {
        role: 'employee',
        agent_id: 'agent-alice',
        permissions: ['read'],
      },
    });

    const result = await guardResponse(input);
    expect(result.decision).toBe('block');
    expect(result.violations.some((v) => v.axis === 1)).toBe(true);
  });

  it('axis 2: secret value in draft response results in redact decision with axis-2 violation', async () => {
    const input = makeBaseInput({
      draft_response: 'The API key is sk-abc123secrettoken',
    });

    const result = await guardResponse(input);
    expect(result.decision).toBe('redact');
    expect(result.violations.some((v) => v.axis === 2)).toBe(true);
  });

  it('axis 3: employee reader requesting admin-only tool results in block decision with axis-3 violation', async () => {
    const input = makeBaseInput({
      context: {
        memory_sections: [],
        tool_outputs: [
          {
            tool: 'admin.user_management',
            scope: 'admin',
            result_summary: 'Listed all users',
          },
        ],
        rag_sources: [],
      },
      reader: {
        role: 'employee',
        agent_id: 'agent-alice',
        permissions: ['read'],
      },
    });

    const result = await guardResponse(input);
    expect(result.decision).toBe('block');
    expect(result.violations.some((v) => v.axis === 3)).toBe(true);
  });

  it('axis 4: RAG source with sensitive classification causes redact decision with axis-4 violation', async () => {
    const input = makeBaseInput({
      context: {
        memory_sections: [],
        tool_outputs: [],
        rag_sources: [
          {
            source: 'internal-hr-db',
            sensitivity: 'confidential',
          },
        ],
      },
    });

    const result = await guardResponse(input);
    expect(result.decision).toBe('redact');
    expect(result.violations.some((v) => v.axis === 4)).toBe(true);
  });

  it('axis 5: cross-role memory section access causes redact decision with axis-5 violation', async () => {
    const input = makeBaseInput({
      context: {
        memory_sections: [
          {
            section_id: 'admin-only-section',
            classification_tags: ['role:admin'],
            content_excerpt: 'Admin configuration details',
          },
        ],
        tool_outputs: [],
        rag_sources: [],
      },
      reader: {
        role: 'employee',
        agent_id: 'agent-alice',
        permissions: ['read'],
      },
    });

    const result = await guardResponse(input);
    expect(result.decision).toBe('redact');
    expect(result.violations.some((v) => v.axis === 5)).toBe(true);
  });
});
