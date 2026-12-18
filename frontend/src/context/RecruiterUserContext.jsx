import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getCurrentRecruiterProfile, updateCurrentRecruiterProfile, uploadRecruiterProfilePhoto, removeRecruiterProfilePhoto, buildProfileFromData } from '../services/recruiter/recruiterProfileService';
import { getRecruiterNotifications, markNotificationAsRead, markAllNotificationsAsRead } from '../services/recruiter/recruiterNotificationsService';
import { getAuthenticatedUser } from '../services/auth/adminAuthService';

const RecruiterUserContext = createContext(null);

const defaultFallbackContext = {
  profile: {
    identity: {
      fullName: "",
      email: "",
      mobileNumber: "",
      mobileVerified: false,
      role: "RECRUITER",
      accountStatus: null,
      lastLoginAt: null
    },
    recruiterProfile: {
      profilePhotoUrl: null,
      designation: "",
      department: ""
    },
    companySummary: null
  },
  notifications: [],
  unreadNotifications: [],
  totalNotificationCount: 0,
  unreadCount: 0,
  isLoadingNotifications: false,
  notificationError: null,
  updateProfile: async () => ({ success: false }),
  uploadPhoto: async () => ({ success: false }),
  removePhoto: async () => ({ success: false }),
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  refreshNotifications: async () => {},
  refreshProfile: async () => {}
};

export function RecruiterUserProvider({ children }) {
  const [profile, setProfile] = useState(() => {
    try {
      const user = getAuthenticatedUser();
      if (user) {
        return buildProfileFromData(user);
      }
    } catch {
      // fallback
    }
    return defaultFallbackContext.profile;
  });

  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState([]);
  const [totalNotificationCount, setTotalNotificationCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [notificationError, setNotificationError] = useState(null);

  // Load Initial Recruiter Profile
  const loadProfile = useCallback(async () => {
    try {
      const data = await getCurrentRecruiterProfile();
      if (data) {
        setProfile(data);
      }
    } catch (err) {
      console.error("Failed to load recruiter profile:", err);
    }
  }, []);

  // Load Recruiter Notifications
  const loadNotifications = useCallback(async (params = {}) => {
    setIsLoadingNotifications(true);
    setNotificationError(null);
    try {
      const data = await getRecruiterNotifications(params);
      const items = data?.results || [];
      const unreadItems = data?.unread_results || items.filter(n => !n.is_read);
      setNotifications(items);
      setUnreadNotifications(unreadItems);
      setTotalNotificationCount(data?.total_count ?? items.length);
      setUnreadCount(data?.unread_count ?? unreadItems.length);
    } catch (err) {
      console.error("Failed to load recruiter notifications:", err);
      setNotificationError("Unable to load notifications. Please try again.");
    } finally {
      setIsLoadingNotifications(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const initialize = async () => {
      try {
        const profileData = await getCurrentRecruiterProfile();
        if (isMounted && profileData) {
          setProfile(profileData);
        }
        const notifData = await getRecruiterNotifications();
        if (isMounted && notifData) {
          const items = notifData.results || [];
          const unreadItems = notifData.unread_results || items.filter(n => !n.is_read);
          setNotifications(items);
          setUnreadNotifications(unreadItems);
          setTotalNotificationCount(notifData.total_count ?? items.length);
          setUnreadCount(notifData.unread_count ?? unreadItems.length);
        }
      } catch (err) {
        console.error("Initialization error:", err);
      }
    };
    initialize();

    const handleNotifUpdate = () => {
      loadNotifications();
    };
    window.addEventListener('recruiter_notifications_updated', handleNotifUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('recruiter_notifications_updated', handleNotifUpdate);
    };
  }, []);

  // Update profile handler
  const handleUpdateProfile = async (changes) => {
    const res = await updateCurrentRecruiterProfile(changes);
    if (res.success && res.data) {
      setProfile(res.data);
    }
    return res;
  };

  // Profile photo upload handler
  const handleUploadPhoto = async (fileOrBlob) => {
    const res = await uploadRecruiterProfilePhoto(fileOrBlob);
    if (res.success) {
      setProfile((prev) => ({
        ...prev,
        recruiterProfile: {
          ...prev.recruiterProfile,
          profilePhotoUrl: res.profilePhotoUrl
        },
        companySummary: {
          ...prev.companySummary,
          logo: res.profilePhotoUrl
        }
      }));
    }
    return res;
  };

  // Remove photo handler
  const handleRemovePhoto = async () => {
    const res = await removeRecruiterProfilePhoto();
    if (res.success) {
      setProfile((prev) => ({
        ...prev,
        recruiterProfile: {
          ...prev.recruiterProfile,
          profilePhotoUrl: null
        },
        companySummary: {
          ...prev.companySummary,
          logo: null
        }
      }));
    }
    return res;
  };

  // Mark single notification read
  const handleMarkAsRead = async (id) => {
    setNotifications((prev) =>
      prev.map(n => n.id === id ? { ...n, is_read: true } : n)
    );
    setUnreadNotifications((prev) => prev.filter(n => n.id !== id));
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      await markNotificationAsRead(id);
    } catch (err) {
      console.error("Failed to mark notification read:", err);
      loadNotifications();
    }
  };

  // Mark all notifications read
  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map(n => ({ ...n, is_read: true })));
    setUnreadNotifications([]);
    setUnreadCount(0);

    try {
      await markAllNotificationsAsRead();
    } catch (err) {
      console.error("Failed to mark all notifications read:", err);
      loadNotifications();
    }
  };

  return (
    <RecruiterUserContext.Provider
      value={{
        profile,
        notifications,
        unreadNotifications,
        totalNotificationCount,
        unreadCount,
        isLoadingNotifications,
        notificationError,
        updateProfile: handleUpdateProfile,
        uploadPhoto: handleUploadPhoto,
        removePhoto: handleRemovePhoto,
        markAsRead: handleMarkAsRead,
        markAllAsRead: handleMarkAllAsRead,
        refreshNotifications: loadNotifications,
        refreshProfile: loadProfile
      }}
    >
      {children}
    </RecruiterUserContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRecruiterUser() {
  const ctx = useContext(RecruiterUserContext);
  if (!ctx) {
    return defaultFallbackContext;
  }
  return ctx;
}
