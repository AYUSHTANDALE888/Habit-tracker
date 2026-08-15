import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LayoutDashboard, CheckSquare, BarChart2, Settings, LogOut, User as UserIcon, Moon, Sun, ClipboardList } from 'lucide-react';
import clsx from 'clsx';
import { useState } from 'react';

const Layout = () => {
    const { user, logout } = useAuth();
    const { isDarkMode, toggleTheme } = useTheme();
    const location = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const navItems = [
        { name: 'Dashboard', href: '/', icon: LayoutDashboard },
        { name: 'Habits', href: '/habits', icon: CheckSquare },
        { name: 'Stats', href: '/stats', icon: BarChart2 },
        { name: 'Habit Board', href: '/workforce', icon: ClipboardList },
        { name: 'Settings', href: '/settings', icon: Settings },
    ];

    return (
        <div className="flex h-screen bg-background text-text-primary transition-colors duration-200">
            {/* Sidebar */}
            <aside className="hidden w-64 flex-col border-r border-gray-200 dark:border-gray-800 bg-surface md:flex">
                <div className="flex h-16 items-center px-6 border-b border-gray-200 dark:border-gray-800">
                    <CheckSquare className="h-8 w-8 text-primary" />
                    <span className="ml-2 text-xl font-bold">HabitFlow</span>
                </div>

                <nav className="flex-1 space-y-1 px-4 py-4">
                    {navItems.map((item) => {
                        const isActive = location.pathname === item.href || (item.href !== '/' && location.pathname.startsWith(item.href));
                        return (
                            <Link
                                key={item.name}
                                to={item.href}
                                className={clsx(
                                    'flex items-center rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                                    isActive
                                        ? 'bg-blue-50 dark:bg-blue-900/20 text-primary'
                                        : 'text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-text-primary'
                                )}
                            >
                                <item.icon className="mr-3 h-5 w-5" />
                                {item.name}
                            </Link>
                        );
                    })}
                </nav>

                <div className="border-t border-gray-200 dark:border-gray-800 p-4">
                    <div className="flex flex-col space-y-4">
                        <button
                            onClick={toggleTheme}
                            className="flex items-center justify-between w-full rounded-lg px-4 py-2 text-sm font-medium text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                        >
                            <span className="flex items-center">
                                {isDarkMode ? <Moon className="mr-3 h-5 w-5" /> : <Sun className="mr-3 h-5 w-5" />}
                                {isDarkMode ? 'Dark Mode' : 'Light Mode'}
                            </span>
                        </button>

                        <div className="flex items-center pt-2">
                            {user?.avatarUrl ? (
                                <img src={user.avatarUrl} alt="Avatar" className="h-8 w-8 rounded-full" />
                            ) : (
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 dark:bg-gray-700">
                                    <UserIcon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                                </div>
                            )}
                            <div className="ml-3 overflow-hidden">
                                <p className="text-sm font-medium text-text-primary truncate">{user?.fullName || 'User'}</p>
                                <p className="text-xs text-text-secondary truncate">{user?.subscriptionTier === 'premium' ? 'Premium Plan' : 'Free Plan'}</p>
                            </div>
                            <button onClick={logout} className="ml-auto text-gray-400 hover:text-error transition-colors" title="Logout">
                                <LogOut className="h-5 w-5" />
                            </button>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <div className="flex flex-1 flex-col overflow-hidden">
                {/* Topbar (Mobile only mostly, or search) */}
                <header className="flex h-16 items-center justify-between border-b border-gray-200 dark:border-gray-800 bg-surface px-6 md:hidden">
                    <div className="flex items-center">
                        <CheckSquare className="h-6 w-6 text-primary" />
                        <span className="ml-2 font-bold text-text-primary">HabitFlow</span>
                    </div>
                    <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="text-text-secondary">
                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                        </svg>
                    </button>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <Outlet />
                </main>
            </div>

            {/* Mobile Menu Overlay */}
            {isMobileMenuOpen && (
                <div className="fixed inset-0 z-50 bg-black/50 md:hidden" onClick={() => setIsMobileMenuOpen(false)}>
                    <div className="absolute right-0 top-0 h-full w-64 bg-surface p-4 shadow-xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-6">
                            <span className="text-xl font-bold text-text-primary">Menu</span>
                            <button onClick={toggleTheme} className="p-2 text-text-secondary">
                                {isDarkMode ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                            </button>
                        </div>
                        <nav className="space-y-2">
                            {navItems.map((item) => (
                                <Link
                                    key={item.name}
                                    to={item.href}
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block p-3 rounded-lg text-lg font-medium text-text-primary hover:bg-gray-50 dark:hover:bg-gray-800"
                                >
                                    <span className="flex items-center">
                                        <item.icon className="mr-3 h-5 w-5" />
                                        {item.name}
                                    </span>
                                </Link>
                            ))}
                            <button onClick={logout} className="flex w-full items-center p-3 text-lg font-medium text-error hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg mt-4">
                                <LogOut className="mr-3 h-5 w-5" />
                                Logout
                            </button>
                        </nav>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Layout;
