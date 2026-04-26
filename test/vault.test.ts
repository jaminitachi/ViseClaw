import { describe, expect, it } from 'vitest';
import { Vault } from '../src/vault.js';

describe('Vault', () => {
  it('loadEnv populates internal store from env file', () => {
    const vault = new Vault('/dev/null');
    vault.loadEnv();
  });

  it('placeholder returns vault template string {{vault:KEY}} for given key', () => {
    const vault = new Vault('/dev/null');
    const result = vault.placeholder('MY_KEY');
    expect(result).toBe('{{vault:MY_KEY}}');
  });

  it('resolve replaces vault template with actual stored value', () => {
    const vault = new Vault('/dev/null');
    const result = vault.resolve('{{vault:MY_KEY}}');
    expect(result).toBe('my-actual-value');
  });

  it('containsSecret returns true when text contains a secret token pattern', () => {
    const vault = new Vault('/dev/null');
    const result = vault.containsSecret('token=sk-abc123xyz');
    expect(result).toBe(true);
  });
});
