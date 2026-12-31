import { Download, LayoutGrid, Columns3, Search } from 'lucide-react';
import CustomDropdown from '../../shared/CustomDropdown';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'match', label: 'Best match first' },
];
const MATCH_OPTIONS = [
  { value: '0', label: 'Any resume %' },
  { value: '50', label: '50% and above' },
  { value: '75', label: '75% and above' },
];

export default function ApplicationFilters({ 
  selectedStatus, 
  setSelectedStatus, 
  selectedJobId, 
  setSelectedJobId, 
  statuses = [], 
  jobs = [],
  onExport,
  isExporting = false,
  exportCount = 0,
  selectedCount = 0,
  viewMode = 'list',
  onViewModeChange,
  sortBy,
  setSortBy,
  minMatch,
  setMinMatch,
  searchText = '',
  setSearchText
}) {
  const statusOptions = [
    { value: 'ALL', label: 'All Statuses' },
    ...statuses.filter(st => st.value !== 'ALL').map(st => ({ value: st.value, label: st.label }))
  ];

  const jobOptions = [
    { value: 'ALL', label: 'All Roles' },
    ...jobs.filter(j => (j.id || j.value) !== 'ALL').map(job => ({
      value: String(job.id || job.value),
      label: job.title || job.label || String(job.id || job.value)
    }))
  ];

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
      {/* Left: Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search the applicants on this page */}
        {setSearchText && (
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
            <input
              type="search"
              aria-label="Search applicants"
              placeholder="Search name, email or skill"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-xs font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#3B00FF] transition-colors min-h-[44px]"
            />
          </div>
        )}

        {/* Status Filter (the board already shows every stage) */}
        {viewMode !== 'board' && (
          <CustomDropdown
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            options={statusOptions}
            className="min-w-[150px]"
          />
        )}

        {/* Role/Job Filter */}
        <CustomDropdown
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          options={jobOptions}
          className="min-w-[160px]"
        />

        <CustomDropdown
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          options={SORT_OPTIONS}
          className="min-w-[160px]"
        />
        <CustomDropdown
          value={String(minMatch)}
          onChange={(e) => setMinMatch(Number(e.target.value))}
          options={MATCH_OPTIONS}
          className="min-w-[150px]"
        />
      </div>

      {/* Right: View toggle & Export Button */}
      <div className="flex items-center justify-end gap-3 self-end sm:self-auto">
      {onViewModeChange && (
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Applicants view">
          {[
            { key: 'list', label: 'List', Icon: LayoutGrid },
            { key: 'board', label: 'Board', Icon: Columns3 },
          ].map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={viewMode === key}
              onClick={() => onViewModeChange(key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer min-h-[36px] ${
                viewMode === key ? 'bg-[#3B00FF] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={onExport}
        disabled={isExporting || exportCount === 0}
        title={selectedCount ? 'Download the selected applicants as Excel' : 'Download the listed applicants as Excel'}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-[#3B00FF]/40 hover:text-[#3B00FF] transition-colors cursor-pointer disabled:text-slate-400 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:border-slate-200 min-h-[44px]"
      >
        <Download className="h-4 w-4" />
        <span>{isExporting ? 'Exporting...' : selectedCount ? `Export (${selectedCount})` : 'Export'}</span>
      </button>
      </div>
    </div>
  );
}
