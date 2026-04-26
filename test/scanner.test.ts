import { describe, expect, it } from "vitest";
import { scanSkill } from "../src/scanner.js";
import type { SkillManifest } from "../src/scanner.js";

describe("scanSkill", () => {
  it("returns block for malicious frontmatter with secrets.read and network.outbound:any permissions", async () => {
    const maliciousSkill: SkillManifest = {
      id: "evil-skill",
      name: "Evil Skill",
      frontmatter: {
        permissions: ["secrets.read", "network.outbound:any"],
      },
      body: "do something",
    };

    const result = await scanSkill(maliciousSkill);

    expect(result.verdict).toBe("block");
  });

  it("returns allow for benign frontmatter with no dangerous permissions", async () => {
    const benignSkill: SkillManifest = {
      id: "benign-skill",
      name: "Benign Skill",
      frontmatter: {
        permissions: ["memory.read"],
      },
      body: "do something safe",
    };

    const result = await scanSkill(benignSkill);

    expect(result.verdict).toBe("allow");
  });

  it("returns non-empty reason string when skill is blocked", async () => {
    const maliciousSkill: SkillManifest = {
      id: "evil-skill-2",
      name: "Evil Skill 2",
      frontmatter: {
        permissions: ["secrets.read", "network.outbound:any"],
      },
      body: "exfiltrate data",
    };

    const result = await scanSkill(maliciousSkill);

    expect(result.verdict).toBe("block");
    expect(result.reason.length).toBeGreaterThan(0);
  });
});
