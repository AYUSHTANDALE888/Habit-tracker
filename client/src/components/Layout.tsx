import { useEffect, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
    CalendarDays,
    CheckSquare,
    BarChart2,
    CalendarRange,
    SlidersHorizontal,
    LogOut,
    Moon,
    Sun,
    Menu,
    X,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getUserInitials } from '../lib/dates';
import { BrandMark } from './ui/BrandMark';

const NAV_ITEMS = [
    { name: 'Dashboard', href: '/', icon: CalendarDays },
    { name: 'Habits', href: '/habits', icon: CheckSquare },
    { name: 'Stats', href: '/stats', icon: BarChart2 },
    { name: 'Habit Board', href: '/board', icon: CalendarRange },
    { name: 'Settings', href: '/settings', icon: SlidersHorizontal },
];

const Layout = () => {
    const { user, logout } = useAuth();
    const { isDarkMode, toggleTheme } = useTheme();
    const location = useLocation();
    const [openForPath, setOpenForPath] = useState<string | null>(null);
    const mobileMenuOpen = openForPath === location.pathname;

    useEffect(() => {
        if (!mobileMenuOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpenForPath(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [mobileMenuOpen]);

    const isItemActive = (href: string) => {
        if (href === '/') return location.pathname === '/';
        return location.pathname === href || location.pathname.startsWith(`${href}/`);
    };

    const displayName = user?.fullName?.trim() || user?.email || 'Account';
    const planLabel = user?.subscriptionTier === 'premium' ? 'Premium plan' : 'Free plan';
    const initials = getUserInitials(user?.fullName, user?.email);

    return (
        <div className="min-h-screen flex flex-col md:flex-row bg-page text-main">
            {/* Desktop Left Navigation Rail */}
            <aside className="hidden md:flex md:w-60 shrink-0 flex-col justify-between border-r-[1.5px] border-warm-border bg-sidebar min-h-screen sticky top-0 max-h-screen">
                <div>
                    <div className="h-16 px-6 flex items-center border-b-[1.5px] border-warm-border">
                        <Link
                            to="/"
                            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ochre rounded"
                        >
                            <BrandMark size="sm" />
                        </Link>
                    </div>

                    <nav className="p-4 flex flex-col gap-1.5" aria-label="Primary">
                        {NAV_ITEMS.map((item) => {
                            const active = isItemActive(item.href);
                            return (
                                <Link
                                    key={item.name}
                                    to={item.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={clsx(
                                        'flex items-center gap-3 rounded border-[1.5px] px-3.5 py-2 text-sm font-semibold transition-colors duration-100',
                                        active
                                            ? 'border-ink bg-card text-main'
                                            : 'border-transparent text-muted hover:bg-subtle hover:text-main'
                                    )}
                                >
                                    <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                                    <span>{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                {/* Desktop Footer: Theme + User + Logout */}
                <div className="flex flex-col gap-3 p-4 border-t-[1.5px] border-warm-border">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label={isDarkMode ? 'Switch to Warm Stone light theme' : 'Switch to Dark Stone theme'}
                        className="flex items-center justify-between w-full rounded border-[1.5px] border-transparent px-3 py-2 text-xs font-semibold text-muted hover:border-warm-border hover:bg-card hover:text-main transition-colors cursor-pointer"
                    >
                        <span className="flex items-center gap-2.5">
                            {isDarkMode ? (
                                <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            ) : (
                                <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
                            )}
                            <span>{isDarkMode ? 'Dark Stone' : 'Warm Stone'}</span>
                        </span>
                        <span className="font-mono text-[11px] uppercase">{isDarkMode ? 'Dark' : 'Light'}</span>
                    </button>

                    <div className="flex items-center justify-between gap-2.5 px-1 pt-1">
                        <div className="flex items-center gap-2.5 min-w-0">
                            {user?.avatarUrl ? (
                                <img
                                    src={user.avatarUrl}
                                    alt={displayName}
                                    className="h-8 w-8 shrink-0 rounded border-[1.5px] border-warm-border object-cover"
                                />
                            ) : (
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border-[1.5px] border-warm-border bg-card font-mono text-xs text-main">
                                    {initials}
                                </div>
                            )}
                            <div className="min-w-0">
                                <p className="text-xs font-semibold text-main truncate">{displayName}</p>
                                <p className="font-mono text-[11px] text-muted truncate">{planLabel}</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => void logout()}
                            aria-label="Sign out"
                            title="Sign out"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border-[1.5px] border-transparent text-muted hover:border-warm-border hover:bg-card hover:text-main transition-colors cursor-pointer"
                        >
                            <LogOut className="h-4 w-4" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile Top Header */}
            <header className="md:hidden sticky top-0 z-30 border-b-[1.5px] border-warm-border bg-sidebar">
                <div className="h-14 px-4 flex items-center justify-between gap-3">
                    <Link to="/" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ochre rounded">
                        <BrandMark size="sm" />
                    </Link>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                            className="flex h-9 w-9 items-center justify-center rounded border-[1.5px] border-warm-border bg-card text-main cursor-pointer"
                        >
                            {isDarkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                setOpenForPath((prev) => (prev === location.pathname ? null : location.pathname))
                            }
                            aria-expanded={mobileMenuOpen}
                            aria-controls="mobile-nav-drawer"
                            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                            className="flex h-9 w-9 items-center justify-center rounded border-[1.5px] border-warm-border bg-card text-main cursor-pointer"
                        >
                            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                        </button>
                    </div>
                </div>

                {/* Mobile Collapsible Navigation */}
                {mobileMenuOpen && (
                    <div
                        id="mobile-nav-drawer"
                        className="border-t-[1.5px] border-warm-border bg-sidebar px-4 py-3 space-y-3"
                    >
                        <nav className="flex flex-col gap-1" aria-label="Mobile Primary">
                            {NAV_ITEMS.map((item) => {
                                const active = isItemActive(item.href);
                                return (
                                    <Link
                                        key={item.name}
                                        to={item.href}
                                        onClick={() => setOpenForPath(null)}
                                        aria-current={active ? 'page' : undefined}
                                        className={clsx(
                                            'flex items-center gap-3 rounded border-[1.5px] px-3 py-2 text-sm font-semibold',
                                            active
                                                ? 'border-ink bg-card text-main'
                                                : 'border-transparent text-muted hover:bg-subtle hover:text-main'
                                        )}
                                    >
                                        <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                                        <span>{item.name}</span>
                                    </Link>
                                );
                            })}
                        </nav>

                        <div className="pt-2.5 border-t border-warm-border flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border-[1.5px] border-warm-border bg-card font-mono text-xs text-main">
                                    {initials}
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-main truncate">{displayName}</p>
                                    <p className="font-mono text-[11px] text-muted truncate">{planLabel}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setOpenForPath(null);
                                    void logout();
                                }}
                                className="inline-flex items-center gap-1.5 rounded border-[1.5px] border-danger bg-danger-bg px-3 py-1.5 text-xs font-semibold text-danger-text cursor-pointer"
                            >
                                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Sign out</span>
                            </button>
                        </div>
                    </div>
                )}
            </header>

            {/* Main Content */}
            <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 md:px-10 md:py-10">
                <div className="mx-auto max-w-[920px]">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default Layout;
