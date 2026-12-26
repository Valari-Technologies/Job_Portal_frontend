import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getAuthItem } from '../../../services/auth/adminAuthService';
import { checkOnboardingWithServer, isCandidateOnboardingCompleted } from '../../../services/candidate/candidateOnboardingService';

export default function CandidateRouteGuard({ children }) {
  const location = useLocation();
  const candidateToken = getAuthItem('candidate_access_token');
  const candidateUserStr = getAuthItem('candidate_auth_user');
  let candidateUser = null;
  if (candidateUserStr) {
    try {
      candidateUser = JSON.parse(candidateUserStr);
    } catch {
      candidateUser = null;
    }
  }

  const token = candidateToken;
  const user = candidateUser;
  const role = user?.role || getAuthItem('candidate_auth_role');

  const isSignedIn = Boolean(token && user && role === 'CANDIDATE');
  const [isChecked, setIsChecked] = useState(false);

  // Asked once for all candidate pages: the browser's copy of the onboarding answer can be out of date.
  useEffect(() => {
    if (!isSignedIn) return undefined;
    let active = true;
    checkOnboardingWithServer()
      // If the server cannot be asked, the browser's copy is used.
      .catch((err) => console.warn('Could not check onboarding with the server:', err))
      .finally(() => { if (active) setIsChecked(true); });
    return () => { active = false; };
  }, [isSignedIn]);

  if (!isSignedIn) {
    return <Navigate to="/login" replace state={{ role: 'candidate', from: location.pathname + location.search }} />;
  }

  if (!isChecked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center space-y-4 font-sans">
        <div className="h-12 w-12 rounded-full border-4 border-[#3B00FF] border-t-transparent animate-spin" />
        <span className="text-xs font-black text-slate-500">Loading...</span>
      </div>
    );
  }

  // If candidate has not completed Industry & Specialization onboarding, redirect them to onboarding flow
  if (!isCandidateOnboardingCompleted()) {
    return <Navigate to="/candidate/onboarding/industry" replace />;
  }

  return children ? children : <Outlet />;
}
