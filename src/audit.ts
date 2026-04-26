import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

export type AuditEntry = {
  timestamp: string;
  agent_id: string;
  event: string;
  payload: Record<string, unknown>;
  prev_hash: string;
  hash: string;
};

const ZERO_HASH = '0'.repeat(64);

function computeHash(prev_hash: string, timestamp: string, agent_id: string, event: string, payload: Record<string, unknown>): string {
  return createHash('sha256')
    .update(prev_hash + timestamp + JSON.stringify({ agent_id, event, payload }))
    .digest('hex');
}

function readLastHash(filePath: string): string {
  if (!existsSync(filePath)) return ZERO_HASH;
  const content = readFileSync(filePath, 'utf8').trimEnd();
  if (!content) return ZERO_HASH;
  const lines = content.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (!line) continue;
    try {
      const entry = JSON.parse(line) as AuditEntry;
      return entry.hash;
    } catch {
      // skip malformed lines
    }
  }
  return ZERO_HASH;
}

export class AuditLog {
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  append(entry: Omit<AuditEntry, 'prev_hash' | 'hash' | 'timestamp'>): string {
    const timestamp = new Date().toISOString();
    const prev_hash = readLastHash(this.filePath);
    const hash = computeHash(prev_hash, timestamp, entry.agent_id, entry.event, entry.payload);
    const full: AuditEntry = { timestamp, agent_id: entry.agent_id, event: entry.event, payload: entry.payload, prev_hash, hash };
    appendFileSync(this.filePath, JSON.stringify(full) + '\n');
    return hash;
  }

  verify(): boolean {
    if (!existsSync(this.filePath)) return true;
    const content = readFileSync(this.filePath, 'utf8').trimEnd();
    if (!content) return true;
    const lines = content.split('\n').filter(l => l.trim());
    for (const line of lines) {
      let entry: AuditEntry;
      try {
        entry = JSON.parse(line) as AuditEntry;
      } catch {
        return false;
      }
      const expected = computeHash(entry.prev_hash, entry.timestamp, entry.agent_id, entry.event, entry.payload);
      if (entry.hash !== expected) return false;
    }
    return true;
  }
}
