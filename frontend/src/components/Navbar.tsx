import { Calendar, Ticket, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type ActiveTab = 'events' | 'bookings' | 'admin';

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
}

export function Navbar({ activeTab, setActiveTab }: NavbarProps) {
  const { user, logout } = useAuth();

  if (!user) return null;

  const navItemClass = (tab: ActiveTab) =>
    `inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
      activeTab === tab
        ? 'border-[#2563EB] text-[#2563EB]'
        : 'border-transparent text-gray-600 hover:text-gray-900'
    }`;

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB]" />
            <span className="font-semibold tracking-tight text-gray-900 text-base">
              EventDesk
            </span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            <button onClick={() => setActiveTab('events')} className={navItemClass('events')}>
              <Calendar className="w-4 h-4" />
              <span>Events</span>
            </button>

            <button onClick={() => setActiveTab('bookings')} className={navItemClass('bookings')}>
              <Ticket className="w-4 h-4" />
              <span>My Bookings</span>
            </button>

            {user.role === 'ADMIN' && (
              <button onClick={() => setActiveTab('admin')} className={navItemClass('admin')}>
                <ShieldCheck className="w-4 h-4" />
                <span>Admin</span>
              </button>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-right">
            <span className="text-sm text-gray-700 font-medium">{user.name}</span>
            <span
              className={`text-[11px] font-medium px-1.5 py-0.5 rounded-xs border ${
                user.role === 'ADMIN'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-gray-100 text-gray-600 border-gray-200'
              }`}
            >
              {user.role}
            </span>
          </div>

          <button
            onClick={logout}
            title="Sign out"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-red-600 border border-gray-200 hover:border-red-200 bg-white px-2.5 py-1.5 rounded-xs transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}