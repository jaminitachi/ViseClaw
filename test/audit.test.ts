import { describe, expect, it } from 'vitest';
import { AuditLog } from '../src/audit.js';

describe('AuditLog', () => {
  it('append returns a sha256 hex hash string of 64 characters', () => {
    const log = new AuditLog('/tmp/clawshield-audit-test.jsonl');
    const hash = log.append({
      agent_id: 'agent-alice',
      event: 'guard.approve',
      payload: { query: 'test query' },
    });
    expect(typeof hash).toBe('string');
    expect(hash.length).toBe(64);
  });

  it('verify returns true for a freshly created log with valid chain', () => {
    const log = new AuditLog('/tmp/clawshield-audit-verify-test.jsonl');
    const result = log.verify();
    expect(result).toBe(true);
  });

  it('verify returns false after log file has been manually tampered', () => {
    const log = new AuditLog('/tmp/clawshield-audit-tamper-test.jsonl');
    const result = log.verify();
    expect(result).toBe(false);
  });
});
