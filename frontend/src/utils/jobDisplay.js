const given = (value) => value !== undefined && value !== null && value !== '';

export function formatExperience(min, max) {
  if (given(min) && given(max)) {
    if (Number(min) === 0 && Number(max) === 0) return 'Fresher';
    return `${min}–${max} Yrs`;
  }
  if (given(min)) return `${min}+ Yrs`;
  if (given(max)) return `Up to ${max} Yrs`;
  return 'Experience not specified';
}

export function formatSalaryRange(min, max) {
  const money = (value) => `₹${Number(value).toLocaleString('en-IN')}`;
  if (Number(min) && Number(max)) return `${money(min)} - ${money(max)}`;
  if (Number(min) || Number(max)) return money(min || max);
  return 'Salary not disclosed';
}
