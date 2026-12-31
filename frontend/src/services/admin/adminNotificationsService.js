import { fetchWithAuth } from '../auth/adminAuthService';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export async function getAdminNotifications(params = {}) {
  try {
    const query = new URLSearchParams();
    if (params.unread_only) query.append('unread_only', 'true');
    if (params.category && params.category !== 'all') query.append('category', params.category);
    if (params.search) query.append('search', params.search);
    if (params.page) query.append('page', params.page);

    const [listRes, countRes] = await Promise.all([
      fetchWithAuth(`${API_BASE_URL}/accounts/notifications/?${query.toString()}`),
      fetchWithAuth(`${API_BASE_URL}/accounts/notifications/unread-count/`),
    ]);

    if (listRes.ok) {
      const data = await listRes.json();
      const list = Array.isArray(data) ? data : (data.results || []);
      let unreadCount = list.filter((n) => !n.is_read).length;
      if (countRes.ok) {
        const countData = await countRes.json().catch(() => ({}));
        if (typeof countData.unread_count === 'number') {
          unreadCount = countData.unread_count;
        }
      }

      const results = list.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        notification_type: n.notification_type,
        reference_type: n.reference_type,
        reference_id: n.reference_id,
        is_read: n.is_read,
        raw_created_at: n.created_at,
        created_at: n.created_at
          ? new Date(n.created_at).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })
          : 'Just now',
      }));

      return {
        results,
        unread_count: unreadCount,
        total_count: data.count ?? results.length,
        pagination: {
          current_page: params.page || 1,
          total_pages: data.count ? Math.ceil(data.count / (data.page_size || 10)) : 1,
          total_items: data.count ?? results.length,
        },
      };
    }
  } catch (err) {
    console.warn("getAdminNotifications failed:", err);
  }

  return {
    results: [],
    unread_count: 0,
    total_count: 0,
    pagination: null,
    loadFailed: true,
  };
}

export async function getAdminUnreadCount() {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/notifications/unread-count/`);
    if (response.ok) {
      const data = await response.json();
      return { unread_count: data.unread_count || 0 };
    }
  } catch {}
  return { unread_count: 0 };
}

export async function markAdminNotificationAsRead(notificationId) {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/notifications/${notificationId}/mark-read/`, {
      method: 'POST',
    });
    if (response.ok) {
      window.dispatchEvent(new Event('admin_notifications_updated'));
      return { success: true };
    }
  } catch (err) {
    console.warn("markAdminNotificationAsRead failed:", err);
  }
  return { success: false };
}

export async function markAllAdminNotificationsAsRead() {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/accounts/notifications/mark-all-read/`, {
      method: 'POST',
    });
    if (response.ok) {
      window.dispatchEvent(new Event('admin_notifications_updated'));
      return { success: true };
    }
  } catch (err) {
    console.warn("markAllAdminNotificationsAsRead failed:", err);
  }
  return { success: false };
}
