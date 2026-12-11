import { Link } from 'react-router-dom';
import { User, Bell, Shield, Users } from 'lucide-react';

export default function RecruiterSettingsNav({ activeTab }) {
  const navItems = [
    { id: 'general', label: 'General', icon: User, path: '/recruiter/settings/general' },
    { id: 'notifications', label: 'Notifications', icon: Bell, path: '/recruiter/settings/notifications' },
    { id: 'security', label: 'Security & 2FA', icon: Shield, path: '/recruiter/settings/security' },
    { id: 'team', label: 'Team', icon: Users, path: '/recruiter/settings/team' },
  ];

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 border-b border-slate-200 overflow-x-auto pb-0.5 no-scrollbar scroll-smooth font-sans" role="navigation" aria-label="Settings categories">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <Link
            key={item.id}
            to={item.path}
            className={`-mb-px shrink-0 flex items-center gap-2 px-3.5 sm:px-4 py-3 text-xs font-extrabold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
              isActive
                ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50 rounded-t-xl shadow-2xs'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50/50 rounded-t-xl'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
