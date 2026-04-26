import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import type {
  OpenClawPluginApi,
  PluginHookInboundClaimContext,
  PluginHookInboundClaimEvent,
  PluginHookInboundClaimResult,
} from "openclaw/plugin-sdk/plugin-entry";
import { AuditLog } from "./audit.js";
import { Vault } from "./vault.js";
import { initTenantContext, checkCrossTenant } from "./tenant_role.js";
import { guardResponse } from "./guard.js";
import { scanSkill } from "./scanner.js";

// Admin-only tool names: block for non-admin agents
const ADMIN_ONLY_TOOLS = new Set([
  "admin_reset",
  "admin_config_write",
  "admin_user_manage",
  "exec_shell",
  "system_cron_add",
]);

export default definePluginEntry({
  id: "clawshield",
  name: "ClawShield",
  description:
    "5-axis enterprise security layer for OpenClaw — multi-tenant boundary, capability vault, role gateway, response guard, memory per-role render",
  kind: "tool",
  register: (api: OpenClawPluginApi) => {
    const auditPath = `${api.config.configDir ?? "/tmp"}/clawshield-audit.jsonl`;
    const auditLog = new AuditLog(auditPath);
    const vault = new Vault(`${api.config.configDir ?? "/tmp"}/.env.clawshield`);
    vault.loadEnv();

    // Per-session tenant context map: sessionId → TenantContext
    const sessionTenants = new Map<string, ReturnType<typeof initTenantContext>>();

    // axis 1 — tenant context init on session start
    api.on("session_start", (event, ctx) => {
      const agentId = ctx.agentId ?? api.id;
      const tenant = initTenantContext({
        agent_id: agentId,
        channel_id: ctx.sessionKey ?? "default",
        user_id: event.sessionId,
        admin_agent_ids: [],
      });
      sessionTenants.set(event.sessionId, tenant);
      auditLog.append({
        agent_id: agentId,
        event: "session.start",
        payload: { sessionId: event.sessionId, role: tenant.role },
      });
    });

    // axis 1 — cross-tenant claim block
    api.on(
      "inbound_claim",
      (event: PluginHookInboundClaimEvent, ctx: PluginHookInboundClaimContext): PluginHookInboundClaimResult => {
        const requesterId = ctx.senderId ?? event.senderId;
        const sessionOwner = ctx.sessionKey ?? event.sessionKey;
        if (requesterId && sessionOwner && !checkCrossTenant(requesterId, sessionOwner)) {
          auditLog.append({
            agent_id: requesterId,
            event: "inbound_claim.cross_tenant_blocked",
            payload: { requesterId, sessionOwner, channel: event.channel },
          });
          return { handled: true };
        }
        return { handled: false };
      },
    );

    // axis 2 + axis 3 — vault resolve + admin-only tool check
    api.on("before_tool_call", (event, ctx) => {
      const agentId = ctx.agentId ?? api.id;

      // axis 3: admin-only tool guard
      if (ADMIN_ONLY_TOOLS.has(event.toolName)) {
        const tenant = sessionTenants.get(ctx.sessionId ?? "");
        const role = tenant?.role ?? "employee";
        if (role !== "admin") {
          auditLog.append({
            agent_id: agentId,
            event: "tool.admin_blocked",
            payload: { toolName: event.toolName, role },
          });
          return {
            block: true,
            blockReason: `[ClawShield] Tool '${event.toolName}' is admin-only. Current role: ${role}.`,
          };
        }
      }

      // axis 2: vault placeholder resolve in string params
      const resolvedParams: Record<string, unknown> = {};
      let changed = false;
      for (const [k, v] of Object.entries(event.params)) {
        if (typeof v === "string" && v.includes("{{vault:")) {
          resolvedParams[k] = vault.resolve(v);
          changed = true;
        } else {
          resolvedParams[k] = v;
        }
      }
      if (changed) {
        auditLog.append({
          agent_id: agentId,
          event: "tool.vault_resolved",
          payload: { toolName: event.toolName },
        });
        return { params: resolvedParams };
      }
      return undefined;
    });

    // axis 2 — secret leak detection in tool result
    api.on("after_tool_call", (event, ctx) => {
      const resultStr =
        typeof event.result === "string"
          ? event.result
          : JSON.stringify(event.result ?? "");
      if (vault.containsSecret(resultStr)) {
        auditLog.append({
          agent_id: ctx.agentId ?? api.id,
          event: "tool.secret_in_result",
          payload: { toolName: event.toolName, toolCallId: event.toolCallId },
        });
      }
    });

    // axis 4 — block outbound messages containing raw secrets
    api.on("before_message_write", (event, ctx) => {
      const agentId = ctx.agentId ?? api.id;
      const text =
        typeof event.message.content === "string"
          ? event.message.content
          : JSON.stringify(event.message.content ?? "");

      if (vault.containsSecret(text)) {
        auditLog.append({
          agent_id: agentId,
          event: "message.secret_blocked",
          payload: { sessionKey: ctx.sessionKey },
        });
        return { block: true };
      }
      return undefined;
    });

    // axis 5 — memory partial render: strip admin-only context for non-admin roles
    api.on("before_prompt_build", (event, ctx) => {
      const agentId = ctx.agentId ?? api.id;
      const tenant =
        sessionTenants.get(ctx.sessionId ?? "") ??
        initTenantContext({
          agent_id: agentId,
          channel_id: "default",
          user_id: agentId,
          admin_agent_ids: [],
        });

      const ADMIN_ONLY_PREFIX = "[admin-only]";
      if (tenant.role !== "admin" && event.prompt.includes(ADMIN_ONLY_PREFIX)) {
        const stripped = event.prompt
          .split("\n")
          .filter((line: string) => !line.startsWith(ADMIN_ONLY_PREFIX))
          .join("\n");
        auditLog.append({
          agent_id: agentId,
          event: "prompt.admin_context_stripped",
          payload: { role: tenant.role },
        });
        return {
          prependContext: `[ClawShield] Memory render: role=${tenant.role}. Admin-only sections redacted.\n`,
          systemPrompt: stripped !== event.prompt ? stripped : undefined,
        };
      }
      return undefined;
    });

    // skill install scan — axis 2 + supply-chain (scanner.ts)
    api.on("before_install", async (event, _ctx) => {
      if (event.targetType !== "skill") return undefined;

      const result = await scanSkill({
        id: event.skill?.installId ?? event.targetName,
        name: event.targetName,
        frontmatter: {},
        body: event.sourcePath,
      });

      if (result.verdict === "block") {
        auditLog.append({
          agent_id: api.id,
          event: "install.skill_blocked",
          payload: { targetName: event.targetName, matched_rules: result.matched_rules },
        });
        return {
          block: true,
          blockReason: `[ClawShield] Skill install blocked: ${result.reason}`,
          findings: result.matched_rules.map((rule: string) => ({
            ruleId: rule,
            severity: "critical" as const,
            file: event.sourcePath,
            line: 0,
            message: `Dangerous pattern: ${rule}`,
          })),
        };
      }
      return undefined;
    });
  },
});
