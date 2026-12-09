// Merge the guard hook into .claude/settings.json without touching anything else in it.
import { HOOK_COMMAND, HOOK_MATCHER } from "./catalog.mjs";

// Returns { text, changed } or throws when the existing file is not valid JSON
// (it is never overwritten in that case).
export function mergeSettings(existingText) {
  let settings = {};
  if (existingText !== null && existingText.trim() !== "") {
    try {
      settings = JSON.parse(existingText);
    } catch (e) {
      throw new Error(`.claude/settings.json is not valid JSON (${e.message}); fix it, then run init again.`);
    }
    if (typeof settings !== "object" || settings === null || Array.isArray(settings)) {
      throw new Error(".claude/settings.json is not a JSON object; fix it, then run init again.");
    }
  }
  const hooks = (settings.hooks ??= {});
  const pre = (hooks.PreToolUse ??= []);
  if (!Array.isArray(pre)) throw new Error(".claude/settings.json: hooks.PreToolUse is not an array.");
  const present = pre.some((group) => (group?.hooks ?? []).some((h) => h?.command === HOOK_COMMAND));
  
  if (present) return { text: existingText, changed: false };
  pre.push({ matcher: HOOK_MATCHER, hooks: [{ type: "command", command: HOOK_COMMAND, timeout: 10 }] });
  return { text: JSON.stringify(settings, null, 2) + "\n", changed: true };
}
