import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
    CalendarDays,
    CheckSquare,
    BarChart2,
    CalendarRange,
    SlidersHorizontal,
    LogOut,
    Loader2,
    Moon,
    Sun,
    Menu,
    X,
    ChevronRight,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getUserInitials } from '../lib/dates';
import { collapseVariants, NAV_PILL_TRANSITION, pageVariants } from '../lib/motion';
import { BrandMark } from './ui/BrandMark';
import { LoadingState } from './ui/StateViews';

const NAV_ITEMS = [
    { name: 'Dashboard', href: '/', icon: CalendarDays },
    { name: 'Habits', href: '/habits', icon: CheckSquare },
    { name: 'Statistics', href: '/stats', icon: BarChart2 },
    { name: 'Habit Board', href: '/board', icon: CalendarRange },
    { name: 'Settings', href: '/settings', icon: SlidersHorizontal },
];

const Layout = () => {
    const { user, logout, loggingOut } = useAuth();
    const { isDarkMode, toggleTheme } = useTheme();
    const location = useLocation();
    const [openForPath, setOpenForPath] = useState<string | null>(null);
    const mobileMenuOpen = openForPath === location.pathname;
    const mobileMenuBtnRef = useRef<HTMLButtonElement>(null);
    const firstMobileLinkRef = useRef<HTMLAnchorElement>(null);

    useEffect(() => {
        if (!mobileMenuOpen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const frameId = window.requestAnimationFrame(() => {
            firstMobileLinkRef.current?.focus();
        });

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpenForPath(null);
                window.requestAnimationFrame(() => {
                    mobileMenuBtnRef.current?.focus();
                });
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.cancelAnimationFrame(frameId);
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [mobileMenuOpen]);

    const isItemActive = (href: string) => {
        if (href === '/') return location.pathname === '/';
        return location.pathname === href || location.pathname.startsWith(`${href}/`);
    };

    const isProfileActive = location.pathname === '/profile';
    const displayName = user?.fullName?.trim() || user?.email || 'Account';
    const planLabel = user?.subscriptionTier === 'premium' ? 'Premium plan' : 'Free plan';
    const initials = getUserInitials(user?.fullName, user?.email);

    return (
        <div className="min-h-screen flex flex-col md:flex-row bg-page text-main">
            {/* Desktop Left Navigation Rail */}
            <aside className="hidden md:flex md:w-60 shrink-0 flex-col justify-between border-r-[1.5px] border-border-token bg-sidebar min-h-screen sticky top-0 max-h-screen">
                <div>
                    <div className="h-16 px-6 flex items-center border-b-[1.5px] border-border-token">
                        <Link
                            to="/"
                            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                        >
                            <BrandMark size="sm" />
                        </Link>
                    </div>

                    <LayoutGroup id="sidebar-nav">
                        <nav className="p-3.5 flex flex-col gap-1" aria-label="Primary">
                            {NAV_ITEMS.map((item) => {
                                const active = isItemActive(item.href);
                                return (
                                    <Link
                                        key={item.name}
                                        to={item.href}
                                        aria-current={active ? 'page' : undefined}
                                        className={clsx(
                                            'relative flex items-center gap-3 rounded border border-transparent px-3.5 py-2.5 text-sm font-semibold transition-colors duration-150',
                                            active ? 'text-main' : 'text-secondary hover:bg-subtle/70 hover:text-main'
                                        )}
                                    >
                                        {active && (
                                            <motion.span
                                                layoutId="sidebar-active-pill"
                                                transition={NAV_PILL_TRANSITION}
                                                className="absolute inset-0 rounded border border-border-token bg-card"
                                                aria-hidden="true"
                                            >
                                                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-accent" />
                                            </motion.span>
                                        )}
                                        <item.icon
                                            className={clsx(
                                                'relative z-10 h-[18px] w-[18px] shrink-0 transition-colors duration-150',
                                                active ? 'text-accent-text' : 'text-muted'
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span className="relative z-10">{item.name}</span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </LayoutGroup>
                </div>

                {/* Desktop Footer: Theme + Profile Link + Separate Logout */}
                <div className="flex flex-col gap-2.5 p-3.5 border-t-[1.5px] border-border-token">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label={isDarkMode ? 'Switch to Warm White light theme' : 'Switch to Charcoal dark theme'}
                        className="flex items-center justify-between w-full rounded border border-transparent px-3 py-2 text-xs font-semibold text-secondary hover:border-border-token hover:bg-subtle hover:text-main transition-[background-color,border-color,color,transform] duration-150 active:translate-y-[1px] active:duration-100 cursor-pointer"
                    >
                        <span className="flex items-center gap-2.5">
                            <AnimatePresence mode="wait" initial={false}>
                                <motion.span
                                    key={isDarkMode ? 'moon' : 'sun'}
                                    initial={{ opacity: 0, rotate: -20, scale: 0.85 }}
                                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                                    exit={{ opacity: 0, rotate: 20, scale: 0.85 }}
                                    transition={{ duration: 0.16, ease: 'easeOut' }}
                                    className="flex items-center text-secondary"
                                >
                                    {isDarkMode ? (
                                        <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    ) : (
                                        <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    )}
                                </motion.span>
                            </AnimatePresence>
                            <span>{isDarkMode ? 'Charcoal' : 'Warm White'}</span>
                        </span>
                        <span className="font-mono text-[11px] text-muted uppercase">{isDarkMode ? 'Dark' : 'Light'}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                        <Link
                            to="/profile"
                            aria-current={isProfileActive ? 'page' : undefined}
                            aria-label={`View profile for ${displayName}`}
                            className={clsx(
                                'group relative flex flex-1 items-center justify-between gap-2 min-w-0 rounded border px-2.5 py-2 transition-[background-color,border-color,transform] duration-150 active:translate-y-[1px] active:duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                                isProfileActive
                                    ? 'border-border-token bg-card'
                                    : 'border-border-token/80 bg-subtle/50 hover:border-border-token hover:bg-subtle'
                            )}
                        >
                            {isProfileActive && (
                                <span
                                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-accent"
                                    aria-hidden="true"
                                />
                            )}
                            <div className="flex items-center gap-2.5 min-w-0">
                                {user?.avatarUrl ? (
                                    <img
                                        src={user.avatarUrl}
                                        alt={displayName}
                                        className="h-8 w-8 shrink-0 rounded border border-border-token object-cover"
                                    />
                                ) : (
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-border-token bg-card font-mono text-xs font-bold text-main">
                                        {initials}
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-main truncate">{displayName}</p>
                                    <p className="font-mono text-[11px] text-muted truncate">{planLabel}</p>
                                </div>
                            </div>
                            <ChevronRight
                                className={clsx(
                                    'h-3.5 w-3.5 shrink-0 transition-[transform,color] duration-150 group-hover:translate-x-0.5',
                                    isProfileActive ? 'text-accent-text' : 'text-muted group-hover:text-main'
                                )}
                                aria-hidden="true"
                            />
                        </Link>

                        <button
                            type="button"
                            onClick={() => void logout()}
                            disabled={loggingOut}
                            aria-busy={loggingOut || undefined}
                            aria-label={loggingOut ? 'Signing out' : 'Sign out'}
                            title={loggingOut ? 'Signing out…' : 'Sign out'}
                            className="flex h-10 w-9 shrink-0 items-center justify-center rounded border border-transparent text-muted hover:border-border-token hover:bg-card hover:text-main transition-[background-color,border-color,color,transform] duration-150 active:translate-y-[1px] active:duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                        >
                            {loggingOut ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <LogOut className="h-4 w-4" aria-hidden="true" />
                            )}
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile Top Header */}
            <header className="md:hidden sticky top-0 z-30 border-b-[1.5px] border-border-token bg-sidebar">
                <div className="h-14 px-4 flex items-center justify-between gap-3">
                    <Link to="/" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded">
                        <BrandMark size="sm" />
                    </Link>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                            className="flex h-9 w-9 items-center justify-center rounded border-[1.5px] border-border-token bg-card text-secondary hover:text-main transition-[background-color,border-color,transform] duration-150 active:translate-y-[1px] active:duration-100 cursor-pointer"
                        >
                            {isDarkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                        </button>
                        <button
                            ref={mobileMenuBtnRef}
                            type="button"
                            onClick={() =>
                                setOpenForPath((prev) => (prev === location.pathname ? null : location.pathname))
                            }
                            aria-expanded={mobileMenuOpen}
                            aria-controls="mobile-nav-drawer"
                            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                            className="flex h-9 w-9 items-center justify-center rounded border-[1.5px] border-border-token bg-card text-main transition-[background-color,border-color,transform] duration-150 active:translate-y-[1px] active:duration-100 cursor-pointer"
                        >
                            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                        </button>
                    </div>
                </div>

                {/* Mobile Drawer Backdrop */}
                {mobileMenuOpen && (
                    <div
                        className="fixed inset-0 top-14 bg-black/40 z-[-1] md:hidden"
                        aria-hidden="true"
                        onClick={() => setOpenForPath(null)}
                    />
                )}

                {/* Mobile Collapsible Navigation */}
                <AnimatePresence initial={false}>
                    {mobileMenuOpen && (
                        <motion.div
                            id="mobile-nav-drawer"
                            key="mobile-nav-drawer"
                            role="region"
                            aria-label="Mobile navigation"
                            variants={collapseVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            className="overflow-hidden border-t-[1.5px] border-border-token bg-sidebar shadow-sm"
                        >
                            <div className="px-4 py-3 space-y-3">
                                <nav className="flex flex-col gap-1" aria-label="Mobile Primary">
                                    {NAV_ITEMS.map((item, idx) => {
                                        const active = isItemActive(item.href);
                                        return (
                                            <Link
                                                key={item.name}
                                                ref={idx === 0 ? firstMobileLinkRef : undefined}
                                                to={item.href}
                                                onClick={() => setOpenForPath(null)}
                                                aria-current={active ? 'page' : undefined}
                                                className={clsx(
                                                    'relative flex items-center gap-3 rounded border px-3 py-2 text-sm font-semibold transition-colors duration-150',
                                                    active
                                                        ? 'border-border-token bg-card text-main'
                                                        : 'border-transparent text-secondary hover:bg-subtle hover:text-main'
                                                )}
                                            >
                                                {active && (
                                                    <span
                                                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-accent"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                <item.icon
                                                    className={clsx('h-[18px] w-[18px]', active ? 'text-accent-text' : 'text-muted')}
                                                    aria-hidden="true"
                                                />
                                                <span>{item.name}</span>
                                            </Link>
                                        );
                                    })}
                                </nav>

                                <div className="pt-2.5 border-t border-border-token flex items-center justify-between gap-2">
                                    <Link
                                        to="/profile"
                                        onClick={() => setOpenForPath(null)}
                                        aria-current={isProfileActive ? 'page' : undefined}
                                        className={clsx(
                                            'flex flex-1 items-center justify-between gap-2 min-w-0 rounded border px-2.5 py-2 transition-colors duration-150',
                                            isProfileActive
                                                ? 'border-border-token bg-card'
                                                : 'border-transparent hover:bg-subtle'
                                        )}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            {user?.avatarUrl ? (
                                                <img
                                                    src={user.avatarUrl}
                                                    alt={displayName}
                                                    className="h-8 w-8 shrink-0 rounded border border-border-token object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-border-token bg-card font-mono text-xs font-bold text-main">
                                                    {initials}
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <p className="text-xs font-semibold text-main truncate">{displayName}</p>
                                                <p className="font-mono text-[11px] text-muted truncate">{planLabel}</p>
                                            </div>
                                        </div>
                                        <ChevronRight className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                                    </Link>
                                    <button
                                        type="button"
                                        disabled={loggingOut}
                                        aria-busy={loggingOut || undefined}
                                        onClick={() => {
                                            setOpenForPath(null);
                                            void logout();
                                        }}
                                        className="inline-flex items-center gap-1.5 rounded border-[1.5px] border-danger bg-danger-bg px-3 py-2 text-xs font-semibold text-danger-text transition-transform duration-100 active:translate-y-[1px] shrink-0 cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                                    >
                                        {loggingOut ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                        ) : (
                                            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                                        )}
                                        <span>{loggingOut ? 'Signing out…' : 'Sign out'}</span>
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </header>

            {/* Main Content with Subtle Route Page Transitions */}
            <main className="flex-1 min-w-0 overflow-x-clip px-4 py-6 sm:px-6 md:px-10 md:py-10">
                <motion.div
                    key={location.pathname}
                    variants={pageVariants}
                    initial="initial"
                    animate="animate"
                    className="mx-auto w-full min-w-0 max-w-[920px]"
                >
                    <Suspense fallback={<LoadingState label="Loading page…" />}>
                        <Outlet />
                    </Suspense>
                </motion.div>
            </main>
        </div>
    );
};

export default Layout;
