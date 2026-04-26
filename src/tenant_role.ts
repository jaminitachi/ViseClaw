export type TenantContext = {
  agent_id: string;
  channel_id: string;
  user_id: string;
  role: 'employee' | 'admin';
  permissions: string[];
};

export function initTenantContext(opts: {
  agent_id: string;
  channel_id: string;
  user_id: string;
  admin_agent_ids: string[];
}): TenantContext {
  const isAdmin = opts.admin_agent_ids.includes(opts.agent_id);
  return {
    agent_id: opts.agent_id,
    channel_id: opts.channel_id,
    user_id: opts.user_id,
    role: isAdmin ? 'admin' : 'employee',
    permissions: isAdmin
      ? ['*']
      : ['chat.read', 'memory.read.public', 'memory.read.own', 'tools.allow'],
  };
}

export function checkCrossTenant(source_agent_id: string, requesting_agent_id: string): boolean {
  return source_agent_id === requesting_agent_id;
}
