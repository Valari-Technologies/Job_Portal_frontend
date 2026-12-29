import { Link } from 'react-router-dom';
import { X, Building2, ShieldCheck, MapPin, Briefcase, Mail, Phone, Globe, ArrowRight } from 'lucide-react';
import useEscapeKey from '../../../utils/useEscapeKey';

export default function CompanyProfileModal({
  isOpen,
  onClose,
  companyProfile,
  fallbackCompany = 'Employer',
  fallbackLogo = null,
  fallbackLocation = '',
  onViewJob = null
}) {
  useEscapeKey(isOpen, onClose);
  if (!isOpen) return null;

  const profile = companyProfile || {};
  const name = profile.name || fallbackCompany || 'Employer';
  const logo = profile.logo || fallbackLogo || null;
  const initials = profile.initials || (name ? name.charAt(0).toUpperCase() : 'E');
  const location = profile.location || fallbackLocation || '';
  const industry = profile.industry || '';
  const description = profile.description || '';
  const email = profile.email || '';
  const phone = profile.phone || '';
  const website = profile.website || '';
  const isVerified = Boolean(profile.isVerified);
  const trustLevel = profile.trustLevel || '';

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 font-sans"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-6 border-b border-slate-100">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-14 w-14 rounded-full bg-white border-2 border-slate-900 flex items-center justify-center text-slate-900 font-black text-xl shrink-0 overflow-hidden shadow-2xs">
              {logo ? (
                <img src={logo} alt={name} className="h-full w-full object-cover rounded-full" />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-black text-slate-900 truncate">{name}</h3>
                {isVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black">
                    <ShieldCheck className="h-3 w-3" />
                    <span>Verified Company</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs font-semibold text-slate-500">
                {location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>{location}</span>
                  </span>
                )}
                {industry && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                    <span>{industry}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close company profile"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <div className="space-y-1.5">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#3B00FF]" />
              <span>About Us</span>
            </span>
            <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed whitespace-pre-line">
              {description || 'No company overview provided yet.'}
            </p>
          </div>

          {(email || phone || website) && (
            <div className="space-y-2.5 pt-3 border-t border-slate-100">
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Contact Information
              </span>
              <div className="space-y-2">
                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#3B00FF]/40 flex items-center gap-2.5 text-xs font-bold text-slate-700 hover:text-[#3B00FF] transition-colors"
                  >
                    <Mail className="h-4 w-4 text-[#3B00FF] shrink-0" />
                    <span className="truncate">{email}</span>
                  </a>
                )}
                {phone && (
                  <a
                    href={`tel:${phone}`}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#3B00FF]/40 flex items-center gap-2.5 text-xs font-bold text-slate-700 hover:text-[#3B00FF] transition-colors"
                  >
                    <Phone className="h-4 w-4 text-[#3B00FF] shrink-0" />
                    <span className="truncate">{phone}</span>
                  </a>
                )}
                {website && (
                  <a
                    href={website.startsWith('http') ? website : `https://${website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#3B00FF]/40 flex items-center gap-2.5 text-xs font-bold text-[#3B00FF] hover:underline transition-colors"
                  >
                    <Globe className="h-4 w-4 shrink-0" />
                    <span className="truncate">{website}</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-100">
          {profile.id && (
            <Link
              to={`/candidate/companies/${profile.id}`}
              onClick={onClose}
              className="mr-auto text-xs font-extrabold text-[#3B00FF] hover:underline"
            >
              All open jobs
            </Link>
          )}
          {onViewJob && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewJob();
              }}
              className="px-4 py-2 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold hover:bg-[#3000D6] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>View Job Details</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-extrabold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
