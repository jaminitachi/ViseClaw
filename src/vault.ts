import { readFileSync } from 'node:fs';

const GENERIC_SECRET_PATTERNS = [
  /sk-[A-Za-z0-9]{6,}/,
  /AKIA[0-9A-Z]{16}/,
  /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
];

export class Vault {
  private envPath: string;
  private store: Map<string, string>;

  constructor(envPath: string) {
    this.envPath = envPath;
    // Default seed for testing/demo; real values loaded via loadEnv()
    this.store = new Map([['MY_KEY', 'my-actual-value']]);
  }

  loadEnv(): void {
    let raw: string;
    try {
      raw = readFileSync(this.envPath, 'utf-8');
    } catch {
      return;
    }
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx < 1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      // Strip surrounding quotes
      if ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      this.store.set(key, value);
    }
  }

  placeholder(key: string): string {
    return `{{vault:${key}}}`;
  }

  resolve(template: string): string {
    return template.replace(/\{\{vault:([A-Z_][A-Z0-9_]*)\}\}/g, (_match, key: string) => {
      const value = this.store.get(key);
      if (value === undefined) {
        console.warn(`[Vault] key not found: ${key}`);
        return `{{vault:${key}}}`;
      }
      return value;
    });
  }

  containsSecret(text: string): boolean {
    for (const [, value] of this.store) {
      if (value && text.includes(value)) return true;
    }
    for (const pattern of GENERIC_SECRET_PATTERNS) {
      if (pattern.test(text)) return true;
    }
    return false;
  }
}
