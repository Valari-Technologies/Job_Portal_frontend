import { Search, Bell, Menu } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { getProfilePhotoFromStorage, subscribeProfilePhoto } from '../../../services/admin/profilePhotoSync';
import { getAuthenticatedUser } from '../../../services/auth/adminAuthService';
import { getAdminUnreadCount } from '../../../services/admin/adminNotificationsService';

export default function AdminHeader({ onMobileMenuToggle, searchPlaceholder = "Search anything..." }) {
  const [photo, setPhoto] = useState(() => getProfilePhotoFromStorage('current-admin'));
  const [unreadCount, setUnreadCount] = useState(0);

  const user = getAuthenticatedUser();
  const displayName = user?.full_name || user?.fullName || user?.name || (user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : null) || user?.username || 'Admin';
  const displayRole = user?.role === 'ADMIN' ? 'Administrator' : (user?.role === 'SUPER_ADMIN' ? 'Super Admin' : (user?.role || 'System Admin'));
  const initials = displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'AD';

  useEffect(() => {
    return subscribeProfilePhoto(setPhoto);
  }, []);

  useEffect(() => {
    let active = true;
    const refreshCount = () => {
      getAdminUnreadCount().then((res) => {
        if (active) setUnreadCount(res.unread_count || 0);
      });
    };
    refreshCount();
    const timer = setInterval(refreshCount, 30000);
    window.addEventListener('admin_notifications_updated', refreshCount);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('admin_notifications_updated', refreshCount);
    };
  }, []);

  return (
    <header className="h-[78px] bg-white border-b border-slate-150 px-6 flex items-center justify-between shrink-0 font-sans">
      {/* Search inputs bar */}
      <div className="flex items-center gap-4 flex-1 max-w-md">
        <button 
          onClick={onMobileMenuToggle} 
          className="lg:hidden p-2 text-slate-600 hover:bg-slate-50 rounded-xl focus:outline-none"
        >
          <Menu className="h-5.5 w-5.5" />
        </button>
        <div className="relative w-full">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500">
            <Search className="h-4.5 w-4.5" />
          </span>
          <input
            type="text"
            placeholder={searchPlaceholder}
            className="w-full md:w-[370px] rounded-full border border-slate-300 py-2.5 pl-9.5 pr-4 text-sm font-medium text-slate-900 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 focus:outline-none placeholder-slate-400"
          />
        </div>
      </div>

      {/* Right panel profile selections */}
      <div className="flex items-center gap-5">
        <Link to="/admin/notifications" className="relative p-2.5 text-slate-600 hover:bg-slate-50 rounded-full focus:outline-none flex items-center justify-center">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>
        <Link to="/admin/profile" className="flex items-center gap-2.5 select-none text-left cursor-pointer hover:opacity-85 transition-opacity">
          {photo ? (
            <img src={photo} alt="Avatar" className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0" />
          ) : (
            <div className="h-9 w-9 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center font-bold text-indigo-700 text-sm shrink-0">
              {initials}
            </div>
          )}
          <div className="hidden md:flex flex-col">
            <span className="text-sm font-bold text-slate-900 leading-none">{displayName}</span>
            <span className="text-xs font-semibold text-slate-500 mt-1">{displayRole}</span>
          </div>
        </Link>
      </div>
    </header>
  );
}
