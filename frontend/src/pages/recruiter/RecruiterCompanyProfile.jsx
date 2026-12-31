import { useState } from 'react';
import { Link } from 'react-router-dom';
import usePageLoad from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import CompanyProfileHeader from '../../components/recruiter/companyProfile/CompanyProfileHeader';
import CompanySummaryCard from '../../components/recruiter/companyProfile/CompanySummaryCard';
import CompanyContactCard from '../../components/recruiter/companyProfile/CompanyContactCard';
import CompanyAboutCard from '../../components/recruiter/companyProfile/CompanyAboutCard';
import RecruitingTeamSection from '../../components/recruiter/companyProfile/RecruitingTeamSection';
import { getRecruiterCompanyProfileData, fetchEmployerProfileService, companyProfileMissing } from '../../services/recruiter/recruiterCompanyService';

export default function RecruiterCompanyProfile() {
  const [profile, setProfile] = useState(() => getRecruiterCompanyProfileData());
  // Known only once the real profile has loaded, so the notice never flashes on stale data.
  const [missing, setMissing] = useState([]);

  const { status, retry } = usePageLoad(async () => {
    const data = await fetchEmployerProfileService();
    if (!data) throw new Error('profile not loaded'); // null means the server could not be reached
    setProfile(getRecruiterCompanyProfileData(data));
    setMissing(companyProfileMissing(data));
  });

  if (status !== 'ready') {
    return (
      <RecruiterLayout activeTab="company-profile">
        <main className="p-4 md:p-8 max-w-7xl w-full mx-auto">
          {status === 'loading'
            ? <PageLoading label="Loading company profile..." />
            : <PageError title="We couldn't load your company profile" onRetry={retry} />}
        </main>
      </RecruiterLayout>
    );
  }

  return (
    <RecruiterLayout activeTab="company-profile">
      <main className="p-4 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* 1. Header */}
        <CompanyProfileHeader />

        {missing.length > 0 && (
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-black text-slate-900">Finish your company profile</p>
              <p className="text-xs font-semibold text-slate-600">
                Add your {missing.join(' and ')}. Candidates read it before they apply, so a complete profile earns more trust.
              </p>
            </div>
            <Link
              to="/recruiter/company-profile/edit"
              className="shrink-0 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#3B00FF] hover:bg-[#3000D6] text-white text-xs font-extrabold transition-colors min-h-[44px]"
            >
              Complete Profile
            </Link>
          </div>
        )}

        {/* 2. Top Row: Summary Card & Contact Info Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <CompanySummaryCard companyProfile={profile} />
          </div>
          <div>
            <CompanyContactCard companyProfile={profile} />
          </div>
        </div>

        {/* 3. About Us Section */}
        <CompanyAboutCard description={profile.company_description} />

        {/* 4. Recruiting Team Section */}
        <RecruitingTeamSection team={profile.recruiting_team} />
      </main>
    </RecruiterLayout>
  );
}
