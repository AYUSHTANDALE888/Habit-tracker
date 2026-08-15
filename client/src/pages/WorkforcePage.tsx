import { useState } from 'react';
import {
    Users,
    AlertTriangle,
    CheckCircle2,
    Briefcase,
    Calendar,
    Trash2,
    UserPlus,
    Clock,
    ShieldAlert,
    ChevronRight,
    RefreshCw
} from 'lucide-react';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend
} from 'recharts';

// Type definitions
interface Department {
    id: string;
    name: string;
    current: number;
    required: number;
    manager: string;
}

interface ActionItem {
    id: string;
    type: 'critical' | 'warning' | 'info';
    message: string;
    time: string;
    departmentId: string;
}

const initialDepartments: Department[] = [
    { id: '1', name: 'Emergency Dept', current: 17, required: 20, manager: 'Dr. Sarah Connor' },
    { id: '2', name: 'Intensive Care Unit (ICU)', current: 12, required: 12, manager: 'Dr. John Doe' },
    { id: '3', name: 'Pediatrics', current: 8, required: 10, manager: 'Dr. Amy Wong' },
    { id: '4', name: 'General Ward', current: 24, required: 22, manager: 'Dr. Marcus Vance' },
    { id: '5', name: 'Outpatient Clinic', current: 14, required: 15, manager: 'Dr. Lisa Ray' },
];

const initialActions: ActionItem[] = [
    { id: 'a1', type: 'critical', message: 'Emergency Dept is understaffed (-3 clinicians) for active shifts.', time: '10 mins ago', departmentId: '1' },
    { id: 'a2', type: 'warning', message: 'Pediatrics coverage approaching threshold limit (-2 staff).', time: '25 mins ago', departmentId: '3' },
    { id: 'a3', type: 'info', message: 'General Ward has over-allocation (+2 staff). Review re-assignment.', time: '1 hour ago', departmentId: '4' },
    { id: 'a4', type: 'warning', message: 'Outpatient Clinic double-booked coverage scheduled for 15:00.', time: '2 hours ago', departmentId: '5' }
];

const chartData = [
    { hour: '08:00', Demand: 45, Staffed: 48, Required: 50 },
    { hour: '10:00', Demand: 68, Staffed: 60, Required: 70 },
    { hour: '12:00', Demand: 75, Staffed: 70, Required: 75 },
    { hour: '14:00', Demand: 62, Staffed: 65, Required: 65 },
    { hour: '16:00', Demand: 80, Staffed: 75, Required: 80 },
    { hour: '18:00', Demand: 85, Staffed: 82, Required: 85 },
    { hour: '20:00', Demand: 50, Staffed: 58, Required: 60 },
    { hour: '22:00', Demand: 35, Staffed: 40, Required: 40 },
];

const WorkforcePage = () => {
    const [departments, setDepartments] = useState<Department[]>(initialDepartments);
    const [actions, setActions] = useState<ActionItem[]>(initialActions);
    const [statsVersion, setStatsVersion] = useState(0);

    // Add staff helper (simulates adjusting workforce)
    const addStaff = (deptId: string) => {
        setDepartments(prev =>
            prev.map(dept => {
                if (dept.id === deptId) {
                    const updated = { ...dept, current: dept.current + 1 };
                    // Check if critical alert resolved
                    if (updated.current >= updated.required) {
                        setActions(act => act.filter(a => !(a.departmentId === deptId && a.type === 'critical')));
                    }
                    return updated;
                }
                return dept;
            })
        );
        setStatsVersion(v => v + 1);
    };

    // Remove staff helper
    const removeStaff = (deptId: string) => {
        setDepartments(prev =>
            prev.map(dept => {
                if (dept.id === deptId && dept.current > 0) {
                    return { ...dept, current: dept.current - 1 };
                }
                return dept;
            })
        );
        setStatsVersion(v => v + 1);
    };

    // Dismiss a single action queue item
    const dismissAction = (id: string) => {
        setActions(prev => prev.filter(action => action.id !== id));
    };

    // Clear entire queue
    const clearQueue = () => {
        setActions([]);
    };

    // Reset board back to initial state
    const resetBoard = () => {
        setDepartments(initialDepartments);
        setActions(initialActions);
    };

    // Calculate aggregated metrics
    const totalStaffed = departments.reduce((acc, curr) => acc + curr.current, 0);
    const totalRequired = departments.reduce((acc, curr) => acc + curr.required, 0);
    const coveragePercentage = Math.min(100, Math.round((totalStaffed / totalRequired) * 100));
    const criticalGaps = departments.filter(d => d.current < d.required).length;

    return (
        <div className="space-y-6 pb-12 animate-fade-in">
            {/* Top Navigation / Dashboard Title */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary flex items-center">
                        <Users className="mr-3 h-7 w-7 text-primary" />
                        Workforce Coverage Board
                    </h1>
                    <p className="text-text-secondary mt-1">
                        Monitor real-time staffing levels, active demand gaps, and dispatch adjustments.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={resetBoard}
                        className="flex items-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Reset Board
                    </button>
                </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {/* Metric 1 */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-text-secondary uppercase">Active On-Shift</span>
                        <Briefcase className="h-5 w-5 text-primary" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-3xl font-bold text-text-primary">{totalStaffed}</span>
                        <span className="text-xs text-text-secondary">/ {totalRequired} required</span>
                    </div>
                </div>

                {/* Metric 2 */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-text-secondary uppercase">Demand Coverage</span>
                        <Clock className="h-5 w-5 text-success" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-3xl font-bold text-success">{coveragePercentage}%</span>
                        <span className="text-xs text-text-secondary">Target: 95%+</span>
                    </div>
                </div>

                {/* Metric 3 */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-text-secondary uppercase">Coverage Alerts</span>
                        <AlertTriangle className="h-5 w-5 text-error" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-3xl font-bold text-error">{criticalGaps}</span>
                        <span className="text-xs text-text-secondary">departments understaffed</span>
                    </div>
                </div>

                {/* Metric 4 */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-text-secondary uppercase">System Health</span>
                        <ShieldAlert className="h-5 w-5 text-warning" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-3xl font-bold text-text-primary">
                            {coveragePercentage > 90 ? 'Stable' : 'Caution'}
                        </span>
                        <span className="text-xs text-text-secondary">Refreshed 1m ago</span>
                    </div>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                {/* Left & Center Columns: Staffing Levels & Demand Chart */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Section 1: Staffing Bars */}
                    <div className="rounded-xl bg-surface p-6 shadow-sm border border-border space-y-5">
                        <div className="flex items-center justify-between border-b border-border pb-3">
                            <div>
                                <h3 className="font-semibold text-text-primary text-lg">Departmental Staffing Gaps</h3>
                                <p className="text-xs text-text-secondary mt-0.5">Use actions on the right of each row to balance capacity.</p>
                            </div>
                        </div>

                        <div className="space-y-6">
                            {departments.map((dept) => {
                                const diff = dept.current - dept.required;
                                const isUnder = diff < 0;
                                const isOver = diff > 0;
                                const percentage = Math.min(100, Math.round((dept.current / dept.required) * 100));

                                // Status color themes
                                let barColor = 'bg-success';
                                let textColor = 'text-success';
                                let badgeColor = 'bg-success/10 text-success';
                                let statusText = 'Optimal';

                                if (isUnder) {
                                    statusText = `${Math.abs(diff)} Staff Shortage`;
                                    if (percentage < 70) {
                                        barColor = 'bg-error';
                                        textColor = 'text-error';
                                        badgeColor = 'bg-error/10 text-error';
                                    } else {
                                        barColor = 'bg-warning';
                                        textColor = 'text-warning';
                                        badgeColor = 'bg-warning/10 text-warning';
                                    }
                                } else if (isOver) {
                                    statusText = `${diff} Over Allocation`;
                                    barColor = 'bg-blue-500';
                                    textColor = 'text-blue-500';
                                    badgeColor = 'bg-blue-500/10 text-blue-500';
                                }

                                return (
                                    <div key={dept.id} className="space-y-2 p-3 rounded-lg hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-all border border-transparent hover:border-border">
                                        <div className="flex items-center justify-between flex-wrap gap-2">
                                            <div>
                                                <h4 className="font-medium text-text-primary">{dept.name}</h4>
                                                <p className="text-xs text-text-secondary">Manager: {dept.manager}</p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${badgeColor}`}>
                                                    {statusText}
                                                </span>
                                                <span className="text-sm font-semibold text-text-primary">
                                                    {dept.current} / {dept.required}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4">
                                            {/* Progress Bar */}
                                            <div className="flex-1 h-3 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                                                    style={{ width: `${percentage}%` }}
                                                />
                                            </div>

                                            {/* Add/Remove buttons for reactivity */}
                                            <div className="flex items-center border border-border rounded-lg bg-background overflow-hidden scale-90">
                                                <button
                                                    onClick={() => removeStaff(dept.id)}
                                                    className="px-2.5 py-1 text-text-secondary hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-text-primary text-xs font-bold border-r border-border transition-colors"
                                                >
                                                    -
                                                </button>
                                                <button
                                                    onClick={() => addStaff(dept.id)}
                                                    className="px-2.5 py-1 text-text-secondary hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-text-primary text-xs font-bold transition-colors"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Section 2: Demand Chart */}
                    <div className="rounded-xl bg-surface p-6 shadow-sm border border-border">
                        <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
                            <div>
                                <h3 className="font-semibold text-text-primary text-lg">Staffing Demand Cycles</h3>
                                <p className="text-xs text-text-secondary mt-0.5">24-hour cycle demand (blue area) vs active supply (green line).</p>
                            </div>
                        </div>

                        <div className="h-72 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorDemand" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--color-primary, #2B9AFF)" stopOpacity={0.2} />
                                            <stop offset="95%" stopColor="var(--color-primary, #2B9AFF)" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="colorStaffed" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.1} />
                                            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(150, 150, 150, 0.15)" />
                                    <XAxis dataKey="hour" tickLine={false} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
                                    <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: 'var(--color-surface)',
                                            borderColor: 'var(--color-border)',
                                            borderRadius: '8px',
                                            color: 'var(--color-text-primary)'
                                        }}
                                    />
                                    <Legend wrapperStyle={{ fontSize: 12, color: 'var(--color-text-secondary)' }} />
                                    <Area type="monotone" dataKey="Demand" name="Patient Demand" stroke="var(--color-primary, #2B9AFF)" strokeWidth={2} fillOpacity={1} fill="url(#colorDemand)" />
                                    <Area type="monotone" dataKey="Staffed" name="On-Shift Coverage" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorStaffed)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Right Column: Clearable Action Queue */}
                <div className="space-y-6">
                    <div className="rounded-xl bg-surface p-6 shadow-sm border border-border flex flex-col h-full min-h-[500px]">
                        <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
                            <div>
                                <h3 className="font-semibold text-text-primary text-lg">Action Queue</h3>
                                <p className="text-xs text-text-secondary mt-0.5">Urgent staffing task clearances.</p>
                            </div>
                            {actions.length > 0 && (
                                <button
                                    onClick={clearQueue}
                                    className="flex items-center text-xs font-semibold text-text-secondary hover:text-error transition-colors gap-1 border border-border px-2.5 py-1.5 rounded-lg bg-background hover:bg-red-50 dark:hover:bg-red-950/20"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Clear Queue
                                </button>
                            )}
                        </div>

                        {/* Queue Items */}
                        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                            {actions.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
                                    <CheckCircle2 className="h-10 w-10 text-success" />
                                    <div>
                                        <p className="font-medium text-text-primary">All cleared!</p>
                                        <p className="text-xs text-text-secondary mt-0.5">No open staffing adjustments or conflicts.</p>
                                    </div>
                                </div>
                            ) : (
                                actions.map((item) => {
                                    let typeBorder = 'border-l-4 border-l-blue-500';
                                    let iconColor = 'text-blue-500';

                                    if (item.type === 'critical') {
                                        typeBorder = 'border-l-4 border-l-error';
                                        iconColor = 'text-error';
                                    } else if (item.type === 'warning') {
                                        typeBorder = 'border-l-4 border-l-warning';
                                        iconColor = 'text-warning';
                                    }

                                    return (
                                        <div
                                            key={item.id}
                                            className={`flex items-start justify-between p-4 rounded-lg bg-background border border-border shadow-sm transition-all hover:shadow-md ${typeBorder}`}
                                        >
                                            <div className="space-y-1.5 flex-1 pr-3">
                                                <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                                                    <Clock className="h-3.5 w-3.5" />
                                                    <span>{item.time}</span>
                                                </div>
                                                <p className="text-sm font-medium text-text-primary leading-snug">{item.message}</p>

                                                {/* Recommended mitigation buttons */}
                                                <div className="pt-2 flex gap-2">
                                                    <button
                                                        onClick={() => addStaff(item.departmentId)}
                                                        className="text-xs flex items-center gap-1 font-semibold text-primary hover:underline"
                                                    >
                                                        <UserPlus className="h-3 w-3" />
                                                        Deploy Staff
                                                    </button>
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => dismissAction(item.id)}
                                                className="text-gray-400 hover:text-text-primary transition-colors p-1 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
                                                title="Dismiss Alert"
                                            >
                                                <ChevronRight className="h-4 w-4" />
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default WorkforcePage;
