import { useState, useEffect } from 'react';
import usePageLoad from '../../utils/usePageLoad';
import PageLoading from '../../components/common/PageLoading';
import PageError from '../../components/common/PageError';
import { useLocation, useNavigate } from 'react-router-dom';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterSettingsHeader from '../../components/recruiter/settings/RecruiterSettingsHeader';
import RecruiterSettingsNav from '../../components/recruiter/settings/RecruiterSettingsNav';

import RecruiterGeneralSettings from '../../components/recruiter/settings/general/RecruiterGeneralSettings';
import RecruiterNotificationSettings from '../../components/recruiter/settings/notifications/RecruiterNotificationSettings';
import RecruiterSecuritySettings from '../../components/recruiter/settings/security/RecruiterSecuritySettings';

import {
  getGeneralSettings,
  updateGeneralSettings,
  getNotificationPreferences,
  updateNotificationPreferences,
  changePassword
} from '../../services/recruiter/recruiterSettingsService';
import { useRecruiterUser } from '../../context/RecruiterUserContext';
import { showAlert } from '../../utils/dialog';

export default function RecruiterSettings() {
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshProfile } = useRecruiterUser();

  // Determine active tab from URL path
  const getTabFromPath = (pathname) => {
    if (pathname.includes('/settings/notifications')) return 'notifications';
    if (pathname.includes('/settings/security')) return 'security';
    return 'general';
  };

  const activeTab = getTabFromPath(location.pathname);

  // Redirect /recruiter/settings to /recruiter/settings/general
  useEffect(() => {
    if (location.pathname === '/recruiter/settings' || location.pathname === '/recruiter/settings/') {
      navigate('/recruiter/settings/general', { replace: true });
    }
  }, [location.pathname, navigate]);

  // State management
  const [generalData, setGeneralData] = useState(null);
  const [notificationData, setNotificationData] = useState(null);

  // The forms open only with the real saved values, so a save can never overwrite them with blanks.
  const { status, retry } = usePageLoad(async () => {
    const [general, notifs] = await Promise.all([getGeneralSettings(), getNotificationPreferences()]);
    if (general.loadFailed || !notifs) throw new Error('settings not loaded');
    setGeneralData(general);
    setNotificationData(notifs);
  });

  const handleSaveGeneral = async (changes) => {
    const res = await updateGeneralSettings({
      fullName: changes.fullName,
      avatarUrl: changes.avatarUrl !== generalData?.avatar_url ? changes.avatarUrl : undefined
    });
    if (!res.success) {
      showAlert(res.message);
      return;
    }
    setGeneralData((prev) => ({
      ...prev,
      full_name: res.full_name,
      avatar_url: res.avatar_url
    }));
    // Show the new name and photo in the header.
    refreshProfile();
  };

  const handleSaveNotifications = async (changes) => {
    const res = await updateNotificationPreferences(changes);
    if (!res.success) {
      showAlert(res.message);
      return;
    }
    setNotificationData(res.prefs);
  };

  const handleUpdatePassword = async (payload) => {
    return changePassword(payload);
  };

  return (
    <RecruiterLayout activeTab="settings">
      <main className="p-4 md:p-8">
        <div className="space-y-8 font-sans animate-fadeIn max-w-5xl mx-auto">
          {/* Header */}
          <RecruiterSettingsHeader />

          {/* Horizontal Underline Navigation Tabs (Matching Super Admin Account Settings Design) */}
          <RecruiterSettingsNav activeTab={activeTab} />

          {/* Active Tab Content */}
          <div className="w-full">
            {activeTab !== 'security' && status === 'loading' && <PageLoading label="Loading settings..." />}
            {activeTab !== 'security' && status === 'error' && (
              <PageError title="We couldn't load your settings" onRetry={retry} />
            )}

            {activeTab === 'general' && status === 'ready' && (
              <RecruiterGeneralSettings
                serverSnapshot={generalData}
                onSave={handleSaveGeneral}
              />
            )}

            {activeTab === 'notifications' && status === 'ready' && (
              <RecruiterNotificationSettings
                serverSnapshot={notificationData}
                onSave={handleSaveNotifications}
              />
            )}

            {activeTab === 'security' && (
              <RecruiterSecuritySettings onUpdatePassword={handleUpdatePassword} />
            )}
          </div>
        </div>
      </main>
    </RecruiterLayout>
  );
}
