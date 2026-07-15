import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Camera, LayoutDashboard, FolderOpen, Package, List, Menu, X, LogOut, ScanSearch, ArrowLeftRight } from 'lucide-react';
import { User } from '../types';

interface Props {
  user: User;
  onLogout: () => void;
  children: ReactNode;
}

const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/live', label: 'Live Scan', icon: ScanSearch },
  { path: '/scan', label: 'Scan', icon: Camera },
  { path: '/scans', label: 'Scans', icon: List },
  { path: '/compare', label: 'Compare', icon: ArrowLeftRight },
  { path: '/productions', label: 'Productions', icon: FolderOpen },
  { path: '/equipment', label: 'Equipment', icon: Package },
];

const TICKER = [
  'GRIPSCAN',
  'AI EQUIPMENT MANIFEST',
  'EVERY ITEM ACCOUNTED FOR',
  'FILM & TV PRODUCTION',
  'INDUSTRIAL INVENTORY 2.0',
];

export default function Layout({ user, onLogout, children }: Props) {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      {/* tape stripe */}
      <div className="h-[3px] bg-grip-500" />

      <header className="bg-gray-950/80 backdrop-blur-md border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="w-8 h-8 bg-grip-500 rounded-sm flex items-center justify-center transition-transform duration-200 group-hover:rotate-6">
              <Camera className="w-5 h-5 text-black" />
            </span>
            <span className="display text-xl leading-none pt-0.5">
              GRIPSCAN<span className="text-grip-500">.</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item, i) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`relative flex items-baseline gap-1.5 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.18em] transition-colors duration-200 ${
                    active ? 'text-gray-100' : 'text-gray-500 hover:text-gray-200'
                  }`}
                >
                  <span className={active ? 'text-grip-500' : 'text-gray-700'}>
                    0{i + 1}
                  </span>
                  {item.label}
                  {active && (
                    <span className="absolute left-3 right-3 -bottom-[13px] h-[2px] bg-grip-500" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium leading-tight">{user.fullName}</p>
              <p className="label-mono">{user.role}</p>
            </div>
            <button
              onClick={onLogout}
              className="p-2 text-gray-500 hover:text-grip-400 border border-transparent hover:border-gray-800 rounded-sm transition-colors"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden p-2 text-gray-400 hover:text-gray-200"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-gray-800 px-4 py-3 bg-gray-950/95 backdrop-blur-md">
            {navItems.map((item, i) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-3 px-3 py-3 font-mono text-xs uppercase tracking-[0.18em] ${
                    active ? 'text-grip-400' : 'text-gray-500'
                  }`}
                >
                  <span className={active ? 'text-grip-500' : 'text-gray-700'}>0{i + 1}</span>
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
            <div className="border-t border-gray-800 mt-2 pt-2 flex items-center justify-between px-3 py-2">
              <div>
                <p className="text-sm font-medium">{user.fullName}</p>
                <p className="label-mono">{user.role}</p>
              </div>
              <button onClick={onLogout} className="text-gray-500 hover:text-grip-400">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8">{children}</main>

      {/* footer ticker (Il Capo marquee) */}
      <div className="hidden md:block hairline py-3 marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="inline-flex items-center gap-8">
              {TICKER.map((t) => (
                <span
                  key={`${copy}-${t}`}
                  className="font-mono text-[10px] uppercase tracking-[0.3em] text-gray-600 inline-flex items-center gap-8"
                >
                  {t} <span className="text-grip-600">▪</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-gray-950/90 backdrop-blur-md border-t border-gray-800 z-50">
        <div className="flex justify-around py-2">
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center gap-1 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] ${
                  active ? 'text-grip-400' : 'text-gray-600'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
