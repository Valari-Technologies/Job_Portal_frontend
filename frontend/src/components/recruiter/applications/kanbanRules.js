// Columns and drag rules for the applicants board.

export const BOARD_COLUMNS = [
  { key: 'APPLIED', label: 'Applied', dot: 'bg-blue-500', hint: 'New applicants' },
  { key: 'UNDER_REVIEW', label: 'Under Review', dot: 'bg-amber-500', hint: 'Being reviewed' },
  { key: 'SHORTLISTED', label: 'Shortlisted', dot: 'bg-indigo-500', hint: 'Good fit' },
  { key: 'INTERVIEW', label: 'Interview', dot: 'bg-emerald-500', hint: 'Interview scheduled' },
  { key: 'SELECTED', label: 'Selected', dot: 'bg-emerald-700', hint: 'Hired' },
  { key: 'REJECTED', label: 'Rejected', dot: 'bg-red-500', hint: 'Not moving forward' },
];

// Where a card may be dropped from each column.
// Interview is reached by scheduling an interview, and an interviewed
// candidate can only end up Selected or Rejected.
const ALLOWED_MOVES = {
  APPLIED: ['UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'SELECTED', 'REJECTED'],
  UNDER_REVIEW: ['SHORTLISTED', 'INTERVIEW', 'SELECTED', 'REJECTED'],
  SHORTLISTED: ['UNDER_REVIEW', 'INTERVIEW', 'SELECTED', 'REJECTED'],
  INTERVIEW: ['SELECTED', 'REJECTED'],
  SELECTED: [],
  REJECTED: ['UNDER_REVIEW', 'SHORTLISTED'],
};

// Moves that tell the candidate something final, so they are confirmed first.
export const CONFIRM_MOVES = ['SELECTED', 'REJECTED'];

/** The board column a status belongs to (null = not shown on the board). */
export function boardColumnOf(status) {
  if (status === 'VIEWED') return 'UNDER_REVIEW';
  if (status === 'ACCEPTED') return 'SELECTED';
  return BOARD_COLUMNS.some(col => col.key === status) ? status : null;
}

export function movesFrom(status) {
  const column = boardColumnOf(status);
  // An accepted offer is final.
  if (!column || status === 'ACCEPTED') return [];
  return ALLOWED_MOVES[column] || [];
}

export function canMove(status, target) {
  return movesFrom(status).includes(target);
}

export function columnLabel(key) {
  return BOARD_COLUMNS.find(col => col.key === key)?.label || key;
}
