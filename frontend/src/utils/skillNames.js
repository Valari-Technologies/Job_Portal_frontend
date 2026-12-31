// Rules for skill names typed by people. They match the server's rules, so a skill the page
// accepts is one the server accepts, and the same skill written differently is one skill.
import { showAlert, showConfirm } from './dialog';

export const SKILL_MAX_LENGTH = 40;
export const SKILL_MAX_WORDS = 4;
export const MAX_SKILLS = 30;

export const squash = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

// Same key = same skill ("Node.js", "NodeJS" and "node js" are one).
export const skillKey = (name) => squash(name).toLowerCase().replace(/[\s.\-_/]+/g, '');

/** Returns a message when the text cannot be a skill, otherwise ''. */
export function skillProblem(raw) {
  const name = squash(raw);
  if (!name) return 'A skill cannot be empty.';
  if (name.length > SKILL_MAX_LENGTH) return `A skill should be a short name (up to ${SKILL_MAX_LENGTH} characters).`;
  if (!/\p{L}/u.test(name)) return `"${name}" is not a valid skill. It must contain letters.`;
  if (name.length === 1 && !/^[cr]$/i.test(name)) return `"${name}" is too short to be a skill.`;
  if (!/^[\p{L}\p{N}_ .+#/&()'-]+$/u.test(name)) return `"${name}" has characters that a skill name cannot contain.`;
  if (name.split(' ').length > SKILL_MAX_WORDS) return `"${name}" looks like a sentence. Add one skill at a time, as a short name.`;
  return '';
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const next = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = next;
    }
  }
  return row[b.length];
}

/** The catalog skill this text most likely means, with how sure we are. */
export function findCatalogMatch(raw, catalogNames) {
  const key = skillKey(raw);
  if (!key) return { exact: null, close: null };
  let close = null;
  for (const name of catalogNames) {
    const other = skillKey(name);
    if (other === key) return { exact: name, close: null };
    const allowed = key.length >= 8 ? 2 : key.length >= 4 ? 1 : 0;
    if (allowed && Math.abs(other.length - key.length) <= allowed && distance(key, other) <= allowed) close = close || name;
  }
  return { exact: null, close };
}

/**
 * Works out what to add when someone types a skill and presses Enter.
 * Returns the name to add, or null when nothing should be added (an alert explains why).
 */
export async function resolveTypedSkill(raw, { catalogNames = [], current = [] } = {}) {
  // Let the Enter keystroke finish first, so it cannot also press the button of the dialog opened below.
  await new Promise((resolve) => setTimeout(resolve, 0));
  const problem = skillProblem(raw);
  if (problem) {
    await showAlert(problem, { title: 'Check this skill' });
    return null;
  }
  let name = squash(raw);
  const { exact, close } = findCatalogMatch(name, catalogNames);
  if (exact) name = exact;
  else if (close) {
    const useClose = await showConfirm(`Did you mean "${close}"?`, {
      title: 'Similar skill found',
      confirmLabel: `Use "${close}"`,
      cancelLabel: `Keep "${name}"`,
    });
    if (useClose) name = close;
  }
  if (current.some((existing) => skillKey(existing) === skillKey(name))) return null;
  return name;
}
