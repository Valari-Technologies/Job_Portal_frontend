import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import RecruiterLayout from '../../components/recruiter/common/RecruiterLayout';
import RecruiterSettingsHeader from '../../components/recruiter/settings/RecruiterSettingsHeader';
import RecruiterSettingsNav from '../../components/recruiter/settings/RecruiterSettingsNav';

import RecruiterGeneralSettings from '../../components/recruiter/settings/general/RecruiterGeneralSettings';
import RecruiterNotificationSettings from '../../components/recruiter/settings/notifications/RecruiterNotificationSettings';
import RecruiterSecuritySettings from '../../components/recruiter/settings/security/RecruiterSecuritySettings';
import RecruiterTeamSettings from '../../components/recruiter/settings/team/RecruiterTeamSettings';

import {
  getGeneralSettings,
  updateGeneralSettings,
  getNotificationPreferences,
  updateNotificationPreferences,
  changePassword,
  getTeamMembers,
  inviteTeamMember
} from '../../services/recruiter/recruiterSettingsService';
import { useRecruiterUser } from '../../context/RecruiterUserContext';

export default function RecruiterSettings() {
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshProfile } = useRecruiterUser();

  // Determine active tab from URL path
  const getTabFromPath = (pathname) => {
    if (pathname.includes('/settings/notifications')) return 'notifications';
    if (pathname.includes('/settings/security')) return 'security';
    if (pathname.includes('/settings/team')) return 'team';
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
  const [teamData, setTeamData] = useState(null);

  // Load initial data from service boundary
  useEffect(() => {
    async function loadData() {
      const general = await getGeneralSettings();
      setGeneralData(general);

      const notifs = await getNotificationPreferences();
      setNotificationData(notifs);


      const team = await getTeamMembers();
      setTeamData(team);
    }
    loadData();
  }, []);

  const handleSaveGeneral = async (changes) => {
    const res = await updateGeneralSettings({
      fullName: changes.fullName,
      avatarUrl: changes.avatarUrl !== generalData?.avatar_url ? changes.avatarUrl : undefined
    });
    if (!res.success) {
      alert(res.message);
      return;
    }
    setGeneralData((prev) => ({
      ...prev,
      full_name: res.full_name,
      avatar_url: res.avatar_url,
      language: changes.language,
      timezone: changes.timezone
    }));
    // Show the new name and photo in the header.
    refreshProfile();
  };

  const handleSaveNotifications = async (changes) => {
    const res = await updateNotificationPreferences(changes);
    if (!res.success) alert(res.message);
  };

  const handleUpdatePassword = async (payload) => {
    return changePassword(payload);
  };

  const handleInviteTeamMember = async (payload) => {
    const res = await inviteTeamMember(payload);
    if (!res.success) alert(res.message);
    const updatedTeam = await getTeamMembers();
    setTeamData(updatedTeam);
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
            {activeTab === 'general' && (
              <RecruiterGeneralSettings
                serverSnapshot={generalData}
                onSave={handleSaveGeneral}
              />
            )}

            {activeTab === 'notifications' && (
              <RecruiterNotificationSettings
                serverSnapshot={notificationData}
                onSave={handleSaveNotifications}
              />
            )}

            {activeTab === 'security' && (
              <RecruiterSecuritySettings onUpdatePassword={handleUpdatePassword} />
            )}

            {activeTab === 'team' && (
              <RecruiterTeamSettings
                teamData={teamData}
                onInviteMember={handleInviteTeamMember}
              />
            )}
          </div>
        </div>
      </main>
    </RecruiterLayout>
  );
}
