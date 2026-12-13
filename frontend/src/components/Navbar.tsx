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
    `inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-full transition-all cursor-pointer ${
      activeTab === tab
        ? 'bg-gray-900 text-white shadow-xs'
        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
    }`;

  return (
    <header className="bg-white/95 backdrop-blur-xs border-b border-gray-200 sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-gray-900 text-white flex items-center justify-center font-bold text-sm tracking-tighter">
              SP
            </div>
            <div className="text-left">
              <span className="font-semibold tracking-tight text-gray-900 text-base block leading-none">
                StagePass
              </span>
              <span className="text-[10px] text-gray-400 tracking-wider uppercase">
                Live Events
              </span>
            </div>
          </button>

          <nav className="flex items-center gap-1.5">
            <button onClick={() => setActiveTab('events')} className={navItemClass('events')}>
              <Calendar className="w-3.5 h-3.5" />
              <span>Explore</span>
            </button>

            <button onClick={() => setActiveTab('bookings')} className={navItemClass('bookings')}>
              <Ticket className="w-3.5 h-3.5" />
              <span>My Tickets</span>
            </button>

            {user.role === 'ADMIN' && (
              <button onClick={() => setActiveTab('admin')} className={navItemClass('admin')}>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center text-xs font-semibold">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="leading-tight">
              <span className="text-xs font-medium text-gray-900 block">{user.name}</span>
              <span className="text-[10px] uppercase tracking-wider text-gray-400">
                {user.role}
              </span>
            </div>
          </div>

          <button
            onClick={logout}
            title="Sign out"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-red-600 border border-gray-200 hover:border-red-200 bg-white px-3 py-1.5 rounded-full transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}