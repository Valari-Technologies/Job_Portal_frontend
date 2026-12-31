import { Edit2, Trash2, Wrench, GitMerge, Power } from 'lucide-react';
import TableActionMenu from '../../shared/TableActionMenu';
import { onActivateKey } from '../../../utils/a11y';

function ActionMenu({ item, onEdit, onDelete, onMerge, onToggleStatus }) {
  return (
    <TableActionMenu
      items={[
        {
          label: 'Edit',
          icon: <Edit2 className="h-3.5 w-3.5 text-slate-400" />,
          onClick: () => onEdit && onEdit(item),
        },
        {
          label: 'Merge into...',
          icon: <GitMerge className="h-3.5 w-3.5 text-slate-400" />,
          onClick: () => onMerge && onMerge(item),
        },
        {
          label: item.is_active ? 'Deactivate' : 'Activate',
          icon: <Power className="h-3.5 w-3.5 text-slate-400" />,
          onClick: () => onToggleStatus && onToggleStatus(item),
        },
        {
          label: 'Delete',
          icon: <Trash2 className="h-3.5 w-3.5 text-rose-500" />,
          className:
            'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer',
          onClick: () => onDelete && onDelete(item),
        },
      ]}
    />
  );
}

export default function SkillsTable({ 
  skills = [], 
  selectedSkill, 
  onSelectSkill,
  onEditSkill,
  onToggleStatus,
  onMergeSkill,
  onDeleteSkill,
  loading = false,
  error = null,
  onRetry = null,
  isFiltered = false
}) {
  if (loading) {
    return (
      <div className="w-full bg-white rounded-2xl border border-slate-150 p-12 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-teal-600 border-t-transparent mb-3"></div>
        <p className="text-sm font-bold text-slate-500">Loading skills catalog...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full bg-white rounded-2xl border border-rose-150 p-8 text-center space-y-4">
        <div className="h-12 w-12 mx-auto flex items-center justify-center rounded-xl bg-rose-50 text-rose-500">
          <Wrench className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-extrabold text-slate-800">Failed to load skills</h3>
          <p className="text-sm font-bold text-slate-500">{error}</p>
        </div>
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
      <div className="w-full overflow-x-auto no-scrollbar">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-black text-slate-500 uppercase tracking-wider">
              <th className="px-5 py-3 w-[28%]">Skill</th>
              <th className="px-4 py-3 w-[24%]">Job Category</th>
              <th className="px-4 py-3 w-[14%]">Status</th>
              <th className="px-4 py-3 w-[20%]">Used by</th>
              <th className="px-5 py-3 text-right w-[14%]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {skills.length === 0 ? (
              <tr>
                <td colSpan="5" className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center justify-center space-y-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 border border-slate-200 text-slate-400">
                      <Wrench className="h-6 w-6" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base font-extrabold text-slate-800">
                        {isFiltered ? 'No matching skills found' : 'No skills configured yet'}
                      </h3>
                      <p className="text-sm font-bold text-slate-500 max-w-md mx-auto leading-normal">
                        {isFiltered 
                          ? 'Try adjusting your search query, status filter, or category filter.'
                          : 'Skills will appear here after you add skills connected to job categories.'}
                      </p>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              skills.map((s) => (
                <tr tabIndex={0} onKeyDown={onActivateKey} 
                  key={s.id} 
                  onClick={() => onSelectSkill && onSelectSkill(s)}
                  className={`cursor-pointer transition-colors hover:bg-slate-50/60 ${selectedSkill?.id === s.id ? 'bg-teal-50/30' : ''}`}
                >
                  <td className="px-5 py-3 font-extrabold text-slate-850 text-sm truncate">{s.name}</td>
                  <td className="px-4 py-3 text-xs font-bold text-slate-600">
                    {s.category_name ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-slate-700 font-bold max-w-full truncate">
                        <span className="truncate">{s.category_name}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-amber-700 font-semibold border border-amber-100">
                        Uncategorized
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold">
                    {s.is_active ? (
                      <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700 border border-emerald-100">Active</span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-slate-500 border border-slate-200">Inactive</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold text-slate-600">
                    {s.jobs_count || 0} {s.jobs_count === 1 ? 'job' : 'jobs'} · {s.candidates_count || 0} {s.candidates_count === 1 ? 'candidate' : 'candidates'}
                  </td>
                  <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <ActionMenu 
                      item={s}
                      onEdit={onEditSkill}
                      onMerge={onMergeSkill}
                      onToggleStatus={onToggleStatus}
                      onDelete={onDeleteSkill}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}



