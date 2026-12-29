import { Suspense, lazy } from 'react';
import type { ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const HabitsPage = lazy(() => import('./pages/HabitsPage'));
const HabitAnalytics = lazy(() => import('./pages/HabitAnalytics'));
const StatsPage = lazy(() => import('./pages/StatsPage'));
const WorkforcePage = lazy(() => import('./pages/WorkforcePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const SessionSplash = ({ label = 'Checking session…' }: { label?: string }) => (
    <div className="flex min-h-screen items-center justify-center bg-page px-6">
        <div className="flex items-center gap-3 rounded-md border-[1.5px] border-border-token bg-card px-5 py-3.5">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
            <span className="font-mono text-xs text-muted uppercase tracking-wider">{label}</span>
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
        <ErrorBoundary>
            <MotionConfig reducedMotion="user">
                <Router>
                    <AuthProvider>
                        <ThemeProvider>
                            <Suspense fallback={<SessionSplash label="Loading HabitFlow…" />}>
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
                                        path="/reset-password"
                                        element={
                                            <PublicOnlyRoute>
                                                <ResetPassword />
                                            </PublicOnlyRoute>
                                        }
                                    />

                                    <Route path="/privacy" element={<PrivacyPage />} />
                                    <Route path="/terms" element={<TermsPage />} />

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

                                    <Route path="*" element={<NotFoundPage />} />
                                </Routes>
                            </Suspense>
                        </ThemeProvider>
                    </AuthProvider>
                </Router>
            </MotionConfig>
        </ErrorBoundary>
    );
}

export default App;
