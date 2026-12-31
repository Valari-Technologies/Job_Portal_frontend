import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, MapPin, Briefcase, GraduationCap, Mail, Phone, FileText, X, Bookmark, Pencil, Trash2, FolderPlus } from 'lucide-react';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import {
  searchCandidates, contactCandidate, fetchTalentPool, createTalentFolder, renameTalentFolder,
  deleteTalentFolder, saveCandidate, unsaveCandidate, fetchJobSuggestions,
} from '../../services/engagementService';
import SavedReplies from '../../components/shared/SavedReplies';
import { getRecruiterJobsData, fetchRecruiterJobsFromApi } from '../../services/recruiter/recruiterJobsService';
import { showConfirm, showPrompt } from '../../utils/dialog';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import useEscapeKey from '../../utils/useEscapeKey';

const FIELD = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:border-[#3B00FF] focus:bg-white focus:outline-none min-h-[38px]';
const EMPTY = { q: '', skills: '', location: '', min_exp: '', max_exp: '', max_salary: '', contacted: false, pool: '' };

// pool is '' (everyone), 'saved', 'unfiled' or a folder id.
const poolParams = (pool) => {
  if (pool === 'saved') return { saved: '1' };
  if (pool) return { folder: pool };
  return {};
};
const inPool = (candidate, pool) => {
  if (!pool) return true;
  if (pool === 'saved') return candidate.saved;
  if (pool === 'unfiled') return candidate.saved && candidate.folder_id == null;
  return candidate.folder_id === Number(pool);
};
const CHIP = 'px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors';

const liveJobs = (data) => (data?.jobs || []).filter((job) => String(job.status).toUpperCase() === 'PUBLISHED');

export default function RecruiterCandidateSearch() {
  const [searchParams] = useSearchParams();
  const urlQ = searchParams.get('q') || '';
  // With ?suggest=<job id> the page lists the best matches for that job instead of a search.
  const suggestId = searchParams.get('suggest') || '';
  return <RecruiterCandidateSearchInner key={`${urlQ}|${suggestId}`} initialQ={urlQ} suggestId={suggestId} />;
}

function RecruiterCandidateSearchInner({ initialQ, suggestId }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, q: initialQ }));
  const [query, setQuery] = useState(() => ({ filters: { ...EMPTY, q: initialQ }, page: 1, run: 0 }));
  const [result, setResult] = useState(null);
  const [jobs, setJobs] = useState(() => liveJobs(getRecruiterJobsData()));
  const [target, setTarget] = useState(null);
  useEscapeKey(Boolean(target), () => setTarget(null));
  const [message, setMessage] = useState('');
  const [jobId, setJobId] = useState('');
  const [contactError, setContactError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [pool, setPool] = useState(null);
  const [poolError, setPoolError] = useState('');

  useEffect(() => {
    let active = true;
    const { pool: poolFilter, ...filters } = query.filters;
    const request = suggestId
      ? fetchJobSuggestions(suggestId).then((res) => (res.success
        // Shaped like a one-page search, so the cards below work for both.
        ? { ...res, data: { ...res.data, total: res.data.results.length, page: 1, page_size: res.data.results.length || 1 } }
        : res))
      : searchCandidates({ ...filters, ...poolParams(poolFilter), contacted: filters.contacted ? '1' : '', page: query.page });
    request.then((res) => {
      if (active) setResult({ ...res, query });
    });
    return () => { active = false; };
  }, [query, suggestId]);

  useEffect(() => {
    let active = true;
    fetchTalentPool().then((res) => { if (active && res.success) setPool(res.data); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve(fetchRecruiterJobsFromApi())
      .then(() => { if (active) setJobs(liveJobs(getRecruiterJobsData())); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const isLoading = result?.query !== query;
  const data = result?.success ? result.data : null;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const run = (filters, page = 1) => setQuery((prev) => ({ filters, page, run: prev.run + 1 }));

  const pick = (value) => {
    const next = { ...form, pool: value };
    setForm(next);
    run(next);
  };

  // Keeps the card in step with a save, move or removal, and drops it if it no longer fits the open folder.
  const applyPool = (candidateId, saved, folderId, summary) => {
    setPool((prev) => ({ ...prev, ...summary }));
    setResult((prev) => {
      const wanted = prev.query.filters.pool;
      const results = prev.data.results
        .map((c) => (c.id === candidateId ? { ...c, saved, folder_id: folderId } : c))
        .filter((c) => c.id !== candidateId || inPool(c, wanted));
      const removed = prev.data.results.length - results.length;
      return { ...prev, data: { ...prev.data, results, total: prev.data.total - removed } };
    });
  };

  const toggleSaved = async (c) => {
    setPoolError('');
    const res = c.saved ? await unsaveCandidate(c.id) : await saveCandidate(c.id);
    if (!res.success) return setPoolError(res.message);
    applyPool(c.id, res.data.saved, res.data.folder_id, res.data);
  };

  const moveTo = async (c, value) => {
    setPoolError('');
    const res = await saveCandidate(c.id, value === '' ? null : Number(value));
    if (!res.success) return setPoolError(res.message);
    applyPool(c.id, true, res.data.folder_id, res.data);
  };

  const newFolder = async () => {
    const name = await showPrompt('Folder name (for example "Python developers").', { title: 'New folder', placeholder: 'Python developers' });
    if (!name?.trim()) return null;
    setPoolError('');
    const res = await createTalentFolder(name.trim());
    if (!res.success) { setPoolError(res.message); return null; }
    setPool((prev) => ({ ...prev, folders: [...prev.folders, res.data].sort((a, b) => a.name.localeCompare(b.name)) }));
    return res.data;
  };

  const renameFolder = async (folder) => {
    const name = await showPrompt('Choose a new name for this folder.', { title: 'Rename folder', defaultValue: folder.name });
    if (!name?.trim() || name.trim() === folder.name) return;
    setPoolError('');
    const res = await renameTalentFolder(folder.id, name.trim());
    if (!res.success) return setPoolError(res.message);
    setPool((prev) => ({ ...prev, folders: prev.folders.map((f) => (f.id === folder.id ? { ...f, name: res.data.name } : f)) }));
  };

  const removeFolder = async (folder) => {
    if (!await showConfirm(`Delete the folder "${folder.name}"? The candidates stay in your saved list.`, { title: 'Delete folder?', confirmLabel: 'Delete', danger: true })) return;
    setPoolError('');
    const res = await deleteTalentFolder(folder.id);
    if (!res.success) return setPoolError(res.message);
    setPool(res.data);
    pick('saved');
  };

  const openContact = (candidate) => {
    setTarget(candidate);
    setMessage('');
    setJobId(suggestId);
    setContactError('');
  };

  const send = async (e) => {
    e.preventDefault();
    if (isSending) return;
    setIsSending(true);
    setContactError('');
    const res = await contactCandidate(target.id, { message, job_id: jobId });
    setIsSending(false);
    if (!res.success) {
      setContactError(res.message);
      return;
    }
    setResult((prev) => ({
      ...prev,
      data: {
        ...prev.data,
        contacts_left_today: Math.max(0, prev.data.contacts_left_today - 1),
        results: prev.data.results.map((c) => (c.id === target.id ? { ...c, ...res.data.candidate } : c)),
      },
    }));
    setNotice(res.data.email_sent
      ? `Message emailed to ${target.name}. Their contact details are now visible.`
      : `${target.name} got an in-app notification, but the email could not be sent. Their contact details are now visible.`);
    setTarget(null);
  };

  return (
    <RecruiterLayout activeTab="candidate-search">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        <div className="border-b border-slate-150 pb-4">
          <h1 className="text-2xl md:text-3xl font-black text-indigo-950 tracking-tight">{suggestId ? 'Suggested Candidates' : 'Find Candidates'}</h1>
          <p className="text-sm font-medium text-slate-450 mt-1">
            {suggestId
              ? `Best matches${data?.job ? ` for ${data.job.title}` : ''} among candidates open to recruiters who have not applied.`
              : 'Search candidates who are open to hearing from recruiters.'}
          </p>
          {suggestId && <Link to="/recruiter/candidate-search" className="inline-block mt-2 text-xs font-bold text-[#3B00FF] hover:underline">Search all candidates</Link>}
        </div>

        {!suggestId && <form
          onSubmit={(e) => { e.preventDefault(); run(form); }}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          <input className={FIELD} aria-label="Keyword" placeholder="Name, role, skill or degree" value={form.q} onChange={(e) => set('q', e.target.value)} />
          <input className={FIELD} aria-label="Must have skills" placeholder="Must have skills (comma separated)" value={form.skills} onChange={(e) => set('skills', e.target.value)} />
          <input className={FIELD} aria-label="Location" placeholder="City or state" value={form.location} onChange={(e) => set('location', e.target.value)} />
          <div className="flex gap-2">
            <input className={FIELD} type="number" min="0" aria-label="Minimum experience" placeholder="Min years" value={form.min_exp} onChange={(e) => set('min_exp', e.target.value)} />
            <input className={FIELD} type="number" min="0" aria-label="Maximum experience" placeholder="Max years" value={form.max_exp} onChange={(e) => set('max_exp', e.target.value)} />
          </div>
          <input className={FIELD} type="number" min="0" aria-label="Budget" placeholder="Salary budget (₹)" value={form.max_salary} onChange={(e) => set('max_salary', e.target.value)} />
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.contacted} onChange={(e) => set('contacted', e.target.checked)} className="h-4 w-4 accent-[#3B00FF]" />
              Contacted only
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => { setForm(EMPTY); run(EMPTY); }} className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer">Clear</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer inline-flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5" /> Search
              </button>
            </div>
          </div>
        </form>}

        {pool && !suggestId && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 mr-1">Talent pool</span>
              {[
                ['', 'All candidates', null],
                ['saved', 'Saved', pool.saved_total],
                ['unfiled', 'No folder', pool.unfiled],
                ...pool.folders.map((f) => [String(f.id), f.name, f.count]),
              ].map(([value, label, count]) => (
                <button
                  key={value || 'all'}
                  type="button"
                  aria-pressed={form.pool === value}
                  onClick={() => pick(value)}
                  className={`${CHIP} ${form.pool === value ? 'border-[#3B00FF] bg-indigo-50 text-[#3B00FF]' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
                >
                  {label}{count != null ? ` (${count})` : ''}
                </button>
              ))}
              <button type="button" onClick={newFolder} className={`${CHIP} border-dashed border-slate-300 text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1.5`}>
                <FolderPlus className="h-3.5 w-3.5" /> New folder
              </button>
            </div>
            {pool.folders.some((f) => String(f.id) === form.pool) && (() => {
              const open = pool.folders.find((f) => String(f.id) === form.pool);
              return (
                <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  <span>Folder: {open.name}</span>
                  <button type="button" onClick={() => renameFolder(open)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 cursor-pointer"><Pencil className="h-3 w-3" /> Rename</button>
                  <button type="button" onClick={() => removeFolder(open)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"><Trash2 className="h-3 w-3" /> Delete</button>
                </div>
              );
            })()}
            {poolError && <p role="alert" className="text-xs font-bold text-rose-700">{poolError}</p>}
          </div>
        )}

        {suggestId && poolError && <p role="alert" className="text-xs font-bold text-rose-700">{poolError}</p>}
        {notice && <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">{notice}</p>}
        {isLoading && <PageLoading label={suggestId ? 'Finding suggestions...' : 'Searching...'} />}
        {!isLoading && result && !result.success && (
          <PageError
            title={suggestId ? "We couldn't load the suggestions" : "We couldn't load candidates"}
            message={result.message}
            onRetry={() => setQuery((prev) => ({ ...prev, run: prev.run + 1 }))}
          />
        )}

        {!isLoading && data && (
          <>
            <p className="text-xs font-bold text-slate-500">
              {data.total} {suggestId ? 'suggestion' : 'candidate'}{data.total === 1 ? '' : 's'}{suggestId ? '' : ' found'} · {data.contacts_left_today} new contacts left today
            </p>
            {data.total === 0 && (
              <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs font-semibold text-slate-500">
                {!suggestId && 'No candidates match. Candidates appear here once they make their profile visible to recruiters.'}
                {suggestId && (data.job?.has_skills
                  ? 'No suggestions yet. Candidates appear here when their resume names one of this job\'s skills, they are visible to recruiters and have not applied.'
                  : 'This job has no skills listed. Add skills to the job to get suggestions.')}
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {data.results.map((c) => (
                <article key={c.id} className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-black text-slate-900">{c.name}</h3>
                      {c.headline && <p className="text-xs font-bold text-[#3B00FF]">{c.headline}</p>}
                      {c.match_score != null && (
                        <>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-black text-emerald-700">{c.match_score}% resume match</span>
                          <p className="mt-1 text-[11px] font-semibold text-slate-500">Skills in resume: {c.matched_skills.join(', ')}</p>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSaved(c)}
                      aria-label={`${c.saved ? 'Remove' : 'Save'} ${c.name}`}
                      aria-pressed={c.saved}
                      title={c.saved ? 'Remove from your talent pool' : 'Save to your talent pool'}
                      className={`p-1.5 rounded-xl cursor-pointer transition-colors ${c.saved ? 'text-[#3B00FF] bg-indigo-50' : 'text-slate-400 hover:text-[#3B00FF] hover:bg-indigo-50'}`}
                    >
                      <Bookmark className={`h-4 w-4 ${c.saved ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <div className="space-y-1 text-xs font-semibold text-slate-600">
                    {c.location && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />{c.location}</p>}
                    <p className="flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      {c.experience_years != null ? `${c.experience_years} years` : 'Experience not given'}{c.latest_role ? ` · ${c.latest_role}` : ''}
                    </p>
                    {c.education && <p className="flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5 text-slate-400 shrink-0" />{c.education}</p>}
                    {c.expected_salary_min != null && <p>Expects ₹{c.expected_salary_min.toLocaleString('en-IN')}+</p>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.skills.slice(0, 8).map((skill) => (
                      <span key={skill} className="px-2 py-0.5 rounded-lg bg-slate-100 text-[11px] font-bold text-slate-700">{skill}</span>
                    ))}
                  </div>
                  <div className="mt-auto pt-2 space-y-2">
                    {c.saved && (
                      <select
                        aria-label={`Folder for ${c.name}`}
                        value={c.folder_id ?? ''}
                        onChange={async (e) => {
                          if (e.target.value === '__new') {
                            const folder = await newFolder();
                            if (folder) moveTo(c, String(folder.id));
                            return;
                          }
                          moveTo(c, e.target.value);
                        }}
                        className={FIELD}
                      >
                        <option value="">No folder</option>
                        {pool?.folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                        <option value="__new">+ New folder...</option>
                      </select>
                    )}
                    {c.contact ? (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 space-y-1 text-xs font-bold text-slate-800">
                        <a href={`mailto:${c.contact.email}`} className="flex items-center gap-1.5 break-all hover:underline"><Mail className="h-3.5 w-3.5 shrink-0" />{c.contact.email}</a>
                        {c.contact.phone && <a href={`tel:${c.contact.phone}`} className="flex items-center gap-1.5 hover:underline"><Phone className="h-3.5 w-3.5 shrink-0" />{c.contact.phone}</a>}
                        {c.contact.resume_url && <a href={c.contact.resume_url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[#3B00FF] hover:underline"><FileText className="h-3.5 w-3.5 shrink-0" />View resume</a>}
                      </div>
                    ) : (
                      <button type="button" onClick={() => openContact(c)} className="w-full py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer">
                        Contact Candidate
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {pages > 1 && (
              <div className="flex items-center justify-center gap-3 text-xs font-bold text-slate-600">
                <button type="button" disabled={query.page <= 1} onClick={() => run(query.filters, query.page - 1)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white cursor-pointer disabled:opacity-40">Previous</button>
                <span>Page {query.page} of {pages}</span>
                <button type="button" disabled={query.page >= pages} onClick={() => run(query.filters, query.page + 1)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white cursor-pointer disabled:opacity-40">Next</button>
              </div>
            )}
          </>
        )}

        {target && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
            <form onSubmit={send} className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-4 sm:p-6 space-y-3 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between border-b border-slate-150 pb-3">
                <h3 className="text-base font-black text-slate-900">Contact {target.name}</h3>
                <button type="button" aria-label="Close" onClick={() => setTarget(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
              </div>
              <label className="block text-xs font-bold text-slate-700">
                About which job? (optional)
                <select value={jobId} onChange={(e) => setJobId(e.target.value)} className={`${FIELD} mt-1`}>
                  <option value="">No specific job</option>
                  {jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
                </select>
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Message
                <textarea rows={5} required maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} className={`${FIELD} mt-1`} placeholder="Introduce your company and the opportunity..." />
              </label>
              <SavedReplies text={message} onPick={setMessage} maxLength={1000} />
              {contactError && <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{contactError}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSending || !message.trim()} className="px-5 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer disabled:opacity-50">
                  {isSending ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </RecruiterLayout>
  );
}
