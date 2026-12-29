// Shared form checks. Each returns an error message, or '' when the value is fine.

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getEmailProblem(value) {
  const v = (value || '').trim();
  if (!v) return 'Email is required.';
  return EMAIL_REGEX.test(v) ? '' : 'Enter a valid email address.';
}

// Mobile number typed without country code: exactly 10 digits.
export function getMobileProblem(value, { required = true } = {}) {
  const v = (value || '').replace(/[\s-]/g, '');
  if (!v) return required ? 'Mobile number is required.' : '';
  return /^\d{10}$/.test(v) ? '' : 'Enter a valid 10-digit mobile number.';
}

// Company / landline numbers: 7 to 15 digits (spaces, dashes and a leading + are allowed).
export function getPhoneProblem(value, { required = true } = {}) {
  const v = (value || '').trim();
  if (!v) return required ? 'Phone number is required.' : '';
  if (!/^\+?[\d\s-]+$/.test(v)) return 'Phone number can only have digits.';
  const digits = v.replace(/\D/g, '').length;
  return digits >= 7 && digits <= 15 ? '' : 'Enter a valid phone number.';
}

export function getWebsiteProblem(value) {
  const v = (value || '').trim();
  if (!v) return '';
  return /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(:\d+)?(\/\S*)?$/i.test(v) ? '' : 'Enter a valid website URL.';
}
