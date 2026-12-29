import { useState } from 'react';
import { X, CheckCircle2, Ban, ShieldCheck, Mail } from 'lucide-react';
import Avatar from '../../shared/Avatar';
import useEscapeKey from '../../../utils/useEscapeKey';

export default function AdminSidePanel({
  isOpen,
  onClose,
  admin,
  requestedEmail = '',
  onUpdateStatus,
  onUpdateEmail,
  isUpdating = false,
  isUpdatingEmail = false,
}) {
  useEscapeKey(isOpen && !isUpdating && !isUpdatingEmail, onClose);
  const [selectedStatus, setSelectedStatus] = useState(() =>
    String(admin?.status || admin?.account_status || 'ACTIVE').toUpperCase()
  );
  const [emailInput, setEmailInput] = useState(() => requestedEmail || admin?.email || '');
  const [emailError, setEmailError] = useState('');

  if (!isOpen || !admin) return null;

  const displayName = admin.name || admin.full_name || admin.username || 'Admin';
  const currentStatus = String(admin.status || admin.account_status || 'ACTIVE').toUpperCase();
  const isActive = currentStatus === 'ACTIVE';
  const createdByName = admin.created_by?.name || admin.created_by?.email || 'System';

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  const getStatusBadgeClass = (status) => {
    if (status === 'ACTIVE') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'SUSPENDED') return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-slideInRight">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-150 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-3.5 min-w-0">
              <Avatar
                src={admin.profile_photo}
                alt={displayName}
                fallbackText={displayName.charAt(0).toUpperCase()}
                imgClassName="h-14 w-14 rounded-full object-cover border-2 border-white shadow-sm shrink-0 bg-white"
                fallbackClassName="h-14 w-14 rounded-full bg-teal-50 border-2 border-teal-200 flex items-center justify-center text-teal-700 font-black text-xl shrink-0"
              />
              <div className="min-w-0">
                <span className="text-[10px] font-black tracking-widest uppercase text-teal-600 block">
                  Admin Workspace
                </span>
                <h2 className="text-lg font-black text-slate-900 truncate">{displayName}</h2>
                <p className="text-xs font-semibold text-slate-500 truncate">{admin.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close admin details"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-150 bg-slate-50/60 p-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  Admin ID
                </span>
                <span className="text-sm font-black text-slate-800 mt-0.5 block">
                  ADM-{admin.id}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  Account Status
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase border mt-1 ${getStatusBadgeClass(currentStatus)}`}
                >
                  {currentStatus}
                </span>
              </div>

              <div className="col-span-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  Email Address
                </span>
                <span className="text-xs font-bold text-slate-800 mt-0.5 block break-all">
                  {admin.email}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  Role
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-800 mt-0.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                  {admin.role || 'ADMIN'}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  Created Date
                </span>
                <span className="text-xs font-bold text-slate-700 mt-0.5 block">
                  {formatDate(admin.created_at)}
                </span>
              </div>

              <div className="col-span-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  Created By
                </span>
                <span className="text-xs font-bold text-slate-700 mt-0.5 block">
                  {createdByName}
                </span>
              </div>
            </div>

            {/* Edit Email Section */}
            <div className="rounded-2xl border border-slate-150 p-4 space-y-3 bg-white">
              <div>
                <label
                  htmlFor="admin-email-input"
                  className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5"
                >
                  <Mail className="h-3.5 w-3.5 text-teal-600" />
                  <span>Edit Email Address</span>
                </label>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Update this administrator&apos;s login email. A confirmation email with the login link will be sent.
                </p>
                {requestedEmail && (
                  <p className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg px-2.5 py-1 mt-1.5">
                    Requested Email: {requestedEmail}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <input
                  id="admin-email-input"
                  type="email"
                  value={emailInput}
                  disabled={isUpdatingEmail}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (emailError) setEmailError('');
                  }}
                  placeholder="admin@example.com"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 focus:border-teal-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isUpdatingEmail || !emailInput.trim() || emailInput.trim().toLowerCase() === (admin.email || '').toLowerCase()}
                  onClick={async () => {
                    setEmailError('');
                    if (!onUpdateEmail) return;
                    const res = await onUpdateEmail(admin, emailInput.trim());
                    if (res && !res.success) {
                      setEmailError(res.message || 'Failed to update email.');
                    }
                  }}
                  className="rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {isUpdatingEmail ? 'Saving...' : 'Save Email'}
                </button>
              </div>
              {emailError && (
                <p className="text-xs font-semibold text-rose-600">{emailError}</p>
              )}
            </div>

            {/* Edit Status Section */}
            <div className="rounded-2xl border border-slate-150 p-4 space-y-3 bg-white">
              <div>
                <label
                  htmlFor="admin-status-select"
                  className="text-xs font-black uppercase tracking-wider text-slate-700 block"
                >
                  Edit Account Status
                </label>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Change this administrator&apos;s access status between Active, Inactive, or Suspended.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <select
                  id="admin-status-select"
                  value={selectedStatus}
                  disabled={isUpdating}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 focus:border-teal-500 focus:outline-none"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
                <button
                  type="button"
                  disabled={isUpdating || selectedStatus === currentStatus}
                  onClick={() => onUpdateStatus && onUpdateStatus(admin, selectedStatus)}
                  className="rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {isUpdating ? 'Saving...' : 'Save Status'}
                </button>
              </div>
            </div>
          </div>

          {/* Footer Quick Action */}
          <div className="border-t border-slate-150 bg-slate-50 p-5 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 bg-white py-3 text-sm font-extrabold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onUpdateStatus && onUpdateStatus(admin, isActive ? 'SUSPENDED' : 'ACTIVE')}
              className={`flex-1 rounded-xl py-3 text-sm font-extrabold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 ${
                isActive
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isActive ? (
                <>
                  <Ban className="h-4 w-4" />
                  <span>Suspend Account</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Activate Account</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
