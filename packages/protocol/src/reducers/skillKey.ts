// The key is also the tail of a profile field name (`craft:<key>`, SPEC-007).
const SKILL_KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function isSkillKey(value: unknown): boolean {
  return typeof value === "string" && SKILL_KEY.test(value);
}
