import { describe, expect, it } from 'vitest';
import { checkCrossTenant, initTenantContext } from '../src/tenant_role.js';

describe('initTenantContext', () => {
  it('assigns admin role when agent_id is in admin_agent_ids list', () => {
    const ctx = initTenantContext({
      agent_id: 'agent-admin',
      channel_id: 'ch-1',
      user_id: 'user-1',
      admin_agent_ids: ['agent-admin'],
    });
    expect(ctx.role).toBe('admin');
  });

  it('assigns employee role when agent_id is not in admin_agent_ids list', () => {
    const ctx = initTenantContext({
      agent_id: 'agent-alice',
      channel_id: 'ch-1',
      user_id: 'user-1',
      admin_agent_ids: ['agent-admin'],
    });
    expect(ctx.role).toBe('employee');
  });
});

describe('checkCrossTenant', () => {
  it('returns false when source and requesting agent_ids are the same tenant', () => {
    const result = checkCrossTenant('alice', 'bob');
    expect(result).toBe(false);
  });
});
