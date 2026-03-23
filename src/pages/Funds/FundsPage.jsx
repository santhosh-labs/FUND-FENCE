import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { DollarSign, Lock, Unlock, Clock, ArrowUpRight, ArrowDownRight, Plus, X, CheckCircle, AlertCircle, FileText } from 'lucide-react';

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
                <span className="text-xs text-slate-400">vs last period</span>
            </div>
        )}
    </div>
);

const FundsPage = () => {
    const [showDepositModal, setShowDepositModal] = useState(false);
    const [showReleaseModal, setShowReleaseModal] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [depositSuccess, setDepositSuccess] = useState(false);
    const [releaseSuccess, setReleaseSuccess] = useState(false);

    const [stats, setStats] = useState({
        totalDeposited: '$0.00',
        locked: '$0.00',
        released: '$0.00',
        pending: '0',
        percLocked: 0,
        percReleased: 0,
        percPending: 0
    });

    const [contracts, setContracts] = useState([]);
    const [pendingPayouts, setPendingPayouts] = useState([]);
    const user = useSelector(state => state.auth.user);

    const loadData = async () => {
        if (!user) return;
        try {
            const [fundsRes, milestonesRes] = await Promise.all([
                fetch(`http://localhost:3001/api/funds?uid=${user.uid}&email=${user.email}`),
                fetch(`http://localhost:3001/api/milestones?uid=${user.uid}&email=${user.email}`)
            ]);
            const fundsData = await fundsRes.json();
            const milestonesData = await milestonesRes.json();

            const formatCurrency = (val) => '$' + (val || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
            const pendingAmount = milestonesData.data.filter(m => m.status === 'Pending Approval' || m.status === 'Payment Requested').reduce((acc, m) => acc + m.amount, 0);
            const totalBase = (fundsData.stats.locked || 0) + (fundsData.stats.released || 0) + pendingAmount;
            const pLocked = totalBase > 0 ? Math.round(((fundsData.stats.locked || 0) / totalBase) * 100) : 0;
            const pReleased = totalBase > 0 ? Math.round(((fundsData.stats.released || 0) / totalBase) * 100) : 0;
            const pPending = totalBase > 0 ? Math.round((pendingAmount / totalBase) * 100) : 0;

            setStats({
                totalDeposited: formatCurrency(fundsData.stats.totalDeposited),
                locked: formatCurrency(fundsData.stats.locked),
                released: formatCurrency(fundsData.stats.released),
                pending: milestonesData.data.filter(m => m.status === 'Pending Approval' || m.status === 'Payment Requested').length.toString(),
                percLocked: pLocked,
                percReleased: pReleased,
                percPending: pPending
            });

            setContracts(fundsData.contracts.map(c => ({
                id: c.id,
                name: c.title || c.name || 'Untitled',
                party: c.counterpartyEmail || c.party || 'Unknown',
                deposited: c.deposited || 0,
                released: c.released || 0,
                locked: c.locked || 0,
                status: c.status,
                initiator_uid: c.initiator_uid,
                initiatorRole: c.initiatorRole,
                needsSignature: c.needsSignature
            })));

            setPendingPayouts(milestonesData.data.filter(m => m.status === 'Pending Approval' || m.status === 'Payment Requested').map(m => ({
                id: m.id,
                milestone: m.title,
                contract: m.contractName,
                amount: formatCurrency(m.amount),
                date: 'Due ' + m.dueDate,
                initiatorRole: m.initiatorRole,
                initiator_uid: m.initiator_uid
            })));
        } catch (err) {
            console.error("Failed to fetch funds/milestones:", err);
        }
    };

    useEffect(() => {
        if (user) loadData();
    }, [user]);

    // Deposit Form State
    const [depositForm, setDepositForm] = useState({
        contractId: '',
        amount: '',
        notes: ''
    });

    // Release Form State
    const [releaseForm, setReleaseForm] = useState({
        contractId: '',
        amount: '',
        notes: ''
    });

    const getMyRole = (item) => {
        if (!item || !user) return null;
        if (item.initiator_uid === user.uid) return item.initiatorRole || 'Payer';
        return (item.initiatorRole || 'Payer') === 'Payer' ? 'Payee' : 'Payer';
    };

    const handleRelease = async (e) => {
        e.preventDefault();
        setIsProcessing(true);
        try {
            const res = await fetch('http://localhost:3001/api/funds/release', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(releaseForm)
            });
            if (res.ok) {
                setReleaseSuccess(true);
                setTimeout(() => {
                    setReleaseSuccess(false);
                    setShowReleaseModal(false);
                    loadData();
                }, 1500);
            } else {
                const data = await res.json();
                alert(`Release failed: ${data.error || 'Server error'}`);
            }
        } catch (err) {
            alert('Release failed.');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDeposit = async (e) => {
        e.preventDefault();
        setIsProcessing(true);
        try {
            const res = await fetch('http://localhost:3001/api/funds/deposit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(depositForm)
            });
            if (res.ok) {
                setDepositSuccess(true);
                setTimeout(() => {
                    setDepositSuccess(false);
                    setShowDepositModal(false);
                    loadData();
                }, 1500);
            } else {
                const errData = await res.json();
                alert('Deposit failed: ' + errData.error);
            }
        } catch (err) {
            alert('Deposit request failed.');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleApprove = async (id) => {
        try {
            const res = await fetch(`http://localhost:3001/api/milestones/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'Completed', progress: 100 })
            });
            if (res.ok) loadData();
        } catch (err) {
            alert('Failed to approve');
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Fully Released': return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
            case 'Partially Released': return 'bg-blue-50 text-blue-700 border border-blue-100';
            case 'Locked': return 'bg-slate-100 text-slate-700 border border-slate-200';
            case 'Deposited': return 'bg-violet-50 text-violet-700 border border-violet-100';
            case 'Refunded': return 'bg-red-50 text-red-700 border border-red-100';
            default: return 'bg-slate-50 text-slate-600 border border-slate-200';
        }
    };

    return (
        <div className="space-y-8 animate-fade-in pb-10">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Escrow Fund Management</h1>
                    <p className="text-slate-500 text-sm mt-1">Manage deposits, view lock periods, and track fund releases.</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => setShowReleaseModal(true)}
                        className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20 flex items-center gap-2"
                    >
                        <Unlock size={18} /> Release Funds
                    </button>
                    <button
                        onClick={() => setShowDepositModal(true)}
                        className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/10 flex items-center gap-2"
                    >
                        <Plus size={18} /> Deposit Funds
                    </button>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Total Deposited" value={stats.totalDeposited} colorClass="bg-blue-500/10 text-blue-600" icon={<DollarSign size={20} />} />
                <StatCard title="Currently Locked" value={stats.locked} colorClass="bg-slate-500/10 text-slate-600" icon={<Lock size={20} />} />
                <StatCard title="Released Funds" value={stats.released} colorClass="bg-emerald-500/10 text-emerald-600" icon={<Unlock size={20} />} />
                <StatCard title="Pending Payouts" value={stats.pending} colorClass="bg-amber-500/10 text-amber-600" icon={<Clock size={20} />} />
            </div>

            {/* Main Content Split */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Deposited Funds per Contract (Table) */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="card-base p-0 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">Contract Funds</h2>
                                <p className="text-xs text-slate-500 mt-1">Breakdown of deposits across active contracts.</p>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-semibold tracking-wider border-b border-slate-100">
                                        <th className="px-6 py-4">Contract</th>
                                        <th className="px-6 py-4">Deposited</th>
                                        <th className="px-6 py-4">Locked</th>
                                        <th className="px-6 py-4">Released</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="text-sm divide-y divide-slate-100">
                                    {contracts.map((contract, i) => (
                                        <tr key={contract.id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-slate-100 rounded-lg text-slate-600">
                                                        <FileText size={16} />
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-slate-900">{contract.name}</p>
                                                        <p className="text-xs text-slate-500">{contract.party}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-medium text-slate-900">${contract.deposited.toLocaleString()}</td>
                                            <td className="px-6 py-4 text-slate-500">${contract.locked.toLocaleString()}</td>
                                            <td className="px-6 py-4 text-slate-500">${contract.released.toLocaleString()}</td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusBadge(contract.status)}`}>
                                                    {contract.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button onClick={() => { setReleaseForm({ ...releaseForm, contractId: contract.id }); setShowReleaseModal(true); }} className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-md font-medium transition-colors">
                                                    Manual Release
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Right Column: Breakdown & Pending */}
                <div className="space-y-6">
                    {/* Fund Visual Breakdown */}
                    <div className="card-base p-6">
                        <h3 className="text-base font-bold text-slate-900 mb-4">Fund Allocation</h3>
                        <div className="space-y-4">
                            <div>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="text-slate-600 font-medium">Locked in Escrow</span>
                                    <span className="text-slate-900 font-bold">{stats.percLocked}%</span>
                                </div>
                                <div className="w-full bg-slate-100 rounded-full h-2">
                                    <div className="bg-slate-900 h-2 rounded-full" style={{ width: `${stats.percLocked}%` }}></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="text-slate-600 font-medium">Released to Sellers</span>
                                    <span className="text-slate-900 font-bold">{stats.percReleased}%</span>
                                </div>
                                <div className="w-full bg-slate-100 rounded-full h-2">
                                    <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${stats.percReleased}%` }}></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="text-slate-600 font-medium">Pending Payouts</span>
                                    <span className="text-slate-900 font-bold">{stats.percPending}%</span>
                                </div>
                                <div className="w-full bg-slate-100 rounded-full h-2">
                                    <div className="bg-amber-500 h-2 rounded-full" style={{ width: `${stats.percPending}%` }}></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Pending Payouts List */}
                    <div className="card-base p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-base font-bold text-slate-900">Pending Approvals</h3>
                            <span className="text-xs font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Action Required</span>
                        </div>
                        <div className="space-y-4">
                            {pendingPayouts.map((payout) => (
                                <div key={payout.id} className="flex items-start justify-between p-3 rounded-lg border border-slate-100 bg-slate-50/50 hover:border-slate-200 transition-colors">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">{payout.milestone}</p>
                                        <p className="text-xs text-slate-500">{payout.contract}</p>
                                        <p className="text-xs text-amber-600 mt-1 font-medium">{payout.date}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-bold text-slate-900">{payout.amount}</p>
                                        {getMyRole(payout) === 'Payer' ? (
                                            <button onClick={() => handleApprove(payout.id)} className="text-xs text-blue-600 font-medium mt-1 hover:underline">Approve</button>
                                        ) : (
                                            <p className="text-xs text-amber-500 font-medium mt-1">Waiting on Payer</p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Deposit Modal */}
            {showDepositModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all scale-100">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-slate-900">Deposit Funds</h3>
                            <button onClick={() => setShowDepositModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        {!depositSuccess ? (
                            <form onSubmit={handleDeposit} className="p-6 space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Select Contract</label>
                                    <select
                                        required
                                        className="input-base w-full appearance-none bg-white"
                                        value={depositForm.contractId}
                                        onChange={(e) => {
                                            const selectedId = e.target.value;
                                            const selectedC = contracts.find(c => c.id === selectedId);
                                            // Auto-fill with remaining (full contract value minus deposited so far)
                                            const remaining = selectedC
                                                ? Math.max(0, (selectedC.originalValue || 0) - (selectedC.deposited || 0))
                                                : '';
                                            setDepositForm({ ...depositForm, contractId: selectedId, amount: remaining || '' });
                                        }}
                                    >
                                        <option value="">Select a contract...</option>
                                        {contracts.map(c => {
                                            const myRole = getMyRole(c);
                                            const isDisabled = myRole !== 'Payer' || c.needsSignature;
                                            return (
                                                <option key={c.id} value={c.id} disabled={isDisabled}>
                                                    {c.name} {c.needsSignature ? '(Needs Signatures)' : myRole !== 'Payer' ? '(Payee Cannot Deposit)' : ''}
                                                </option>
                                            );
                                        })}
                                    </select>
                                    {/* Show contract value info when selected */}
                                    {depositForm.contractId && (() => {
                                        const sc = contracts.find(c => c.id === depositForm.contractId);
                                        if (!sc) return null;
                                        const remaining = Math.max(0, (sc.originalValue || 0) - (sc.deposited || 0));
                                        return (
                                            <div className="text-xs text-slate-500 bg-blue-50 border border-blue-100 rounded-lg p-2.5 flex flex-col gap-0.5">
                                                <span>📋 Contract Value: <strong>${(sc.originalValue || 0).toLocaleString()}</strong></span>
                                                <span>✅ Already Deposited: <strong>${(sc.deposited || 0).toLocaleString()}</strong></span>
                                                <span className={remaining > 0 ? 'text-blue-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                                                    {remaining > 0 ? `💰 Remaining to Deposit: $${remaining.toLocaleString()}` : '✓ Fully Funded'}
                                                </span>
                                            </div>
                                        );
                                    })()}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Amount ($)</label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        placeholder="0.00"
                                        className="input-base w-full font-mono"
                                        value={depositForm.amount}
                                        onChange={(e) => setDepositForm({ ...depositForm, amount: e.target.value })}
                                    />
                                    {depositForm.contractId && (() => {
                                        const sc = contracts.find(c => c.id === depositForm.contractId);
                                        const remaining = sc ? Math.max(0, (sc.originalValue || 0) - (sc.deposited || 0)) : 0;
                                        if (!remaining) return null;
                                        return (
                                            <p className="text-xs text-amber-600">
                                                ⚠️ Max deposit allowed: <strong>${remaining.toLocaleString()}</strong> (cannot exceed contract value)
                                            </p>
                                        );
                                    })()}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Payment Purpose / Notes</label>
                                    <textarea
                                        className="input-base w-full h-24 resize-none"
                                        placeholder="e.g. Initial deposit for Milestone 1"
                                        value={depositForm.notes}
                                        onChange={(e) => setDepositForm({ ...depositForm, notes: e.target.value })}
                                    ></textarea>
                                </div>

                                <div className="pt-4">
                                    <button
                                        type="submit"
                                        disabled={isProcessing}
                                        className="w-full btn-primary py-3 flex items-center justify-center gap-2"
                                    >
                                        {isProcessing ? 'Processing...' : 'Confirm & Pay'}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="p-8 flex flex-col items-center text-center space-y-4">
                                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center text-green-600 mb-2">
                                    <CheckCircle size={32} />
                                </div>
                                <h4 className="text-xl font-bold text-slate-900">Deposit Successful!</h4>
                                <p className="text-slate-500">Your funds have been securely deposited into the escrow account.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Release Modal */}
            {showReleaseModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all scale-100">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-slate-900">Release Funds</h3>
                            <button onClick={() => setShowReleaseModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        {!releaseSuccess ? (
                            <form onSubmit={handleRelease} className="p-6 space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Select Contract</label>
                                    <select
                                        required
                                        className="input-base w-full appearance-none bg-white"
                                        value={releaseForm.contractId}
                                        onChange={(e) => setReleaseForm({ ...releaseForm, contractId: e.target.value })}
                                    >
                                        <option value="">Select a contract...</option>
                                        {contracts.map(c => (
                                            <option key={c.id} value={c.id}>{c.name} ({c.id})</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Amount ($)</label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        placeholder="0.00"
                                        className="input-base w-full font-mono"
                                        value={releaseForm.amount}
                                        onChange={(e) => setReleaseForm({ ...releaseForm, amount: e.target.value })}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Release Purpose / Notes</label>
                                    <textarea
                                        required
                                        className="input-base w-full h-24 resize-none"
                                        placeholder="e.g. Manual release for partial deliverable"
                                        value={releaseForm.notes}
                                        onChange={(e) => setReleaseForm({ ...releaseForm, notes: e.target.value })}
                                    ></textarea>
                                </div>

                                <div className="pt-4">
                                    <button
                                        type="submit"
                                        disabled={isProcessing}
                                        className="w-full btn-primary py-3 flex items-center justify-center gap-2"
                                    >
                                        {isProcessing ? 'Processing...' : 'Release Funds'}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="p-8 flex flex-col items-center text-center space-y-4">
                                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 mb-2">
                                    <Unlock size={32} />
                                </div>
                                <h4 className="text-xl font-bold text-slate-900">Funds Released!</h4>
                                <p className="text-slate-500">The requested funds have been successfully released.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default FundsPage;
