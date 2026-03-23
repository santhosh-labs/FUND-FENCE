import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Briefcase, Clock, CheckCircle, AlertTriangle, Plus, FileText, ChevronRight, X } from 'lucide-react';

const StatCard = ({ title, value, icon, colorClass }) => (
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
    </div>
);

const MilestonesPage = () => {
    const [milestones, setMilestones] = useState([]);
    const [stats, setStats] = useState({ active: 0, pending: 0, completedAmount: 0, overdue: 0 });
    const [showModal, setShowModal] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [contracts, setContracts] = useState([]);
    const [formData, setFormData] = useState({ contractId: '', title: '', amount: '', dueDate: '' });
    const user = useSelector(state => state.auth.user);

    const fetchMilestones = async () => {
        try {
            const res = await fetch(`http://localhost:3001/api/milestones?uid=${user?.uid || ''}&email=${user?.email || ''}`);
            const json = await res.json();
            if (json.data) {
                const data = json.data;
                setMilestones(data);

                const active = data.filter(m => m.status !== 'Completed').length;
                const pending = data.filter(m => m.status === 'Pending Approval' || m.status === 'Payment Requested').length;
                const completedAmount = data.filter(m => m.status === 'Completed').reduce((acc, m) => acc + m.amount, 0);
                const overdue = data.filter(m => m.status === 'Overdue').length;

                setStats({ active, pending, completedAmount, overdue });
            }
        } catch (err) {
            console.error("Failed to fetch milestones:", err);
        }
    };

    useEffect(() => {
        if (!user) return;
        fetchMilestones();
        // Fetch contracts for the dropdown
        fetch(`http://localhost:3001/api/contracts?uid=${user.uid}&email=${user.email}`)
            .then(res => res.json())
            .then(json => { if (json.data) setContracts(json.data); })
            .catch(console.error);
    }, [user]);

    const getMyRole = (contractOrMilestone) => {
        if (!contractOrMilestone || !user) return null;
        const initUid = contractOrMilestone.initiator_uid;
        const initRole = contractOrMilestone.initiatorRole || 'Payer';
        if (initUid === user.uid) return initRole;
        return initRole === 'Payer' ? 'Payee' : 'Payer';
    };

    const handleCreate = async (e) => {
        e.preventDefault();

        // Sum validation
        const selectedContract = contracts.find(c => c.id === formData.contractId);
        if (selectedContract) {
            const currentTotal = milestones
                .filter(m => m.contractId === formData.contractId)
                .reduce((acc, m) => acc + Number(m.amount), 0);

            if (currentTotal + Number(formData.amount) > Number(selectedContract.value)) {
                alert(`Error: Milestone amount exceeds the remaining contract value limit. Remaining: $${(Number(selectedContract.value) - currentTotal).toLocaleString()}`);
                return;
            }

            // Validate due date is within contract start/end date
            if (selectedContract.startDate && formData.dueDate < selectedContract.startDate) {
                alert(`Due date cannot be before the contract start date (${selectedContract.startDate}).`);
                return;
            }
            if (selectedContract.endDate && formData.dueDate > selectedContract.endDate) {
                alert(`Due date cannot be after the contract end date (${selectedContract.endDate}).`);
                return;
            }
        }

        setIsProcessing(true);
        try {
            const res = await fetch('http://localhost:3001/api/milestones', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            if (res.ok) {
                setShowModal(false);
                setFormData({ contractId: '', title: '', amount: '', dueDate: '' });
                fetchMilestones();
            } else {
                const errorData = await res.json();
                alert(`Failed to create milestone: ${errorData.message || res.statusText}`);
            }
        } catch (err) {
            alert('Failed to create milestone');
            console.error("Error creating milestone:", err);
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
            if (res.ok) {
                fetchMilestones();
            } else {
                const errorData = await res.json();
                alert(`Failed to approve milestone: ${errorData.message || res.statusText}`);
            }
        } catch (err) {
            alert('Failed to approve');
            console.error("Error approving milestone:", err);
        }
    };

    const handleRequestPayment = async (id) => {
        try {
            const res = await fetch(`http://localhost:3001/api/milestones/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'Payment Requested', progress: 50 })
            });
            if (res.ok) {
                fetchMilestones();
            } else {
                alert(`Failed to request payment`);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Completed': return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
            case 'Payment Requested': return 'bg-blue-50 text-blue-700 border border-blue-100';
            case 'Pending Approval': return 'bg-amber-50 text-amber-700 border border-amber-100';
            case 'Overdue': return 'bg-red-50 text-red-700 border border-red-100';
            default: return 'bg-slate-50 text-slate-600 border border-slate-200';
        }
    };

    return (
        <div className="space-y-8 animate-fade-in pb-10">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Milestone Management</h1>
                    <p className="text-slate-500 text-sm mt-1">Track deliverables, manage approvals, and automatically release funds.</p>
                </div>
                <button onClick={() => setShowModal(true)} className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/10 flex items-center gap-2">
                    <Plus size={18} /> Create Milestone
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Active Milestones" value={stats.active} colorClass="bg-blue-500/10 text-blue-600" icon={<Briefcase size={20} />} />
                <StatCard title="Pending Approvals" value={stats.pending} colorClass="bg-amber-500/10 text-amber-600" icon={<Clock size={20} />} />
                <StatCard title="Completed ($)" value={`$${stats.completedAmount.toLocaleString()}`} colorClass="bg-emerald-500/10 text-emerald-600" icon={<CheckCircle size={20} />} />
                <StatCard title="Overdue" value={stats.overdue} colorClass="bg-red-500/10 text-red-600" icon={<AlertTriangle size={20} />} />
            </div>

            {/* Main Content */}
            <div className="card-base p-0 overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">Project Milestones</h2>
                        <p className="text-xs text-slate-500 mt-1">Overview of all tracked deliverables across contracts.</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-semibold tracking-wider border-b border-slate-100">
                                <th className="px-6 py-4">Milestone</th>
                                <th className="px-6 py-4">Contract</th>
                                <th className="px-6 py-4">Amount</th>
                                <th className="px-6 py-4">Due Date</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm divide-y divide-slate-100">
                            {milestones.map((m) => (
                                <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-slate-100 rounded-lg text-slate-600">
                                                <FileText size={16} />
                                            </div>
                                            <div>
                                                <p className="font-semibold text-slate-900">{m.title}</p>
                                                <div className="w-24 bg-slate-200 rounded-full h-1.5 mt-1.5">
                                                    <div className={`h-1.5 rounded-full ${m.progress === 100 ? 'bg-emerald-500' : 'bg-blue-500'}`} style={{ width: `${m.progress}%` }}></div>
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-slate-500 text-xs">{m.contractName || m.contractId}</td>
                                    <td className="px-6 py-4 font-medium text-slate-900">${m.amount ? m.amount.toLocaleString() : '0'}</td>
                                    <td className="px-6 py-4 text-slate-500">{m.dueDate}</td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusBadge(m.status)}`}>
                                            {m.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {m.status === 'Completed' ? (
                                            <button className="text-slate-400 hover:text-slate-600 p-1 cursor-default" title="Completed">
                                                <CheckCircle size={18} className="text-emerald-500" />
                                            </button>
                                        ) : m.status === 'Payment Requested' || m.status === 'Pending Approval' ? (
                                            getMyRole(m) === 'Payer' ? (
                                                m.status === 'Payment Requested' ? (
                                                    <button onClick={() => handleApprove(m.id)} className="text-xs text-blue-600 font-medium hover:underline bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100">
                                                        Approve & Release
                                                    </button>
                                                ) : (
                                                    <span className="text-xs text-slate-400 font-medium italic">
                                                        Awaiting Payee Request
                                                    </span>
                                                )
                                            ) : (
                                                m.status === 'Payment Requested' ? (
                                                    <button className="text-xs text-amber-600 font-medium bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100 opacity-80 cursor-default">
                                                        Waiting on Payer
                                                    </button>
                                                ) : (
                                                    <button onClick={() => handleRequestPayment(m.id)} className="text-xs text-emerald-600 font-medium hover:underline bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100">
                                                        Ask for Payment
                                                    </button>
                                                )
                                            )
                                        ) : null}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all scale-100">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-slate-900">Create Milestone</h3>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleCreate} className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-sm font-medium text-slate-700">Contract</label>
                                <select required className="input-base w-full bg-white" value={formData.contractId} onChange={(e) => setFormData({ ...formData, contractId: e.target.value })}>
                                    <option value="">Select contract...</option>
                                    {contracts.map(c => <option key={c.id} value={c.id}>{c.title} ({c.id})</option>)}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-sm font-medium text-slate-700">Milestone Title</label>
                                <input type="text" required placeholder="e.g. Phase 1 Delivery" className="input-base w-full" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Amount ($)</label>
                                    <input type="number" required min="1" placeholder="0.00" className="input-base w-full font-mono" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} />
                                    {formData.contractId && (() => {
                                        const sc = contracts.find(c => c.id === formData.contractId);
                                        if (!sc) return null;
                                        const used = milestones.filter(m => m.contractId === formData.contractId).reduce((acc, m) => acc + Number(m.amount), 0);
                                        const remaining = Number(sc.value) - used;
                                        return <p className="text-xs text-slate-400">Remaining budget: <strong>${remaining.toLocaleString()}</strong></p>;
                                    })()}
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Due Date</label>
                                    {(() => {
                                        const sc = contracts.find(c => c.id === formData.contractId);
                                        const minDate = sc?.startDate ? sc.startDate.split('T')[0] : undefined;
                                        const maxDate = sc?.endDate ? sc.endDate.split('T')[0] : undefined;
                                        return (
                                            <>
                                                <input
                                                    type="date"
                                                    required
                                                    min={minDate}
                                                    max={maxDate}
                                                    className="input-base w-full"
                                                    value={formData.dueDate}
                                                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                                                />
                                                {minDate && maxDate && (
                                                    <p className="text-xs text-slate-400">Between {minDate} and {maxDate}</p>
                                                )}
                                            </>
                                        );
                                    })()}
                                </div>
                            </div>
                            <div className="pt-4">
                                <button type="submit" disabled={isProcessing} className="w-full btn-primary py-3 flex items-center justify-center gap-2">
                                    {isProcessing ? 'Creating...' : 'Create Milestone'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MilestonesPage;
