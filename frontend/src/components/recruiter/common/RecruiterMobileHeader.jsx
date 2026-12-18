import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, User, Menu, X, Search, Zap } from 'lucide-react';
import { useRecruiterUser } from '../../../context/RecruiterUserContext';
import { checkRecruiterPlanStatus } from '../../../services/recruiter/recruiterCommerceService';
import RecruiterNotificationPanel from './RecruiterNotificationPanel';
import RecruiterAccountMenu from './RecruiterAccountMenu';
import { RECRUITER_NAV_ITEMS } from './recruiterNavItems';

// Bottom navigation already covers dashboard, jobs, applications, candidates;
// Find Candidates lives in the header search bar; My Profile, Settings & Logout live in the top-right profile menu.
const DRAWER_HIDDEN_IDS = new Set(['dashboard', 'jobs', 'applications', 'candidates', 'candidate-search', 'profile']);
const MOBILE_DRAWER_ITEMS = RECRUITER_NAV_ITEMS.filter((item) => !DRAWER_HIDDEN_IDS.has(item.id));

export default function RecruiterMobileHeader({ activeTab }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, unreadCount } = useRecruiterUser();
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

  const { fullName } = profile.identity || {};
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
      <header className="h-14 flex items-center justify-between px-3 gap-2">
        {/* Left: Menu Bar Button */}
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={() => {
            setShowNavDrawer(true);
            setShowNotifications(false);
            setShowAccountMenu(false);
          }}
          className="p-2 text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Center: Find Candidate Search Bar (between Menu Bar and Credits/Notification/Profile) */}
        <form onSubmit={handleCandidateSearch} className="relative flex-1 min-w-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
          <input
            type="search"
            aria-label="Find Candidate"
            placeholder="Find Candidate"
            value={candidateQuery}
            onChange={(e) => setCandidateQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-2.5 py-1.5 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:bg-white transition-colors"
          />
        </form>

        {/* Right: Credits -> Notification -> Profile */}
        <div className="flex items-center gap-1.5 relative shrink-0">
          <Link
            to="/recruiter/payments"
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-extrabold text-indigo-600"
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
            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors cursor-pointer relative"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center leading-none border-2 border-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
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

          {showNotifications && (
            <RecruiterNotificationPanel isMobile onClose={() => setShowNotifications(false)} />
          )}

          {showAccountMenu && (
            <RecruiterAccountMenu isMobile onClose={() => setShowAccountMenu(false)} />
          )}
        </div>
      </header>

      {/* Remaining Navigation Slide-Out Drawer for Mobile */}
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
            className="w-72 max-w-[82vw] bg-white h-full flex flex-col shadow-2xl border-r border-slate-200 overflow-y-auto pb-20"
          >
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
              <span className="text-sm font-black text-slate-900 tracking-tight">Menu</span>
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
              {MOBILE_DRAWER_ITEMS.map((item) => {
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
        </div>
      )}
    </div>
  );
}
