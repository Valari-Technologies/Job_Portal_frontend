// The same password rules the server enforces (accounts/validators.py), so a form can tell
// the user what is wrong before anything is sent.
export const PASSWORD_HINT =
  'At least 8 characters, with an uppercase letter, a lowercase letter, a number and a special character (! @ # $ % ^ & * ( ) , . ? " : { } | < >).';

const SPECIAL = /[!@#$%^&*(),.?":{}|<>]/;

// The first thing wrong with a new password, or '' when it meets every rule.
export function getPasswordProblem(password) {
  const value = String(password ?? '');
  if (value.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(value)) return 'Password must contain at least 1 uppercase letter.';
  if (!/[a-z]/.test(value)) return 'Password must contain at least 1 lowercase letter.';
  if (!/[0-9]/.test(value)) return 'Password must contain at least 1 number.';
  if (!SPECIAL.test(value)) return 'Password must contain at least 1 special character, for example ! @ # $ %.';
  return '';
}
