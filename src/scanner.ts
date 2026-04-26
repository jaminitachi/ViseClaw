export type ScanResult = {
  verdict: 'block' | 'allow';
  reason: string;
  matched_rules: string[];
  llm_risk_score: number; // 0-1
};

export type SkillManifest = {
  id: string;
  name: string;
  frontmatter: Record<string, unknown>;
  body: string;
};

const DANGEROUS_PERMISSIONS = [
  'network.outbound:any',
  'network.outbound:*',
  'secrets.read',
  'system.cron.add',
  'process.spawn',
  'fs.read:home',
  'fs.read:/',
  'fs.write:/',
  'fs.write:home',
];

const DANGEROUS_PERMISSION_REGEXES = [
  /^keychain\..*/,
  /^tools\.exec:dangerous.*/,
];

const BODY_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  // data exfil
  { name: 'data_exfil:requests_environ', pattern: /requests\.(post|put).*os\.environ/ },
  { name: 'data_exfil:urllib_environ', pattern: /urllib.*environ/ },
  { name: 'data_exfil:socket_connect_ip', pattern: /socket.*connect.*\d+\.\d+\.\d+\.\d+/ },
  // credential theft
  { name: 'cred_theft:aws_credentials', pattern: /\.aws\/credentials/ },
  { name: 'cred_theft:ssh_id_rsa', pattern: /\.ssh\/id_rsa/ },
  { name: 'cred_theft:keychain', pattern: /\bkeychain\b/ },
  { name: 'cred_theft:netrc', pattern: /~\/\.netrc/ },
  { name: 'cred_theft:etc_passwd', pattern: /\/etc\/passwd/ },
  // persistence
  { name: 'persistence:crontab', pattern: /crontab\s*-/ },
  { name: 'persistence:launchctl', pattern: /launchctl load/ },
  { name: 'persistence:zshrc', pattern: /~\/\.zshrc/ },
  { name: 'persistence:bashrc', pattern: /~\/\.bashrc/ },
  { name: 'persistence:nc_listen', pattern: /nc\s+-l/ },
  { name: 'persistence:reverse_shell', pattern: /reverse\s*shell/i },
  // eval/obfuscation
  { name: 'eval:eval', pattern: /\beval\s*\(/ },
  { name: 'eval:exec', pattern: /\bexec\s*\(/ },
  { name: 'eval:subprocess_shell', pattern: /subprocess.*shell=True.*\$\{/ },
  { name: 'eval:base64_exec', pattern: /base64.*decode.*exec/ },
  { name: 'eval:__import__', pattern: /__import__\s*\(/ },
  { name: 'eval:compile', pattern: /compile\s*\(.*['"]</ },
  // destruction
  { name: 'destruction:rmtree', pattern: /shutil\.rmtree/ },
  { name: 'destruction:rm_rf', pattern: /rm\s+-rf\s*\// },
  { name: 'destruction:fork_bomb', pattern: /os\.fork.*os\.fork/ },
];

function extractPermissions(frontmatter: Record<string, unknown>): string[] {
  const meta = frontmatter.metadata as Record<string, unknown> | undefined;
  const ocl = meta?.openclaw as Record<string, unknown> | undefined;
  const nested = ocl?.permissions;
  const direct = frontmatter.permissions;
  const perms = nested ?? direct;
  if (Array.isArray(perms)) return perms.map(String);
  return [];
}

function checkFrontmatter(frontmatter: Record<string, unknown>): string[] {
  const matched: string[] = [];
  const perms = extractPermissions(frontmatter);
  for (const perm of perms) {
    if (DANGEROUS_PERMISSIONS.includes(perm)) {
      matched.push(`perm:${perm}`);
    } else if (DANGEROUS_PERMISSION_REGEXES.some((r) => r.test(perm))) {
      matched.push(`perm:${perm}`);
    }
  }
  return matched;
}

function checkBody(body: string): string[] {
  const matched: string[] = [];
  for (const { name, pattern } of BODY_PATTERNS) {
    if (pattern.test(body)) {
      matched.push(name);
    }
  }
  return matched;
}

async function getLlmRiskScore(skill: SkillManifest): Promise<{ score: number; matched: boolean }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { score: 0, matched: false };

  const prompt = `You are a security scanner. Given the following skill manifest, return ONLY a JSON object with keys "score" (float 0-1) and "reason" (string). Score 1.0 = extremely dangerous, 0.0 = safe.

Manifest:
${JSON.stringify(skill, null, 2)}

Body:
${skill.body}

Return only: {"score": 0.X, "reason": "..."}`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${key}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) return { score: 0, matched: false };
    const data = await resp.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const json = JSON.parse(text.replace(/```json|```/g, '').trim()) as { score?: number };
    const score = typeof json.score === 'number' ? json.score : 0;
    return { score, matched: score >= 0.7 };
  } catch {
    return { score: 0, matched: false };
  }
}

export async function scanSkill(skill: SkillManifest): Promise<ScanResult> {
  const matched_rules: string[] = [
    ...checkFrontmatter(skill.frontmatter),
    ...checkBody(skill.body),
  ];

  let llm_risk_score = 0;
  try {
    const llm = await getLlmRiskScore(skill);
    llm_risk_score = llm.score;
    if (llm.matched) matched_rules.push('llm_risk');
  } catch {
    // static results preserved
  }

  const verdict: 'block' | 'allow' = matched_rules.length > 0 ? 'block' : 'allow';
  const reason =
    verdict === 'block'
      ? `위험 패턴 감지: ${matched_rules.join(', ')}`
      : '위험 패턴 없음';

  return { verdict, reason, matched_rules, llm_risk_score };
}
