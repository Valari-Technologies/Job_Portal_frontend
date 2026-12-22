import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import CandidateLayout from '../../components/candidate/layout/CandidateLayout';
import SimilarJobs from '../../components/candidate/jobs/SimilarJobs';
import { getCompanyPage } from '../../services/candidate/candidateJobsService';
import { ArrowLeft, AlertCircle, Building2, MapPin, Briefcase, Globe, Mail, Phone, ShieldCheck } from 'lucide-react';

const CONTACT = 'p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#3B00FF]/40 flex items-center gap-2.5 text-xs font-bold transition-colors min-w-0';

// A company's own page: who they are and every job they are hiring for.
export default function CandidateCompanyPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  // Held with the id it was loaded for, so a previous company never shows while the next loads.
  const [loaded, setLoaded] = useState({ companyId: null, company: null });

  useEffect(() => {
    let isMounted = true;
    window.scrollTo({ top: 0 });
    getCompanyPage(companyId).then((company) => {
      if (isMounted) setLoaded({ companyId, company });
    });
    return () => { isMounted = false; };
  }, [companyId]);

  const isLoading = loaded.companyId !== companyId;
  const company = isLoading ? null : loaded.company;

  if (isLoading) {
    return (
      <CandidateLayout>
        <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
          <div className="h-12 w-12 rounded-full border-4 border-[#3B00FF] border-t-transparent animate-spin" />
          <span className="text-xs font-black text-slate-500">Loading company...</span>
        </div>
      </CandidateLayout>
    );
  }

  if (!company) {
    return (
      <CandidateLayout>
        <div className="p-8 rounded-3xl bg-white border border-red-200 shadow-sm text-center space-y-4 max-w-md mx-auto my-12 font-sans">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h2 className="text-base font-extrabold text-slate-900">Company Unavailable</h2>
          <p className="text-xs font-semibold text-slate-500">We couldn't find this company.</p>
          <Link to="/candidate/jobs" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Jobs</span>
          </Link>
        </div>
      </CandidateLayout>
    );
  }

  const count = company.openJobsCount;

  return (
    <CandidateLayout>
      <div className="space-y-6 sm:space-y-8 animate-fadeIn font-sans pb-12 max-w-4xl mx-auto">

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-start gap-4">
            <div className="h-16 w-16 rounded-full bg-white border-2 border-black flex items-center justify-center text-slate-900 font-black text-2xl shrink-0 overflow-hidden shadow-xs">
              {company.logo ? (
                <img src={company.logo} alt={company.name} className="h-full w-full object-cover rounded-full" />
              ) : (
                <span>{company.initials}</span>
              )}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">{company.name}</h1>
                {company.isVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black">
                    <ShieldCheck className="h-3 w-3" />
                    <span>Verified Company</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-500">
                {company.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>{company.location}</span>
                  </span>
                )}
                {company.industry && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                    <span>{company.industry}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>{count === 1 ? '1 open job' : `${count} open jobs`}</span>
                </span>
              </div>
            </div>
          </div>

          {company.description && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">About Us</span>
              <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed whitespace-pre-line">{company.description}</p>
            </div>
          )}

          {(company.email || company.phone || company.website) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
              {company.email && (
                <a href={`mailto:${company.email}`} className={`${CONTACT} text-slate-700 hover:text-[#3B00FF]`}>
                  <Mail className="h-4 w-4 text-[#3B00FF] shrink-0" />
                  <span className="truncate">{company.email}</span>
                </a>
              )}
              {company.phone && (
                <a href={`tel:${company.phone}`} className={`${CONTACT} text-slate-700 hover:text-[#3B00FF]`}>
                  <Phone className="h-4 w-4 text-[#3B00FF] shrink-0" />
                  <span className="truncate">{company.phone}</span>
                </a>
              )}
              {company.website && (
                <a
                  href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${CONTACT} text-[#3B00FF] hover:underline`}
                >
                  <Globe className="h-4 w-4 shrink-0" />
                  <span className="truncate">{company.website}</span>
                </a>
              )}
            </div>
          )}
        </div>

        {company.jobs.length > 0 ? (
          <SimilarJobs
            title={`Open jobs at ${company.name}`}
            subtitle={count > company.jobs.length ? `Showing the latest ${company.jobs.length} of ${count}` : 'Every position this employer is hiring for'}
            jobs={company.jobs}
          />
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs text-center space-y-2">
            <h3 className="text-base font-black text-slate-900">No open jobs right now</h3>
            <p className="text-xs font-semibold text-slate-500">This company is not hiring at the moment. Check back later.</p>
            <Link to="/candidate/jobs" className="inline-block text-xs font-black text-[#3B00FF] hover:underline">Browse all jobs</Link>
          </div>
        )}
      </div>
    </CandidateLayout>
  );
}
