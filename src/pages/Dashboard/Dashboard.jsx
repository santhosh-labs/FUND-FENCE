import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { DollarSign, FileText, CheckCircle, AlertTriangle, ArrowUpRight, ArrowDownRight, MoreHorizontal } from 'lucide-react';

const StatCard = ({ title, value, icon, trend, trendValue, colorClass }) => (
    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200">
        <div className="flex items-start justify-between">
            <div>
                <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
                <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{value}</h3>
            </div>
            <div className={`p-2.5 rounded-lg ${colorClass} bg-opacity-10`}>
                {icon}
            </div>
        </div>
        {trend && trendValue && (
            <div className="mt-4 flex items-center gap-2">
                {trend === 'up' ? (
                    <span className="flex items-center text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <ArrowUpRight size={12} className="mr-1" /> {trendValue}
                    </span>
                ) : (
                    <span className="flex items-center text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                        <ArrowDownRight size={12} className="mr-1" /> {trendValue}
                    </span>
                )}
                <span className="text-xs text-slate-400">vs last month</span>
            </div>
        )}
    </div>
);

const Dashboard = () => {
    const navigate = useNavigate();
    const { user } = useSelector(state => state.auth);
    const [data, setData] = useState({
        stats: {
            totalHeld: 0,
            activeContracts: 0,
            fundsReleased: 0,
            pendingDisputes: 0
        },
        transactions: [],
        notifications: []
    });

    useEffect(() => {
        if (!user) return;
        const loadDashboard = async () => {
            try {
                const res = await fetch(`http://localhost:3001/api/dashboard?uid=${user.uid}&email=${user.email}`);
                const json = await res.json();
                if (json.stats) {
                    setData(json);
                }
            } catch (err) {
                console.error("Dashboard DB error:", err);
            }
        };
        loadDashboard();
    }, [user]);

    const formatCurr = (val) => '$' + (val || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });

    return (
        <div className="space-y-8 animate-fade-in pb-10">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Financial Overview</h1>
                    <p className="text-slate-500 text-sm mt-1">Track your transactions, escrow funds, and contract status.</p>
                </div>
                <div className="flex gap-3">
                    <button className="px-4 py-2 bg-white border border-slate-200 text-slate-700 font-medium rounded-lg text-sm hover:bg-slate-50 transition-colors shadow-sm">
                        Download Report
                    </button>
                    <button onClick={() => navigate('/contracts')} className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/10 flex items-center gap-2">
                        <span className="text-lg leading-none mb-0.5">+</span> Create Transaction
                    </button>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                    title="Total Funds Held"
                    value={formatCurr(data.stats.totalHeld)}
                    colorClass="bg-blue-500/10 text-blue-600"
                    icon={<DollarSign size={20} />}
                />
                <StatCard
                    title="Active Contracts"
                    value={data.stats.activeContracts.toString()}
                    colorClass="bg-violet-500/10 text-violet-600"
                    icon={<FileText size={20} />}
                />
                <StatCard
                    title="Funds Released"
                    value={formatCurr(data.stats.fundsReleased)}
                    colorClass="bg-emerald-500/10 text-emerald-600"
                    icon={<CheckCircle size={20} />}
                />
                <StatCard
                    title="Pending Disputes"
                    value={data.stats.pendingDisputes.toString()}
                    colorClass="bg-amber-500/10 text-amber-600"
                    icon={<AlertTriangle size={20} />}
                />
            </div>

            {/* Main Content Split */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Table Section */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="card-base p-0 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">Recent Transactions</h2>
                                <p className="text-xs text-slate-500 mt-1">Latest financial activities across your contracts.</p>
                            </div>
                            <button className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline">View All</button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-semibold tracking-wider border-b border-slate-100">
                                        <th className="px-6 py-4">Contract Details</th>
                                        <th className="px-6 py-4">Counterparty</th>
                                        <th className="px-6 py-4">Amount</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4 text-right">Date</th>
                                    </tr>
                                </thead>
                                <tbody className="text-sm divide-y divide-slate-100">
                                    {data.transactions.length > 0 ? data.transactions.map((row, i) => (
                                        <tr key={i} className="hover:bg-slate-50/80 transition-colors group cursor-pointer">
                                            <td className="px-6 py-4">
                                                <span className="font-semibold text-slate-900">{row.id}</span>
                                                <p className="text-xs text-slate-500 mt-0.5">Escrow Service</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                                                        {row.party[0]}
                                                    </div>
                                                    <span className="text-slate-700 font-medium">{row.party}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-bold text-slate-900">{row.amount}</td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${row.statusColor}`}>
                                                    {row.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right text-slate-500">{row.date}</td>
                                        </tr>
                                    )) : (
                                        <tr><td colSpan="5" className="px-6 py-4 text-center text-slate-500">No recent transactions.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Side Widgets */}
                <div className="space-y-6">
                    {/* Quick Transfer */}
                    <div className="card-base p-6">
                        <h3 className="text-base font-bold text-slate-900 mb-4">Quick Actions</h3>
                        <div className="grid grid-cols-2 gap-3">
                            <button onClick={() => navigate('/funds')} className="p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-blue-50 hover:border-blue-100 hover:text-blue-700 transition-all flex flex-col items-center justify-center gap-2 text-slate-600">
                                <DollarSign size={20} />
                                <span className="text-xs font-semibold">Deposit</span>
                            </button>
                            <button onClick={() => navigate('/funds')} className="p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-100 hover:text-emerald-700 transition-all flex flex-col items-center justify-center gap-2 text-slate-600">
                                <CheckCircle size={20} />
                                <span className="text-xs font-semibold">Release</span>
                            </button>
                            <button onClick={() => navigate('/contracts')} className="p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-violet-50 hover:border-violet-100 hover:text-violet-700 transition-all flex flex-col items-center justify-center gap-2 text-slate-600">
                                <FileText size={20} />
                                <span className="text-xs font-semibold">Contract</span>
                            </button>
                            <button onClick={() => navigate('/disputes')} className="p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-amber-50 hover:border-amber-100 hover:text-amber-700 transition-all flex flex-col items-center justify-center gap-2 text-slate-600">
                                <AlertTriangle size={20} />
                                <span className="text-xs font-semibold">Dispute</span>
                            </button>
                        </div>
                    </div>

                    {/* Recent Activity Mini List */}
                    <div className="card-base p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-base font-bold text-slate-900">Notifications</h3>
                            <button className="text-slate-400 hover:text-slate-600"><MoreHorizontal size={18} /></button>
                        </div>
                        <div className="space-y-4">
                            {data.notifications && data.notifications.length > 0 ? data.notifications.map((item, idx) => (
                                <div key={idx} className="flex items-start gap-3">
                                    <div className={`mt-1.5 w-2 h-2 rounded-full ${item.dot} shadow-sm flex-shrink-0`}></div>
                                    <div>
                                        <p className="text-sm font-medium text-slate-800">{item.title}</p>
                                        <p className="text-xs text-slate-400 mt-0.5">{item.time}</p>
                                    </div>
                                </div>
                            )) : (
                                <p className="text-sm text-slate-500 text-center py-2">No new notifications.</p>
                            )}
                        </div>
                        <button className="w-full mt-6 py-2 text-xs font-semibold text-slate-500 hover:text-slate-900 border border-slate-100 hover:border-slate-300 rounded-lg transition-colors">
                            View All Notifications
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
