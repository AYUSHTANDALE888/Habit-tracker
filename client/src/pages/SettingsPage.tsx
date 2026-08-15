import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LogOut, User, Moon, Bell, Settings, Download, ChevronRight, Trophy } from 'lucide-react';

const SettingsPage = () => {
    const { user, logout, updateProfile } = useAuth();
    const { isDarkMode, toggleTheme } = useTheme();
    const [isEditing, setIsEditing] = useState(false);
    const [fullName, setFullName] = useState(user?.fullName || '');
    const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
    const [loading, setLoading] = useState(false);
    const [msg, setMsg] = useState({ type: '', text: '' });

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setMsg({ type: '', text: '' });
        try {
            await updateProfile({ fullName, avatarUrl });
            setMsg({ type: 'success', text: 'Profile updated successfully' });
            setIsEditing(false);
        } catch (error) {
            setMsg({ type: 'error', text: 'Failed to update profile' });
        } finally {
            setLoading(false);
        }
    };

    const handleExportData = () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(user, null, 2));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "habit_tracker_data.json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    };

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <h1 className="text-2xl font-bold text-text-primary">Settings</h1>

            {/* Profile Section */}
            <div className="rounded-xl bg-surface shadow-sm border border-border overflow-hidden">
                <div className="p-6 border-b border-border">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                            <User className="h-5 w-5" />
                            Profile Settings
                        </h2>
                        {!isEditing && (
                            <button
                                onClick={() => setIsEditing(true)}
                                className="text-sm text-primary hover:text-blue-600 font-medium"
                            >
                                Edit Profile
                            </button>
                        )}
                    </div>

                    {msg.text && (
                        <div className={`p-4 rounded-lg mb-4 ${msg.type === 'success' ? 'bg-green-50 text-green-800 dark:bg-green-900/30 dark:text-green-200' : 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-200'}`}>
                            {msg.text}
                        </div>
                    )}

                    {isEditing ? (
                        <form onSubmit={handleUpdateProfile} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-text-secondary mb-1">Full Name</label>
                                <input
                                    type="text"
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className="block w-full rounded-lg border border-border bg-input text-text-primary px-3 py-2 focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-shadow"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-text-secondary mb-1">Avatar URL</label>
                                <input
                                    type="url"
                                    value={avatarUrl}
                                    onChange={(e) => setAvatarUrl(e.target.value)}
                                    placeholder="https://example.com/avatar.jpg"
                                    className="block w-full rounded-lg border border-border bg-input text-text-primary px-3 py-2 focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-shadow"
                                />
                            </div>
                            <div className="flex gap-3 justify-end">
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className="px-4 py-2 rounded-lg text-sm font-medium text-text-secondary hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-4 py-2 rounded-lg text-sm font-medium bg-primary text-white hover:bg-blue-600 transition-colors disabled:opacity-50"
                                >
                                    {loading ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="flex items-center gap-6">
                            {user?.avatarUrl ? (
                                <img src={user.avatarUrl} alt="Avatar" className="h-20 w-20 rounded-full object-cover border-2 border-primary" />
                            ) : (
                                <div className="h-20 w-20 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                                    <User className="h-10 w-10 text-gray-400" />
                                </div>
                            )}
                            <div>
                                <h3 className="text-xl font-bold text-text-primary">{user?.fullName || 'User'}</h3>
                                <p className="text-text-secondary">{user?.email}</p>
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                                        {user?.subscriptionTier} Plan
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[10px] text-text-secondary font-semibold bg-background border border-border px-2.5 py-0.5 rounded-full">
                                        <Trophy className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                                        Member since Aug 2026
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Preferences Section */}
            <div className="rounded-xl bg-surface shadow-sm border border-border overflow-hidden">
                <div className="p-6 border-b border-border">
                    <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
                        <Settings className="h-5 w-5" />
                        Preferences
                    </h2>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                                    <Moon className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="font-medium text-text-primary">Dark Mode</p>
                                    <p className="text-xs text-text-secondary">Toggle application theme</p>
                                </div>
                            </div>
                            <button
                                onClick={toggleTheme}
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isDarkMode ? 'bg-primary' : 'bg-gray-200'}`}
                            >
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isDarkMode ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                                    <Bell className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="font-medium text-text-primary">Notifications</p>
                                    <p className="text-xs text-text-secondary">Receive daily reminders</p>
                                </div>
                            </div>
                            <button className="relative inline-flex h-6 w-11 items-center rounded-full bg-primary opacity-50 cursor-not-allowed">
                                <span className="translate-x-6 inline-block h-4 w-4 transform rounded-full bg-white transition" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Data & Security Section */}
            <div className="rounded-xl bg-surface shadow-sm border border-border overflow-hidden">
                <div className="p-6">
                    <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
                        <Download className="h-5 w-5" />
                        Data & Security
                    </h2>
                    <div className="space-y-3">
                        <button
                            onClick={handleExportData}
                            className="flex w-full items-center justify-between p-3 rounded-lg border border-border hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors group"
                        >
                            <div className="flex items-center gap-3">
                                <Download className="h-5 w-5 text-text-secondary group-hover:text-primary transition-colors" />
                                <div className="text-left">
                                    <p className="font-medium text-text-primary">Export Data</p>
                                    <p className="text-xs text-text-secondary">Download a copy of your data</p>
                                </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-text-secondary" />
                        </button>

                        <div className="pt-4 mt-4 border-t border-border">
                            <button
                                onClick={logout}
                                className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-600 hover:bg-red-100 dark:bg-red-900/20 dark:border-red-900/30 dark:text-red-400 dark:hover:bg-red-900/40 transition-colors font-medium"
                            >
                                <LogOut className="h-4 w-4" />
                                Sign Out
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="text-center text-xs text-text-secondary pt-4">
                Habit Tracker v1.0.0 • Built with ❤️
            </div>
        </div>
    );
};

export default SettingsPage;
