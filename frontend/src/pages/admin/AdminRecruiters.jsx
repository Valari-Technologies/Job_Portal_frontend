import usePageLoad, { assertLoaded } from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit, X, Upload, CheckCircle2, RefreshCw, Trash2 } from 'lucide-react';
import {
  getAdminRecruiters,
  updateAdminRecruiter,
  requestRecruiterDeletion,
  cancelRecruiterDeletion,
} from '../../services/admin/adminRecruitersService';

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) resolve(null);
    if (typeof file === 'string') resolve(file);
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export default function AdminRecruiters() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('all');

  // Edit Modal State
  const [editingRecruiter, setEditingRecruiter] = useState(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    company_name: '',
    designation: '',
    industry: '',
    status: 'ACTIVE',
    company_logo: null
  });
  const [editLogoPreview, setEditLogoPreview] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState(null);
  const [editSuccess, setEditSuccess] = useState(null);

  // Delete request (needs Super Admin approval)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isSendingDelete, setIsSendingDelete] = useState(false);
  const [pageMessage, setPageMessage] = useState(null);

  // Later refreshes are quiet: if one fails, the list already on screen stays.
  const fetchRecruiters = useCallback(() => {
    getAdminRecruiters().then((res) => {
      if (!res?.loadFailed) setData(res);
    });
  }, []);

  const { status, retry } = usePageLoad(async () => {
    setData(assertLoaded(await getAdminRecruiters()));
  });

  useEffect(() => {
    const handleFocus = () => fetchRecruiters();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchRecruiters]);

  useEffect(() => {
    if (!deleteTarget) return undefined;
    const closeOnEscape = (e) => { if (e.key === 'Escape') setDeleteTarget(null); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [deleteTarget]);

  const openDeleteRequest = (rec) => {
    setDeleteTarget(rec);
    setDeleteReason('');
    setDeleteError('');
    setPageMessage(null);
  };

  const handleSendDeleteRequest = async (e) => {
    e.preventDefault();
    if (!deleteTarget || isSendingDelete) return;
    if (!deleteReason.trim()) return setDeleteError('Please say why this recruiter should be deleted.');
    setIsSendingDelete(true);
    const res = await requestRecruiterDeletion(deleteTarget.id, deleteReason.trim());
    setIsSendingDelete(false);
    if (!res.success) return setDeleteError(res.message);
    setPageMessage({ ok: true, text: `Delete request for ${deleteTarget.full_name} sent to the Super Admin.` });
    setDeleteTarget(null);
    fetchRecruiters();
  };

  const handleCancelDeleteRequest = async (rec) => {
    setPageMessage(null);
    const res = await cancelRecruiterDeletion(rec.id);
    setPageMessage(res.success
      ? { ok: true, text: `Delete request for ${rec.full_name} cancelled.` }
      : { ok: false, text: res.message });
    fetchRecruiters();
  };

  const handleEditClick = (rec) => {
    setEditingRecruiter(rec);
    setEditForm({
      full_name: rec.full_name || '',
      email: rec.email || '',
      phone_number: rec.phone || rec.raw?.phone_number || '',
      company_name: rec.company_name !== 'N/A' ? rec.company_name : '',
      designation: rec.designation || 'Not specified',
      industry: rec.industry !== 'Human Resources' ? rec.industry : '',
      status: rec.raw?.status || (rec.account_status === 'Active' ? 'ACTIVE' : 'INACTIVE'),
      company_logo: rec.company_logo || rec.profile_photo || null
    });
    setEditLogoPreview(rec.company_logo || rec.profile_photo || null);
    setEditError(null);
    setEditSuccess(null);
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setEditForm(prev => ({ ...prev, company_logo: file }));
      setEditLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingRecruiter) return;
    setIsSaving(true);
    setEditError(null);
    setEditSuccess(null);

    try {
      let logoData = editForm.company_logo;
      if (editForm.company_logo && typeof editForm.company_logo !== 'string') {
        logoData = await fileToDataUrl(editForm.company_logo);
      }

      const payload = {
        full_name: editForm.full_name,
        email: editForm.email,
        phone_number: editForm.phone_number,
        company_name: editForm.company_name,
        designation: editForm.designation,
        industry: editForm.industry,
        status: editForm.status,
        company_logo: logoData,
        profile_photo: logoData
      };

      const res = await updateAdminRecruiter(editingRecruiter.id, payload);
      if (res.success) {
        setEditSuccess("Recruiter updated successfully!");
        fetchRecruiters();
        setTimeout(() => {
          setEditingRecruiter(null);
        }, 1000);
      } else {
        setEditError(res.message || "Failed to update recruiter.");
      }
    } catch {
      setEditError("An error occurred while updating.");
    } finally {
      setIsSaving(false);
    }
  };

  if (status === 'loading') return <PageLoading label="Loading Recruiters..." />;
  if (status === 'error' || !data) return <PageError title="We couldn't load the recruiters" onRetry={retry} />;

  const { status_counts, results } = data;
  const filteredResults = (results || []).filter(rec => {
    if (activeTab === 'all') return true;
    if (activeTab === 'active') return rec.account_status === 'Active';
    if (activeTab === 'inactive') return rec.account_status === 'Inactive';
    if (activeTab === 'suspended') return rec.account_status === 'Suspended';
    return true;
  });
  const hasData = (results && results.length > 0);

  return (
    <div className="space-y-6 md:space-y-8 animate-fadeIn font-sans pb-8">
      
      {/* Page title header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Recruiters</h1>
          <p className="text-sm font-medium text-slate-600 mt-1">Manage recruiter accounts and organization permissions.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchRecruiters}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition-colors cursor-pointer min-h-[44px] shadow-2xs"
          >
            <RefreshCw className="h-4 w-4 text-slate-500" />
            <span>Refresh</span>
          </button>
          <button 
            onClick={() => navigate('/admin/create-recruiter')}
            className="flex items-center gap-2 rounded-xl bg-[#4A1DDF] hover:bg-[#3B15CA] px-4.5 py-2.5 text-sm font-bold text-white transition-colors cursor-pointer min-h-[44px] shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Create Recruiter</span>
          </button>
        </div>
      </div>

      {pageMessage && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-xs font-bold ${pageMessage.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}
        >
          {pageMessage.text}
        </div>
      )}

      {/* Table Panel Card container */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        
        {/* Status Tabs (Pending Activation deleted as requested) */}
        {status_counts && hasData && (
          <div className="border-b border-slate-150 flex items-center overflow-x-auto px-6 py-2.5 gap-6">
            {['all', 'active', 'inactive', 'suspended'].map((tab) => {
              const label = tab === 'all' ? 'All' : tab.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
              const count = status_counts[tab];
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex items-center gap-2 py-2.5 text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                    isActive 
                      ? 'border-[#4A1DDF] text-slate-900 font-bold' 
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{label}</span>
                  {count !== undefined && (
                    <span className="h-5 px-2 min-w-5 flex items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Table Element */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-3.5 text-xs font-bold text-slate-600 tracking-wider">NAME</th>
                <th className="px-6 py-3.5 text-xs font-bold text-slate-600 tracking-wider">COMPANY</th>
                <th className="px-6 py-3.5 text-xs font-bold text-slate-600 tracking-wider">EMAIL</th>
                <th className="px-6 py-3.5 text-xs font-bold text-slate-600 tracking-wider">PHONE</th>
                <th className="px-6 py-3.5 text-xs font-bold text-slate-600 tracking-wider">INDUSTRY</th>
                <th className="px-6 py-3.5 text-xs font-bold text-slate-600 tracking-wider">STATUS</th>
                <th className="px-6 py-3.5 text-xs font-bold text-slate-600 tracking-wider text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredResults.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center">
                    <div className="max-w-md mx-auto space-y-2 px-6">
                      <h4 className="text-lg font-bold text-slate-900">No recruiters found</h4>
                      <p className="text-sm font-medium text-slate-600 leading-relaxed">
                        No employer accounts matching the current status tab.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredResults.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 text-sm font-bold text-slate-900">
                      <div className="flex items-center gap-3">
                        {rec.company_logo || rec.profile_photo ? (
                          <img 
                            src={rec.company_logo || rec.profile_photo} 
                            alt={rec.full_name} 
                            className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-full bg-indigo-100 text-[#4A1DDF] font-extrabold text-sm flex items-center justify-center shrink-0">
                            {(rec.full_name || 'H').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span>{rec.full_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-700">{rec.company_name}</td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-700">{rec.email}</td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-700 whitespace-nowrap">{rec.phone}</td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-700">{rec.industry}</td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-700">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                        rec.account_status === 'Active' 
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : rec.account_status === 'Pending Activation'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : rec.account_status === 'Suspended'
                          ? 'bg-red-50 text-red-800 border border-red-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {rec.account_status}
                      </span>
                      {rec.raw?.deletion_request?.status === 'PENDING' && (
                        <p className="mt-1.5 text-[11px] font-bold text-amber-700">Delete waiting for Super Admin</p>
                      )}
                      {rec.raw?.deletion_request?.status === 'REJECTED' && (
                        <p className="mt-1.5 max-w-[200px] text-[11px] font-bold text-red-700">
                          Delete rejected{rec.raw.deletion_request.note ? `: ${rec.raw.deletion_request.note}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleEditClick(rec)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Edit className="h-3.5 w-3.5 text-slate-500" />
                        <span>Edit</span>
                      </button>
                      {rec.raw?.deletion_request?.status === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => handleCancelDeleteRequest(rec)}
                          className="ml-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5 text-slate-500" />
                          <span>Cancel request</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openDeleteRequest(rec)}
                          className="ml-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-bold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Showing entries count */}
        {filteredResults.length > 0 && (
          <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Showing 1 to {filteredResults.length} of {filteredResults.length} {filteredResults.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>
        )}

      </div>

      {/* Delete request modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setDeleteTarget(null); }}
        >
          <form
            onSubmit={handleSendDeleteRequest}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-request-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4 animate-scaleUp"
          >
            <h3 id="delete-request-title" className="text-lg font-bold text-slate-900">Ask to delete {deleteTarget.full_name}?</h3>
            <p className="text-sm font-medium text-slate-600">
              The Super Admin has to approve this. The recruiter can keep working until then.
            </p>
            {deleteError && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">{deleteError}</div>
            )}
            <div>
              <label htmlFor="delete-reason" className="text-xs font-semibold text-slate-700">Reason</label>
              <textarea
                id="delete-reason"
                rows={3}
                maxLength={500}
                autoFocus
                value={deleteReason}
                onChange={(e) => { setDeleteReason(e.target.value); setDeleteError(''); }}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#4A1DDF]"
              />
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSendingDelete}
                className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-5 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {isSendingDelete ? 'Sending...' : 'Send request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Recruiter Modal */}
      {editingRecruiter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-5 animate-scaleUp">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit Recruiter Account</h3>
              <button 
                onClick={() => setEditingRecruiter(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editSuccess && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{editSuccess}</span>
              </div>
            )}

            {editError && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              
              {/* Profile Photo upload field */}
              <div className="flex items-center gap-4">
                {editLogoPreview ? (
                  <img src={editLogoPreview} alt="Logo" className="h-14 w-14 rounded-full object-cover border border-slate-200" />
                ) : (
                  <div className="h-14 w-14 rounded-full bg-indigo-50 border border-indigo-100 text-[#4A1DDF] font-bold text-lg flex items-center justify-center">
                    {(editForm.full_name || 'H').charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Photo</span>
                    <input type="file" accept="image/*" onChange={handleLogoChange} className="hidden" />
                  </label>
                  <p className="text-[11px] text-slate-400 font-medium mt-1">PNG, JPG up to 5MB</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    value={editForm.full_name}
                    onChange={(e) => setEditForm(prev => ({ ...prev, full_name: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#4A1DDF]"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700">Email Address</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#4A1DDF]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Phone Number</label>
                  <input
                    type="text"
                    value={editForm.phone_number}
                    onChange={(e) => setEditForm(prev => ({ ...prev, phone_number: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#4A1DDF]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700">Company Name</label>
                  <input
                    type="text"
                    value={editForm.company_name}
                    onChange={(e) => setEditForm(prev => ({ ...prev, company_name: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#4A1DDF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Designation</label>
                  <input
                    type="text"
                    value={editForm.designation}
                    onChange={(e) => setEditForm(prev => ({ ...prev, designation: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#4A1DDF]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700">Status</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#4A1DDF]"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setEditingRecruiter(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-[#4A1DDF] hover:bg-[#3B15CA] text-white px-5 py-2 text-xs font-bold disabled:opacity-50"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
