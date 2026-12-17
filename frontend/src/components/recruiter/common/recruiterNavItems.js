import {
  LayoutDashboard,
  BarChart3,
  Briefcase,
  FileText,
  Users,
  Calendar,
  CreditCard,
  Building2,
  User,
  UserSearch,
} from 'lucide-react';

export const RECRUITER_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/recruiter/dashboard' },
  { id: 'jobs', label: 'Jobs', icon: Briefcase, path: '/recruiter/jobs' },
  { id: 'applications', label: 'Applications', icon: FileText, path: '/recruiter/applications' },
  { id: 'candidates', label: 'Candidates', icon: Users, path: '/recruiter/candidates' },
  { id: 'candidate-search', label: 'Find Candidates', icon: UserSearch, path: '/recruiter/candidate-search' },
  { id: 'interviews', label: 'Interviews', icon: Calendar, path: '/recruiter/interviews' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, path: '/recruiter/analytics' },
  { id: 'payments', label: 'Payments', icon: CreditCard, path: '/recruiter/payments' },
  { id: 'company-profile', label: 'Company Profile', icon: Building2, path: '/recruiter/company-profile' },
  { id: 'profile', label: 'My Profile', icon: User, path: '/recruiter/profile' },
];
