import { authenticatedFetch, getAuthenticatedUser } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
const NOTIF_STORAGE_PREFIX = 'tnjobz_recruiter_notifications';

function getNotificationStorageKey() {
  try {
    const user = getAuthenticatedUser();
    const email = (user?.email || '').toLowerCase().trim();
    return email ? `${NOTIF_STORAGE_PREFIX}_${email}` : NOTIF_STORAGE_PREFIX;
  } catch {
    return NOTIF_STORAGE_PREFIX;
  }
}

export async function getRecruiterNotifications(params = {}) {
  const query = new URLSearchParams();
  if (params.unread_only) query.append('unread_only', 'true');
  if (params.category && params.category !== 'all') query.append('category', params.category);
  if (params.search) query.append('search', params.search);
  if (params.page) query.append('page', params.page);

  const unreadQuery = new URLSearchParams();
  unreadQuery.append('unread_only', 'true');
  if (params.category && params.category !== 'all') unreadQuery.append('category', params.category);
  if (params.search) unreadQuery.append('search', params.search);

  try {
    const requests = [
      authenticatedFetch(`${API_BASE_URL}/accounts/notifications/?${query.toString()}`),
      authenticatedFetch(`${API_BASE_URL}/accounts/notifications/unread-count/`),
    ];
    if (!params.unread_only) {
      requests.push(
        authenticatedFetch(`${API_BASE_URL}/accounts/notifications/?${unreadQuery.toString()}`)
      );
    }

    const [listRes, countRes, unreadRes] = await Promise.all(requests);

    if (listRes.ok) {
      const data = await listRes.json();
      const items = Array.isArray(data) ? data : (data.results || []);
      let unreadItems = items.filter(n => !n.is_read);
      if (unreadRes && unreadRes.ok) {
        const unreadData = await unreadRes.json().catch(() => ({}));
        unreadItems = Array.isArray(unreadData) ? unreadData : (unreadData.results || unreadItems);
      }

      let unreadCount = unreadItems.length;
      if (countRes.ok) {
        const countData = await countRes.json().catch(() => ({}));
        if (typeof countData.unread_count === 'number') {
          unreadCount = countData.unread_count;
        }
      }

      const pageSize = data.page_size || params.page_size || 10;
      const totalItems = data.count ?? items.length;

      return {
        results: items,
        unread_results: unreadItems,
        unread_count: unreadCount,
        total_count: totalItems,
        pagination: {
          current_page: params.page || 1,
          total_pages: totalItems ? Math.ceil(totalItems / pageSize) : 1,
          total_items: totalItems,
          page_size: pageSize,
          has_next: Boolean(data.next),
        },
      };
    }
  } catch (err) {
    console.warn("Failed to fetch live recruiter notifications:", err);
  }

  return {
    results: [],
    unread_results: [],
    unread_count: 0,
    total_count: 0,
    pagination: {
      current_page: params.page || 1,
      total_pages: 1,
      total_items: 0,
      page_size: params.page_size || 10,
      has_next: false,
    },
  };
}

export async function addRecruiterNotification({
  title,
  message,
  notification_type = 'SYSTEM',
  reference_type = 'payment',
  reference_id = null
}) {
  const newNotif = {
    id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    title,
    message,
    notification_type,
    reference_type,
    reference_id,
    is_read: false,
    created_at: new Date().toISOString()
  };

  try {
    const key = getNotificationStorageKey();
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    const updated = [newNotif, ...(Array.isArray(parsed) ? parsed : [])];
    localStorage.setItem(key, JSON.stringify(updated));
    window.dispatchEvent(new Event('recruiter_notifications_updated'));
  } catch {}

  return newNotif;
}

export async function getUnreadNotificationCount() {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/notifications/unread-count/`);
    if (response.ok) {
      const data = await response.json();
      return { unread_count: data.unread_count || 0 };
    }
  } catch {}
  return { unread_count: 0 };
}

export async function markNotificationAsRead(notificationId) {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/notifications/${notificationId}/mark-read/`, {
      method: 'POST',
    });
    if (response.ok) {
      window.dispatchEvent(new Event('recruiter_notifications_updated'));
      return { success: true, notification_id: notificationId, is_read: true };
    }
  } catch (err) {
    console.warn("markNotificationAsRead error:", err);
  }
  return { success: false, notification_id: notificationId };
}

export async function markAllNotificationsAsRead() {
  try {
    const response = await authenticatedFetch(`${API_BASE_URL}/accounts/notifications/mark-all-read/`, {
      method: 'POST',
    });
    if (response.ok) {
      window.dispatchEvent(new Event('recruiter_notifications_updated'));
      return { success: true, unread_count: 0 };
    }
  } catch (err) {
    console.warn("markAllNotificationsAsRead error:", err);
  }
  return { success: false };
}
