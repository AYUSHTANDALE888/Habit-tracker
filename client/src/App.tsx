import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import HabitsPage from './pages/HabitsPage';
import StatsPage from './pages/StatsPage';
import SettingsPage from './pages/SettingsPage';
import ProfilePage from './pages/ProfilePage';
import HabitAnalytics from './pages/HabitAnalytics';
import WorkforcePage from './pages/WorkforcePage';

const SessionSplash = () => (
    <div className="flex min-h-screen items-center justify-center bg-page px-6">
        <div className="flex items-center gap-3 rounded-md border-[1.5px] border-border-token bg-card px-5 py-3.5">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
            <span className="font-mono text-xs text-muted uppercase tracking-wider">Checking session…</span>
        </div>
    </div>
);

const ProtectedRoute = ({ children }: { children: ReactNode }) => {
    const { user, loading } = useAuth();

    if (loading) return <SessionSplash />;
    if (!user) return <Navigate to="/login" replace />;

    return children;
};

const PublicOnlyRoute = ({ children }: { children: ReactNode }) => {
    const { user, loading } = useAuth();

    if (loading) return <SessionSplash />;
    if (user) return <Navigate to="/" replace />;

    return children;
};

function App() {
    return (
        <MotionConfig reducedMotion="user">
            <Router>
                <AuthProvider>
                    <ThemeProvider>
                        <Routes>
                            <Route
                                path="/login"
                                element={
                                    <PublicOnlyRoute>
                                        <Login />
                                    </PublicOnlyRoute>
                                }
                            />
                            <Route
                                path="/register"
                                element={
                                    <PublicOnlyRoute>
                                        <Register />
                                    </PublicOnlyRoute>
                                }
                            />

                            <Route
                                path="/"
                                element={
                                    <ProtectedRoute>
                                        <Layout />
                                    </ProtectedRoute>
                                }
                            >
                                <Route index element={<Dashboard />} />
                                <Route path="habits" element={<HabitsPage />} />
                                <Route path="habits/:id" element={<HabitAnalytics />} />
                                <Route path="stats" element={<StatsPage />} />
                                <Route path="board" element={<WorkforcePage />} />
                                <Route path="settings" element={<SettingsPage />} />
                                <Route path="profile" element={<ProfilePage />} />
                            </Route>

                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </ThemeProvider>
                </AuthProvider>
            </Router>
        </MotionConfig>
    );
}

export default App;
