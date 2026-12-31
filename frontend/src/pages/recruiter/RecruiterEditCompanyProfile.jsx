import { useState } from 'react';
import usePageLoad from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import CompanyProfileEditForm from '../../components/recruiter/companyProfile/CompanyProfileEditForm';
import { getRecruiterCompanyProfileData, fetchEmployerProfileService } from '../../services/recruiter/recruiterCompanyService';

export default function RecruiterEditCompanyProfile() {
  const [profile, setProfile] = useState(() => getRecruiterCompanyProfileData());

  const { status, retry } = usePageLoad(async () => {
    const data = await fetchEmployerProfileService();
    if (!data) throw new Error('profile not loaded'); // null means the server could not be reached
    setProfile(getRecruiterCompanyProfileData(data));
  });

  // The form opens only with the real saved profile, so a save can never overwrite it with blanks.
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
        <CompanyProfileEditForm key={profile.company_name + (profile.company_email || '')} initialData={profile} />
      </main>
    </RecruiterLayout>
  );
}
