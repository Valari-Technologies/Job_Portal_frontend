import { Eye, Trash2 } from 'lucide-react';
import Avatar from '../../shared/Avatar';
import TableActionMenu from '../../shared/TableActionMenu';
import { onActivateKey } from '../../../utils/a11y';

function EmployerActionMenu({ employer, onSelectEmployer, onDeleteEmployer }) {
  return (
    <TableActionMenu
      items={[
        {
          label: 'View details',
          icon: <Eye className="h-3.5 w-3.5 text-slate-400" />,
          onClick: () => {
            if (onSelectEmployer) onSelectEmployer(employer);
          },
        },
        {
          label: 'Delete',
          icon: <Trash2 className="h-3.5 w-3.5 text-rose-500" />,
          className:
            'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer',
          onClick: () => {
            if (onDeleteEmployer) onDeleteEmployer(employer);
          },
        },
      ]}
    />
  );
}

function normalizeTrustLevel(level) {
  const raw = String(level || '').trim().toUpperCase();
  if (!raw || raw === 'LOW') return 'NEW';
  if (raw === 'MEDIUM') return 'BASIC';
  if (raw === 'HIGH') return 'TRUSTED';
  return raw;
}

function getEmployerState(emp) {
  if (emp.location?.state) return emp.location.state;
  if (emp.location?.full_path) return emp.location.full_path.split('->')[0].trim();
  if (emp.company_address) {
    const addr = emp.company_address.trim();
    if (addr.includes('->')) return addr.split('->')[0].trim();
    if (addr.includes(',')) {
      const parts = addr.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length > 0) return parts[parts.length - 1];
    }
    return addr;
  }
  return emp.location?.name || 'All Locations';
}

export default function EmployerTable({ 
  employers = [], 
  onSelectEmployer, 
  selectedEmployer,
  onUpdateTrustLevel,
  onDeleteEmployer
}) {
  if (!employers || employers.length === 0) {
    return (
      <div className="w-full bg-white rounded-2xl border border-slate-150 overflow-hidden shadow-2xs font-sans">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-black text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-4">Employer</th>
                <th className="px-6 py-4">Location</th>
                <th className="px-6 py-4">Verification</th>
                <th className="px-6 py-4">Trust level</th>
                <th className="px-6 py-4">Designation</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan="6" className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center justify-center space-y-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 border border-slate-200 text-slate-400">
                      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v12a2 2 0 00-2 2h10" />
                      </svg>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base font-extrabold text-slate-800">No employers found</h3>
                      <p className="text-sm font-bold text-slate-500 max-w-md mx-auto leading-normal">
                        No employer records match your selected criteria or search.
                      </p>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-150 overflow-hidden shadow-2xs font-sans">
      <div className="overflow-x-auto scroll-smooth">
        <table className="w-full min-w-[600px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-black text-slate-500 uppercase tracking-wider sticky top-0 z-10">
              <th className="px-4 sm:px-5 py-3">Employer</th>
              <th className="px-2.5 sm:px-3 py-3">Location</th>
              <th className="px-2.5 sm:px-3 py-3">Verification</th>
              <th className="px-2.5 sm:px-3 py-3">Trust level</th>
              <th className="px-2.5 sm:px-3 py-3">Designation</th>
              <th className="px-4 sm:px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm font-bold text-slate-800">
            {employers.map((emp) => {
              const normalizedTrust = normalizeTrustLevel(emp.trust_level);
              const isSelected = selectedEmployer && String(selectedEmployer.id) === String(emp.id);
              const locationState = getEmployerState(emp);
              const companyInitial = emp.company_name ? emp.company_name.charAt(0).toUpperCase() : (emp.full_name ? emp.full_name.charAt(0).toUpperCase() : 'E');
              
              return (
                <tr tabIndex={0} onKeyDown={onActivateKey} 
                  key={emp.id} 
                  onClick={() => onSelectEmployer && onSelectEmployer(emp)}
                  className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${
                    isSelected ? 'bg-teal-50/30' : ''
                  }`}
                >
                  <td className="px-4 sm:px-5 py-2.5 sm:py-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={emp.company_logo || emp.profile_photo}
                        alt={emp.company_name || 'Logo'}
                        fallbackText={companyInitial}
                      />
                      <div className="min-w-0">
                        <p className="font-extrabold text-slate-900 leading-snug truncate text-xs sm:text-sm">{emp.company_name || emp.full_name}</p>
                        <p className="text-[11px] text-slate-500 font-medium truncate">{emp.company_email || emp.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-2.5 sm:px-3 py-2.5 sm:py-3 text-xs font-semibold text-slate-600 max-w-[160px] truncate">
                    {locationState}
                  </td>
                  <td className="px-2.5 sm:px-3 py-2.5 sm:py-3">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                      emp.verification_status === 'APPROVED' 
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-700' 
                        : emp.verification_status === 'REJECTED' 
                        ? 'bg-rose-50 border border-rose-200 text-rose-700' 
                        : 'bg-amber-50 border border-amber-200 text-amber-700'
                    }`}>
                      {emp.verification_status || 'PENDING'}
                    </span>
                  </td>
                  <td className="px-2.5 sm:px-3 py-2.5 sm:py-3" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={normalizedTrust}
                      onChange={(e) => onUpdateTrustLevel && onUpdateTrustLevel(emp.id, e.target.value)}
                      className={`text-[10px] font-extrabold rounded-lg px-2 py-1 border transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-500 uppercase ${
                        normalizedTrust === 'TRUSTED'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-black'
                          : normalizedTrust === 'BASIC'
                          ? 'bg-blue-50 border-blue-200 text-blue-700'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                      aria-label="Change Trust Level"
                    >
                      <option value="NEW">NEW</option>
                      <option value="BASIC">BASIC</option>
                      <option value="TRUSTED">TRUSTED</option>
                    </select>
                  </td>
                  <td className="px-2.5 sm:px-3 py-2.5 sm:py-3 text-xs font-medium text-slate-600">
                    {emp.designation || 'Not specified'}
                  </td>
                  <td className="px-4 py-2.5 sm:py-3 text-right whitespace-nowrap w-16">
                    <EmployerActionMenu 
                      employer={emp}
                      onSelectEmployer={onSelectEmployer}
                      onDeleteEmployer={onDeleteEmployer}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
