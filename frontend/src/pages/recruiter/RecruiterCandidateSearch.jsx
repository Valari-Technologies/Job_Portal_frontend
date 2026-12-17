import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin, Briefcase, GraduationCap, Mail, Phone, FileText, X } from 'lucide-react';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import { searchCandidates, contactCandidate } from '../../services/engagementService';
import { getRecruiterJobsData, fetchRecruiterJobsFromApi } from '../../services/recruiter/recruiterJobsService';

const FIELD = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:border-[#3B00FF] focus:bg-white focus:outline-none min-h-[38px]';
const EMPTY = { q: '', skills: '', location: '', min_exp: '', max_exp: '', max_salary: '', contacted: false };

const liveJobs = (data) => (data?.jobs || []).filter((job) => String(job.status).toUpperCase() === 'PUBLISHED');

export default function RecruiterCandidateSearch() {
  const [searchParams] = useSearchParams();
  const urlQ = searchParams.get('q') || '';
  return <RecruiterCandidateSearchInner key={urlQ} initialQ={urlQ} />;
}

function RecruiterCandidateSearchInner({ initialQ }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, q: initialQ }));
  const [query, setQuery] = useState(() => ({ filters: { ...EMPTY, q: initialQ }, page: 1, run: 0 }));
  const [result, setResult] = useState(null);
  const [jobs, setJobs] = useState(() => liveJobs(getRecruiterJobsData()));
  const [target, setTarget] = useState(null);
  const [message, setMessage] = useState('');
  const [jobId, setJobId] = useState('');
  const [contactError, setContactError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    let active = true;
    searchCandidates({ ...query.filters, contacted: query.filters.contacted ? '1' : '', page: query.page }).then((res) => {
      if (active) setResult({ ...res, query });
    });
    return () => { active = false; };
  }, [query]);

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

  const openContact = (candidate) => {
    setTarget(candidate);
    setMessage('');
    setJobId('');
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
        results: prev.data.results.map((c) => (c.id === target.id ? res.data.candidate : c)),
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
          <h1 className="text-2xl md:text-3xl font-black text-indigo-950 tracking-tight">Find Candidates</h1>
          <p className="text-sm font-medium text-slate-450 mt-1">Search candidates who are open to hearing from recruiters.</p>
        </div>

        <form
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
        </form>

        {notice && <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">{notice}</p>}
        {isLoading && <p className="text-sm font-semibold text-slate-500">Searching...</p>}
        {!isLoading && result && !result.success && (
          <p className="p-3.5 rounded-xl border text-xs font-extrabold bg-amber-50 border-amber-200 text-amber-900">{result.message}</p>
        )}

        {!isLoading && data && (
          <>
            <p className="text-xs font-bold text-slate-500">
              {data.total} candidate{data.total === 1 ? '' : 's'} found · {data.contacts_left_today} new contacts left today
            </p>
            {data.total === 0 && (
              <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs font-semibold text-slate-500">
                No candidates match. Candidates appear here once they make their profile visible to recruiters.
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {data.results.map((c) => (
                <article key={c.id} className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs flex flex-col">
                  <div>
                    <h3 className="text-base font-black text-slate-900">{c.name}</h3>
                    {c.headline && <p className="text-xs font-bold text-[#3B00FF]">{c.headline}</p>}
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
                  <div className="mt-auto pt-2">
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
