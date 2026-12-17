import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, User, Menu, X, Search, Settings, LogOut, Zap } from 'lucide-react';
import { useRecruiterUser } from '../../../context/RecruiterUserContext';
import { useSignOut } from '../../../context/SignOutContext';
import { checkRecruiterPlanStatus } from '../../../services/recruiter/recruiterCommerceService';
import RecruiterNotificationPanel from './RecruiterNotificationPanel';
import RecruiterAccountMenu from './RecruiterAccountMenu';
import { RECRUITER_NAV_ITEMS } from './recruiterNavItems';

export default function RecruiterMobileHeader({ activeTab }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, unreadCount } = useRecruiterUser();
  const { requestSignOut } = useSignOut();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showNavDrawer, setShowNavDrawer] = useState(false);
  const [planStatus, setPlanStatus] = useState(() => checkRecruiterPlanStatus());
  const [candidateQuery, setCandidateQuery] = useState(() => {
    const params = new URLSearchParams(location.search);
    return location.pathname === '/recruiter/candidate-search' ? (params.get('q') || '') : '';
  });

  useEffect(() => {
    const handleCommerceUpdate = () => {
      setPlanStatus(checkRecruiterPlanStatus());
    };
    window.addEventListener('recruiter_commerce_updated', handleCommerceUpdate);
    return () => window.removeEventListener('recruiter_commerce_updated', handleCommerceUpdate);
  }, []);

  useEffect(() => {
    if (!showNavDrawer) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowNavDrawer(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showNavDrawer]);

  const { fullName, email } = profile.identity || {};
  const { profilePhotoUrl } = profile.recruiterProfile || {};

  const isNavItemActive = (item) => {
    if (activeTab === item.id) return true;
    return location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
  };

  const handleCandidateSearch = (e) => {
    e.preventDefault();
    const trimmed = candidateQuery.trim();
    navigate(trimmed ? `/recruiter/candidate-search?q=${encodeURIComponent(trimmed)}` : '/recruiter/candidate-search');
  };

  return (
    <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-150 shrink-0 font-sans">
      <header className="h-14 flex items-center justify-between px-3.5 gap-2">
        {/* Left: Hamburger Menu + Avatar & Brand Title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => {
              setShowNavDrawer(true);
              setShowNotifications(false);
              setShowAccountMenu(false);
            }}
            className="p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="User account menu"
            onClick={() => {
              setShowAccountMenu(!showAccountMenu);
              setShowNotifications(false);
              setShowNavDrawer(false);
            }}
            className="h-8 w-8 rounded-full bg-white text-slate-900 font-black text-xs flex items-center justify-center border border-black shadow-xs overflow-hidden cursor-pointer focus:outline-none shrink-0"
          >
            {profilePhotoUrl ? (
              <img src={profilePhotoUrl} alt={fullName || "Recruiter"} className="h-full w-full object-contain p-0.5 rounded-full" />
            ) : (
              <span>{fullName ? fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : <User className="h-4.5 w-4.5 text-slate-900" />}</span>
            )}
          </button>

          <div className="flex flex-col min-w-0">
            <span className="text-sm font-black text-slate-900 tracking-tight truncate leading-tight">
              {fullName || profile?.companySummary?.name || "Recruiter"}
            </span>
            <span className="text-[10px] font-bold text-indigo-600 tracking-wide">
              Recruiter
            </span>
          </div>
        </div>

        {/* Right: Credits Pill + Notification Bell */}
        <div className="flex items-center gap-1.5 relative shrink-0">
          <Link
            to="/recruiter/payments"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-extrabold text-indigo-600"
            title="Plan & Credits"
          >
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            <span>{planStatus.totalAllowance}</span>
          </Link>

          <button
            type="button"
            aria-label="View notifications"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowAccountMenu(false);
              setShowNavDrawer(false);
            }}
            className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors cursor-pointer relative"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center leading-none border-2 border-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <RecruiterNotificationPanel isMobile onClose={() => setShowNotifications(false)} />
          )}

          {showAccountMenu && (
            <RecruiterAccountMenu isMobile onClose={() => setShowAccountMenu(false)} />
          )}
        </div>
      </header>

      {/* Mobile Find Candidate Search Bar */}
      <div className="px-3.5 pb-2.5">
        <form onSubmit={handleCandidateSearch} className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <input
            type="search"
            aria-label="Find Candidate"
            placeholder="Find Candidate"
            value={candidateQuery}
            onChange={(e) => setCandidateQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-20 py-2 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:bg-white transition-colors"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {/* Full Sidebar Slide-Out Drawer for Mobile */}
      {showNavDrawer && (
        <div
          onClick={() => setShowNavDrawer(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Recruiter navigation menu"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[82vw] bg-white h-full flex flex-col justify-between shadow-2xl border-r border-slate-200 overflow-y-auto"
          >
            <div>
              <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-full bg-white border border-black flex items-center justify-center text-slate-900 font-black text-xs overflow-hidden shrink-0">
                    {profilePhotoUrl ? (
                      <img src={profilePhotoUrl} alt={fullName || "Recruiter"} className="h-full w-full object-contain p-0.5 rounded-full" />
                    ) : (
                      <span>{fullName ? fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'RD'}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900 truncate">{fullName || "Recruiter"}</p>
                    <p className="text-[11px] font-medium text-slate-500 truncate">{email || "Recruiter Portal"}</p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setShowNavDrawer(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="p-3 space-y-1">
                {RECRUITER_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(item);
                  return (
                    <Link
                      key={item.id}
                      to={item.path}
                      onClick={() => setShowNavDrawer(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="p-3 border-t border-slate-100 space-y-1">
              <Link
                to="/recruiter/settings"
                onClick={() => setShowNavDrawer(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                  activeTab === 'settings' || location.pathname.startsWith('/recruiter/settings')
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Settings className="h-4.5 w-4.5 shrink-0" />
                <span>Settings</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setShowNavDrawer(false);
                  requestSignOut('recruiter');
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="h-4.5 w-4.5 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
