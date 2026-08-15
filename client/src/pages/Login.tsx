import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CheckSquare, AlertCircle } from 'lucide-react';
import ShapeGrid from '../components/ShapeGrid';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        try {
            await login({ email, password });
            navigate('/');
        } catch (err: any) {
            if (err.response && err.response.data && err.response.data.error) {
                setError(err.response.data.error);
            } else {
                setError('Failed to login');
            }
        }
    };

    return (
        <div className="relative flex min-h-screen flex-col justify-center bg-background py-12 sm:px-6 lg:px-8 transition-colors overflow-hidden">
            <div className="absolute inset-0 z-0">
                <ShapeGrid
                    speed={0.6}
                    squareSize={35}
                    direction="diagonal"
                    borderColor="rgba(150, 150, 150, 0.15)"
                    hoverFillColor="rgba(43, 154, 255, 0.2)"
                    shape="hexagon"
                    hoverTrailAmount={6}
                />
            </div>

            <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="flex justify-center">
                    <CheckSquare className="h-12 w-12 text-primary" />
                </div>
                <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-text-primary">
                    Sign in to your account
                </h2>
                <p className="mt-2 text-center text-sm text-text-secondary">
                    Or{' '}
                    <Link to="/register" className="font-medium text-primary hover:text-blue-500">
                        create a new account
                    </Link>
                </p>
            </div>

            <div className="relative z-10 mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-surface/85 backdrop-blur-md py-8 px-4 shadow-xl sm:rounded-xl sm:px-10 border border-border/80">
                    <form className="space-y-6" onSubmit={handleSubmit}>
                        {error && (
                            <div className="rounded-md bg-red-50 dark:bg-red-900/30 p-4">
                                <div className="flex">
                                    <div className="flex-shrink-0">
                                        <AlertCircle className="h-5 w-5 text-red-400" aria-hidden="true" />
                                    </div>
                                    <div className="ml-3">
                                        <h3 className="text-sm font-medium text-red-800 dark:text-red-200">{error}</h3>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-text-primary">
                                Email address
                            </label>
                            <div className="mt-1">
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="block w-full appearance-none rounded-md border border-gray-300 dark:border-gray-700 bg-input text-text-primary px-3 py-2 shadow-sm placeholder-gray-400 dark:placeholder-gray-500 focus:border-primary focus:outline-none focus:ring-primary sm:text-sm"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-text-primary">
                                Password
                            </label>
                            <div className="mt-1">
                                <input
                                    id="password"
                                    name="password"
                                    type="password"
                                    autoComplete="current-password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="block w-full appearance-none rounded-md border border-gray-300 dark:border-gray-700 bg-input text-text-primary px-3 py-2 shadow-sm placeholder-gray-400 dark:placeholder-gray-500 focus:border-primary focus:outline-none focus:ring-primary sm:text-sm"
                                />
                            </div>
                        </div>

                        <div>
                            <button
                                type="submit"
                                className="flex w-full justify-center rounded-md border border-transparent bg-primary py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                            >
                                Sign in
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Login;
