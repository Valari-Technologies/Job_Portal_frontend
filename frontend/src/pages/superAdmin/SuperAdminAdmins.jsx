import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Plus, UserCheck, AlertCircle, RefreshCw, Eye, CheckCircle2, Ban } from 'lucide-react';
import { fetchAdminsService, updateUserStatusService, updateAdminEmailService } from '../../services/superAdmin/superAdminService';
import SuperAdminPagination from '../../components/superAdmin/common/SuperAdminPagination';
import Avatar from '../../components/shared/Avatar';
import TableActionMenu from '../../components/shared/TableActionMenu';
import AdminSidePanel from '../../components/superAdmin/superAdminAdmins/AdminSidePanel';
import { onActivateKey } from '../../utils/a11y';

function AdminActionMenu({ admin, onViewDetails, onToggleStatus }) {
  const isSuspended = String(admin?.status || admin?.account_status || '').toUpperCase() === 'SUSPENDED';
  const isActive = String(admin?.status || admin?.account_status || 'ACTIVE').toUpperCase() === 'ACTIVE';

  return (
    <TableActionMenu
      items={[
        {
          label: 'View details',
          icon: <Eye className="h-3.5 w-3.5 text-slate-400" />,
          onClick: () => {
            if (onViewDetails) onViewDetails(admin);
          },
        },
        {
          label: isActive ? 'Suspend account' : 'Activate account',
          icon: isActive
            ? <Ban className="h-3.5 w-3.5 text-amber-600" />
            : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />,
          className: isActive
            ? 'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer'
            : 'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer',
          onClick: () => {
            if (onToggleStatus) {
              onToggleStatus(admin, isActive && !isSuspended ? 'SUSPENDED' : 'ACTIVE');
            }
          },
        },
      ]}
    />
  );
}

export default function SuperAdminAdmins({ onToast }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const deepLinkAdminId = searchParams.get('adminId');
  const deepLinkNewEmail = searchParams.get('newEmail') || '';
  const handledDeepLinkRef = useRef('');
  const [searchQuery, setSearchQuery] = useState('');
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);
  const [localToast, setLocalToast] = useState('');

  const showToast = (msg) => {
    if (onToast) {
      onToast(msg);
      return;
    }
    setLocalToast(msg);
    setTimeout(() => setLocalToast(''), 3500);
  };

  // Pagination config: 6 admins per page
  const PAGE_SIZE = 6;
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.max(1, Math.ceil(admins.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedAdmins = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return admins.slice(start, start + PAGE_SIZE);
  }, [admins, safeCurrentPage]);

  const loadAdmins = useCallback((query = '') => {
    setLoading(true);
    setError(null);
    fetchAdminsService(query)
      .then((data) => {
        setAdmins(data);
        setLoading(false);
        if (deepLinkAdminId) {
          const key = `${deepLinkAdminId}|${deepLinkNewEmail}`;
          if (handledDeepLinkRef.current !== key) {
            const target = data.find((a) => String(a.id) === String(deepLinkAdminId));
            if (target) {
              handledDeepLinkRef.current = key;
              setSelectedAdmin(target);
              setPanelOpen(true);
            }
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load admins", err);
        setError("Failed to load administrator accounts. Please ensure backend server is running.");
        setLoading(false);
      });
  }, [deepLinkAdminId, deepLinkNewEmail]);

  useEffect(() => {
    const handler = setTimeout(() => {
      loadAdmins(searchQuery);
    }, 300);

    return () => clearTimeout(handler);
  }, [searchQuery, loadAdmins]);

  const handleUpdateAdminEmail = async (targetAdmin, newEmail) => {
    if (!targetAdmin?.id || !newEmail) return { success: false, message: 'Email is required.' };
    setIsUpdatingEmail(true);
    const res = await updateAdminEmailService(targetAdmin.id, newEmail);
    setIsUpdatingEmail(false);
    if (res.success) {
      const updatedEmail = res.data?.email || newEmail;
      setAdmins((prev) =>
        prev.map((a) => (String(a.id) === String(targetAdmin.id) ? { ...a, email: updatedEmail } : a))
      );
      setSelectedAdmin((prev) =>
        prev && String(prev.id) === String(targetAdmin.id) ? { ...prev, email: updatedEmail } : prev
      );
      showToast(res.data?.message || `Admin email updated to ${updatedEmail}.`);
    }
    return res;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateString;
    }
  };

  const handleViewAdmin = (adm) => {
    setSelectedAdmin(adm);
    setPanelOpen(true);
  };

  const handleUpdateAdminStatus = async (adm, newStatus) => {
    if (!adm || isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    const result = await updateUserStatusService(adm.id, newStatus);
    setIsUpdatingStatus(false);

    if (!result.success) {
      showToast(result.message || 'Failed to update admin status.');
      return;
    }

    const confirmedStatus = String(result.data?.status || newStatus).toUpperCase();
    setAdmins((prev) =>
      prev.map((a) =>
        a.id === adm.id ? { ...a, status: confirmedStatus, account_status: confirmedStatus } : a
      )
    );
    setSelectedAdmin((prev) =>
      prev && prev.id === adm.id
        ? { ...prev, status: confirmedStatus, account_status: confirmedStatus }
        : prev
    );
    const name = adm.name || adm.full_name || adm.email || 'Admin';
    showToast(`Admin ${name} status updated to ${confirmedStatus}.`);
  };

  return (
    <div className="space-y-6 font-sans">
      {localToast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-xl">
          {localToast}
        </div>
      )}
      {/* Header bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">Admins</h1>
        </div>
        <button
          onClick={() => navigate('/super-admin/admins/create')}
          className="w-full sm:w-auto justify-center flex items-center gap-2 rounded-xl bg-teal-600 px-4.5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-teal-600/20 hover:bg-teal-700 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>Create Admin</span>
        </button>
      </div>

      {/* Toolbar controls and searches */}
      <div className="flex items-center max-w-md bg-white rounded-xl border border-slate-150 pl-3.5 pr-2 py-1.5 focus-within:border-teal-500 transition-colors">
        <Search className="h-4.5 w-4.5 text-slate-400 shrink-0" />
        <input 
          type="text"
          id="admins-search-input"
          name="adminsSearch"
          aria-label="Search administrators"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search administrators by name, email, or status..."
          className="w-full bg-transparent border-none text-xs font-bold text-slate-800 placeholder-slate-450 focus:outline-none pl-2.5 py-1.5"
        />
      </div>

      {/* Error Alert with Retry */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4.5 w-4.5 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadAdmins(searchQuery)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-100 text-red-800 font-bold hover:bg-red-200 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Table listing cards */}
      <div className="bg-white rounded-2xl border border-slate-150 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <span className="text-sm font-bold text-slate-450 animate-pulse">Loading admins list...</span>
          </div>
        ) : admins.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-24 px-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-50 border border-slate-100 mb-4">
              <UserCheck className="h-7 w-7 text-slate-400" />
            </div>
            <h3 className="text-base font-black text-slate-800">
              {searchQuery ? "No matching admins found" : "No admins yet"}
            </h3>
            <p className="text-xs font-medium text-slate-450 mt-1 max-w-sm">
              {searchQuery 
                ? "Try searching with a different name or email address."
                : "Admin accounts created by the Super Admin will appear here."
              }
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="px-5 py-3.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">Name</th>
                  <th className="px-4 py-3.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">Email</th>
                  <th className="px-4 py-3.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">Role</th>
                  <th className="px-4 py-3.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">Created Date</th>
                  <th className="px-4 py-3.5 text-[11px] font-black text-slate-400 uppercase tracking-wider">Created By</th>
                  <th className="px-4 py-3.5 text-[11px] font-black text-slate-400 uppercase tracking-wider text-right w-16">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedAdmins.map((adm) => {
                  const displayName = adm.name || adm.full_name || adm.username || 'Admin';
                  const statusVal = adm.status || adm.account_status || 'ACTIVE';
                  const isStatusActive = statusVal.toUpperCase() === 'ACTIVE';
                  const createdByName = adm.created_by?.name || adm.created_by?.email || 'System';

                  return (
                    <tr tabIndex={0} onKeyDown={onActivateKey}
                      key={adm.id || adm.email}
                      onClick={() => handleViewAdmin(adm)}
                      className="hover:bg-slate-50/60 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5 text-xs font-bold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={adm.profile_photo}
                            alt={displayName}
                            fallbackText={displayName.charAt(0).toUpperCase()}
                            imgClassName="h-8 w-8 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                            fallbackClassName="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 font-extrabold text-xs shrink-0"
                          />
                          <span>{displayName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-bold text-slate-500">{adm.email}</td>
                      <td className="px-4 py-3.5 text-xs font-bold text-slate-600">{adm.role || 'ADMIN'}</td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          isStatusActive
                            ? 'border border-green-200 bg-green-50 text-green-700'
                            : statusVal.toUpperCase() === 'SUSPENDED'
                            ? 'border border-rose-200 bg-rose-50 text-rose-700'
                            : 'border border-slate-200 bg-slate-50 text-slate-500'
                        }`}>
                          {statusVal}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-500">{formatDate(adm.created_at)}</td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-500">{createdByName}</td>
                      <td className="px-4 py-2 text-right whitespace-nowrap w-16">
                        <AdminActionMenu
                          admin={adm}
                          onViewDetails={handleViewAdmin}
                          onToggleStatus={handleUpdateAdminStatus}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {admins.length > 0 && (
          <div className="p-3 border-t border-slate-100 bg-slate-50/50">
            <SuperAdminPagination
              currentPage={safeCurrentPage}
              totalItems={admins.length}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
              itemName="admins"
            />
          </div>
        )}
      </div>

      <AdminSidePanel
        key={`${selectedAdmin?.id || 'none'}-${selectedAdmin?.status || ''}-${deepLinkNewEmail}`}
        isOpen={panelOpen}
        onClose={() => setPanelOpen(false)}
        admin={selectedAdmin}
        requestedEmail={selectedAdmin && String(selectedAdmin.id) === String(deepLinkAdminId) ? deepLinkNewEmail : ''}
        onUpdateStatus={handleUpdateAdminStatus}
        onUpdateEmail={handleUpdateAdminEmail}
        isUpdating={isUpdatingStatus}
        isUpdatingEmail={isUpdatingEmail}
      />
    </div>
  );
}
