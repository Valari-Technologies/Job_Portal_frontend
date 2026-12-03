import { useState, useEffect } from 'react';
import { X, ChevronDown, ChevronUp } from 'lucide-react';
import logoJobz from '../../../assets/logo-jobz.png';

export default function SuperAdminMobileDrawer({ isOpen, onClose, activeItem, onItemClick }) {

  const menuGroups = [
    {
      group: 'ADMINS',
      items: [
        { id: 'admins', label: 'Admin', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' }
      ]
    },
    {
      group: 'MANAGEMENT',
      items: [
        { id: 'candidates', label: 'Candidates', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
        { id: 'employers', label: 'Employers', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' }
      ]
    },
    {
      group: 'MODERATION',
      items: [
        { id: 'employer-verification', label: 'Employer verification', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
        { id: 'job-review', label: 'Job review', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 00-2 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' }
      ]
    },
    {
      group: 'CATALOG',
      items: [
        { id: 'categories', label: 'Categories', icon: 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z' },
        { id: 'locations', label: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z' },
        { id: 'skills', label: 'Skills', icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' }
      ]
    },
    {
      group: 'COMMUNICATION',
      items: [
        { id: 'reports', label: 'Reports', icon: 'M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9' },
        { id: 'notifications', label: 'Notifications', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' }
      ]
    },
    {
      group: 'INSIGHTS',
      items: [
        { id: 'analytics', label: 'Analytics', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' }
      ]
    },
    {
      group: 'SYSTEM',
      items: [
        { id: 'audit', label: 'Audit & security', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z' }
      ]
    }
  ];

  const activeGroupName = activeItem === 'overview'
    ? null
    : (menuGroups.find(g => g.items.some(item => item.id === activeItem))?.group ?? null);

  // Track expanded groups (auto-expands activeItem's group on navigation)
  const [manualGroupsState, setManualGroupsState] = useState(null);
  const expandedGroups = manualGroupsState && manualGroupsState.forItem === activeItem
    ? manualGroupsState.groups
    : (activeGroupName ? { [activeGroupName]: true } : {});

  const toggleGroup = (groupName) => {
    setManualGroupsState({
      forItem: activeItem,
      groups: {
        ...expandedGroups,
        [groupName]: !expandedGroups[groupName]
      }
    });
  };

  // Lock and clean up body scroll bar
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Handle Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Close drawer if screen resizes to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        onClose();
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex lg:hidden font-sans">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/40 transition-opacity duration-300"
        onClick={onClose}
      />

      {/* Drawer Container Panel */}
      <nav 
        role="dialog"
        aria-modal="true"
        aria-label="Navigation Menu"
        className="relative flex flex-col bg-white h-full w-[320px] max-w-[86vw] shadow-2xl z-[70] transition-transform duration-300 ease-in-out transform translate-x-0 overflow-y-auto"
      >
        {/* Drawer Header */}
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100 sticky top-0 bg-white z-10 shrink-0">
          <div className="flex items-center gap-2.5">
            <img src={logoJobz} alt="TN Jobz Logo" className="h-8 w-auto object-contain shrink-0" />
            <div className="flex flex-col">
              <span className="font-black text-slate-800 text-[15px] tracking-wide leading-none">TN Jobz</span>
              <span className="text-[9px] font-bold text-slate-400 tracking-widest mt-0.5">SUPER ADMIN</span>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-2 -mr-2 rounded-lg text-slate-500 hover:bg-slate-50 hover:text-slate-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="h-5.5 w-5.5" />
          </button>
        </div>

        {/* Navigation list content */}
        <div className="flex-1 px-3.5 py-4 space-y-3">
          {/* Overview item link */}
          <button
            type="button"
            onClick={() => { onItemClick('overview'); onClose(); }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-3 py-3 text-[15px] font-bold transition-all min-h-[44px] ${
              activeItem === 'overview'
                ? 'bg-teal-600 text-white shadow-md'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <svg className="h-5.5 w-5.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>Overview</span>
          </button>

          {menuGroups.map((group, groupIdx) => {
            const isExpanded = !!expandedGroups[group.group];
            return (
              <div key={groupIdx} className="space-y-1">
                {/* Accordion Group Trigger Button */}
                <button
                  type="button"
                  onClick={() => toggleGroup(group.group)}
                  aria-expanded={isExpanded}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-3 text-[12px] font-bold text-slate-400 hover:bg-slate-50 uppercase tracking-wider min-h-[44px]"
                >
                  <span>{group.group}</span>
                  {isExpanded ? <ChevronUp className="h-4.5 w-4.5" /> : <ChevronDown className="h-4.5 w-4.5" />}
                </button>

                {/* Child List items */}
                {isExpanded && (
                  <div className="space-y-1 pl-1">
                    {group.items.map((item) => {
                      const isActive = activeItem === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => { onItemClick(item.id); onClose(); }}
                          className={`flex w-full items-center gap-3.5 rounded-xl px-3 py-3 text-[15px] font-bold transition-all min-h-[44px] ${
                            isActive
                              ? 'bg-teal-600 text-white shadow-md'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <svg className="h-5.5 w-5.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                          </svg>
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
