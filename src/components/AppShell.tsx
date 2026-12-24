import type { ReactNode } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Home,
  Layers,
  Mic,
  Stethoscope,
  User,
  Users,
} from 'lucide-react';
import type { DoctorNavTab, StudentNavTab, UserRole } from '../types';
import { DOCTOR_AVATAR_URL, STUDENT_AVATAR_URL } from '../data/demoData';
import { ImageWithFallback } from './ImageWithFallback';

interface AppShellProps {
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
  activeTab: DoctorNavTab | StudentNavTab;
  onSelectTab: (tab: DoctorNavTab | StudentNavTab) => void;
  pageTitle: string;
  breadcrumb?: string;
  headerAction?: ReactNode;
  studentName?: string;
  children: ReactNode;
}

const DOCTOR_NAV: { id: DoctorNavTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'sessions', label: 'Sessions', icon: Layers },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'profile', label: 'Profile', icon: User },
];

const STUDENT_NAV: { id: StudentNavTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'learning', label: 'Learning', icon: BookOpen },
  { id: 'revision', label: 'Revision', icon: ClipboardCheck },
  { id: 'profile', label: 'Profile', icon: User },
];

export function AppShell({
  role,
  onRoleChange,
  activeTab,
  onSelectTab,
  pageTitle,
  breadcrumb,
  headerAction,
  studentName = 'Alex Okonkwo',
  children,
}: AppShellProps) {
  const navItems = role === 'doctor' ? DOCTOR_NAV : STUDENT_NAV;
  const userName = role === 'doctor' ? 'Dr. Maya Patel' : studentName;
  const userMeta =
    role === 'doctor' ? 'Doctor / Educator' : 'Student / Learner';
  const userAvatar = role === 'doctor' ? DOCTOR_AVATAR_URL : STUDENT_AVATAR_URL;

  return (
    <div className="min-h-screen bg-[#F0FDF4] text-[#172554] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-[252px] md:shrink-0 md:flex-col md:justify-between bg-white border-r border-[#D7E5DD] sticky top-0 h-screen">
        <div className="flex flex-col p-5 gap-6">
          {/* Brand Wordmark */}
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white shrink-0">
              <Stethoscope className="h-5 w-5" strokeWidth={1.9} />
            </div>
            <span className="text-xl font-bold tracking-tight text-[#172554] whitespace-nowrap">
              WardLearn
            </span>
          </div>

          {/* Role Switcher */}
          <div>
            <p className="px-1 mb-2 text-xs font-medium text-[#334155]">
              Active role
            </p>
            <div
              role="group"
              aria-label="Select user role"
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F0FDF4] border border-[#D7E5DD]"
            >
              <button
                type="button"
                onClick={() => onRoleChange('doctor')}
                aria-pressed={role === 'doctor'}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer ${
                  role === 'doctor'
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-[#172554]/80 hover:text-[#172554] hover:bg-white/70'
                }`}
              >
                <Mic className="h-3.5 w-3.5 shrink-0" />
                Doctor
              </button>
              <button
                type="button"
                onClick={() => onRoleChange('student')}
                aria-pressed={role === 'student'}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer ${
                  role === 'student'
                    ? 'bg-[#172554] text-white shadow-xs'
                    : 'text-[#172554]/80 hover:text-[#172554] hover:bg-white/70'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                Student
              </button>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors text-left cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#E6F6F4] text-[#0F766E] font-semibold'
                      : 'text-[#334155] hover:bg-[#F7FCF9] hover:text-[#172554]'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      isActive ? 'text-[#0F766E]' : 'text-[#475569]'
                    }`}
                    strokeWidth={isActive ? 2.2 : 1.8}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Demo Notice & Profile */}
        <div className="p-5 flex flex-col gap-4 border-t border-[#E6F0EA]">
          <div className="rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] px-3 py-2.5">
            <p className="text-[11px] font-semibold tracking-wide text-[#172554]">
              DEMO DATA — NOT FOR REAL PATIENTS
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
              Fictional or authorized teaching only. Audio is temporary and discarded after transcription.
            </p>
          </div>
          <div className="flex items-center gap-3 px-1">
            <ImageWithFallback
              src={userAvatar}
              alt={userName}
              fallbackLabel={userName[0]}
              className="h-9 w-9 rounded-full object-cover object-top shrink-0 border border-[#D7E5DD]"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#172554] truncate">
                {userName}
              </p>
              <p className="text-xs text-[#475569] truncate">{userMeta}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Sticky Header (52px <= 15% combined with 64px bottom nav) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-[#D7E5DD] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F766E] text-white shrink-0">
            <Stethoscope className="h-4 w-4" strokeWidth={2} />
          </div>
          <span className="text-base font-bold tracking-tight text-[#172554] whitespace-nowrap">
            WardLearn
          </span>
        </div>
        <div
          role="group"
          aria-label="Switch role"
          className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F0FDF4] border border-[#D7E5DD] shrink-0"
        >
          <button
            type="button"
            onClick={() => onRoleChange('doctor')}
            aria-pressed={role === 'doctor'}
            className={`px-2.5 py-1 min-h-[32px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              role === 'doctor'
                ? 'bg-[#0F766E] text-white'
                : 'text-[#334155]'
            }`}
          >
            Doctor
          </button>
          <button
            type="button"
            onClick={() => onRoleChange('student')}
            aria-pressed={role === 'student'}
            className={`px-2.5 py-1 min-h-[32px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              role === 'student'
                ? 'bg-[#172554] text-white'
                : 'text-[#334155]'
            }`}
          >
            Student
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Contextual Header */}
        <header className="hidden md:flex items-center justify-between gap-8 px-8 h-[68px] bg-white/85 backdrop-blur-sm border-b border-[#D7E5DD] sticky top-0 z-20">
          <div className="min-w-0">
            {breadcrumb && (
              <p className="text-xs font-medium text-[#475569] truncate">
                {breadcrumb}
              </p>
            )}
            <h1 className="text-lg font-semibold text-[#172554] tracking-tight truncate">
              {pageTitle}
            </h1>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <span className="text-xs font-medium text-[#334155] whitespace-nowrap">
              {role === 'doctor' ? 'Educator Workspace' : 'Student Workspace'}
            </span>
            {headerAction}
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 px-4 py-4 pb-24 md:px-8 md:py-7 md:pb-12 max-w-[1160px] w-full mx-auto">
          {/* Visible Demo Notice on Mobile (inline so it does not consume sticky cap) */}
          <div className="md:hidden mb-4 rounded-xl bg-white border border-[#D7E5DD] px-3.5 py-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wide text-[#172554]">
              DEMO DATA — NOT FOR REAL PATIENTS
            </span>
            <span className="text-[11px] text-[#475569] whitespace-nowrap">
              {role === 'doctor' ? 'Doctor view' : 'Student view'}
            </span>
          </div>

          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (64px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#D7E5DD] grid grid-cols-4 items-center px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#0F766E] font-semibold'
                  : 'text-[#475569] hover:text-[#172554]'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.75} />
              <span className="text-[11px] leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
