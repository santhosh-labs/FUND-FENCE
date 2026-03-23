import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Scale, AlertCircle, CheckCircle, Clock, ShieldAlert, Plus, MessageSquare, X } from 'lucide-react';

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

const DisputesPage = () => {
    const [disputes, setDisputes] = useState([]);
    const [stats, setStats] = useState({ active: 0, frozen: 0, resolved: 0 });
    const [showModal, setShowModal] = useState(false);
    const [viewDispute, setViewDispute] = useState(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [showMeetingModal, setShowMeetingModal] = useState(false);
    const [meetingDate, setMeetingDate] = useState('');
    const [selectedDisputeId, setSelectedDisputeId] = useState(null);
    const [contracts, setContracts] = useState([]);
    const [formData, setFormData] = useState({ contractId: '', title: '', amount: '' });
    const user = useSelector(state => state.auth.user);

    const isSupport = user?.email?.toLowerCase() === 'santhosh.pdkvcet@gmail.com' || user?.role === 'support';

    const fetchDisputes = async () => {
        try {
            const queryParam = isSupport ? '' : `?uid=${user?.uid || ''}&email=${user?.email || ''}`;
            const res = await fetch(`http://localhost:3001/api/disputes${queryParam}`);
            const json = await res.json();
            if (json.data) {
                setDisputes(json.data);
                const isResolved = (d) => !!(d.status === 'Resolved' || (d.action_status && d.action_status.includes('Resolved')) || d.action_status === 'Fund Released' || d.action_status === 'Fund Approved');
                const activeCount = json.data.filter(d => !isResolved(d)).length;
                const resolvedCount = json.data.filter(d => isResolved(d)).length;
                const frozenAmount = json.data.reduce((acc, d) => !isResolved(d) ? acc + d.amount : acc, 0);

                setStats({ active: activeCount, frozen: frozenAmount, resolved: resolvedCount });
            }
        } catch (err) {
            console.error("Failed to fetch disputes:", err);
        }
    };

    useEffect(() => {
        if (!user) return;
        fetchDisputes();
        fetch(`http://localhost:3001/api/contracts?uid=${user.uid}&email=${user.email}`)
            .then(res => res.json())
            .then(json => { if (json.data) setContracts(json.data); })
            .catch(console.error);
    }, []);

    const handleCreate = async (e) => {
        e.preventDefault();
        setIsProcessing(true);
        try {
            const res = await fetch('http://localhost:3001/api/disputes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            if (res.ok) {
                setShowModal(false);
                setFormData({ contractId: '', title: '', amount: '' });
                fetchDisputes();
            } else {
                alert('Failed to file dispute');
            }
        } catch (err) {
            alert('Error filing dispute');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleResolve = async (id) => {
        try {
            const res = await fetch(`http://localhost:3001/api/disputes/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'Resolved', action_status: 'Resolved by User' })
            });
            if (res.ok) {
                fetchDisputes();
            } else {
                alert('Failed to resolve dispute');
            }
        } catch (err) {
            alert('Error resolving dispute');
        }
    };

    const handleSupportAction = async (id, payload) => {
        try {
            const res = await fetch(`http://localhost:3001/api/disputes/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) fetchDisputes();
            else alert('Failed to apply action');
        } catch (err) {
            alert('Error applying action');
        }
    };

    const promptMeeting = (id) => {
        setSelectedDisputeId(id);
        setMeetingDate('');
        setShowMeetingModal(true);
    };

    const submitMeeting = () => {
        if (meetingDate && selectedDisputeId) {
            handleSupportAction(selectedDisputeId, { meeting_date: meetingDate, status: 'Awaiting Action' });
            setShowMeetingModal(false);
        }
    };

    const handleReleaseFund = async (dispute) => {
        if (window.confirm("Are you sure you want to release the fund entirely to the appropriate party? This action will resolve the case forever.")) {
            // First mark dispute as resolved
            await handleSupportAction(dispute.id, { action_status: 'Fund Released', status: 'Resolved' });
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Resolved': return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
            case 'In Review': return 'bg-blue-50 text-blue-700 border border-blue-100';
            case 'Awaiting Action': return 'bg-amber-50 text-amber-700 border border-amber-100';
            default: return 'bg-slate-50 text-slate-600 border border-slate-200';
        }
    };

    return (
        <div className="space-y-8 animate-fade-in pb-10">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        {isSupport ? "Support Portal - Disputes Clearing" : "Dispute Resolution"}
                    </h1>
                    <p className="text-slate-500 text-sm mt-1">
                        {isSupport
                            ? "Manage escalated issues, approve or lock funds, and schedule arbitration meetings."
                            : "Manage escalated issues, provide evidence, and track resolutions securely."}
                    </p>
                </div>
                {!isSupport && (
                    <button onClick={() => setShowModal(true)} className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20 flex items-center gap-2">
                        <ShieldAlert size={18} /> File a Dispute
                    </button>
                )}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard title="Active Disputes" value={stats.active} colorClass="bg-red-500/10 text-red-600" icon={<AlertCircle size={20} />} />
                <StatCard title="Funds Frozen" value={`$${stats.frozen.toLocaleString()}`} colorClass="bg-amber-500/10 text-amber-600" icon={<Scale size={20} />} />
                <StatCard title="Resolved Cases" value={stats.resolved} colorClass="bg-emerald-500/10 text-emerald-600" icon={<CheckCircle size={20} />} />
            </div>

            {/* Main Content */}
            <div className="card-base p-0 overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">Case Directory</h2>
                        <p className="text-xs text-slate-500 mt-1">All active and past dispute cases associated with your contracts.</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-semibold tracking-wider border-b border-slate-100">
                                <th className="px-6 py-4">Case Details</th>
                                <th className="px-6 py-4">Contract Reference</th>
                                <th className="px-6 py-4">Frozen Amount</th>
                                <th className="px-6 py-4">Date Filed</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm divide-y divide-slate-100">
                            {disputes.map((d) => (
                                <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col">
                                            <span className="font-semibold text-slate-900">{d.title}</span>
                                            <span className="text-xs text-slate-400 mt-0.5">ID: {d.id}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-slate-500 text-xs">{d.contractName || d.contractId}</td>
                                    <td className="px-6 py-4 font-bold text-slate-900">${d.amount ? d.amount.toLocaleString() : '0'}</td>
                                    <td className="px-6 py-4 text-slate-500">{d.dateFiled}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col gap-1 items-start">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusBadge(d.status)}`}>
                                                {d.status}
                                            </span>
                                            {d.action_status && d.action_status !== 'Pending' && (
                                                <span className="px-2 py-0.5 rounded text-[10px] uppercase tracking-wider font-bold bg-purple-50 text-purple-700 border border-purple-100">
                                                    {d.action_status}
                                                </span>
                                            )}
                                            {d.meeting_date && (
                                                <span className="text-[10px] text-slate-500 font-medium whitespace-nowrap">
                                                    Meeting: {d.meeting_date}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {isSupport ? (
                                            (d.action_status !== 'Fund Approved' && d.action_status !== 'Fund Released') ? (
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => handleReleaseFund(d)} className="text-emerald-700 hover:text-white bg-emerald-50 hover:bg-emerald-600 border border-emerald-200 font-medium text-xs px-2.5 py-1.5 rounded-lg transition-colors">
                                                        Release Fund
                                                    </button>
                                                    {d.action_status !== 'Fund Locked' && (
                                                        <button onClick={() => handleSupportAction(d.id, { action_status: 'Fund Locked' })} className="text-red-700 hover:text-white bg-red-50 hover:bg-red-600 border border-red-200 font-medium text-xs px-2.5 py-1.5 rounded-lg transition-colors">
                                                            Lock Fund
                                                        </button>
                                                    )}
                                                    <button onClick={() => promptMeeting(d.id)} className="text-blue-700 hover:text-white bg-blue-50 hover:bg-blue-600 border border-blue-200 font-medium text-xs px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors">
                                                        <Clock size={12} /> Set Meeting
                                                    </button>
                                                </div>
                                            ) : (
                                                <button onClick={() => setViewDispute(d)} className="text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 font-medium text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 ml-auto transition-colors">
                                                    <MessageSquare size={14} /> View Case
                                                </button>
                                            )
                                        ) : (
                                            (d.status !== 'Resolved' && d.action_status !== 'Fund Approved' && d.action_status !== 'Fund Released' && d.action_status !== 'Resolved by User') ? (
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => handleResolve(d.id)} className="text-emerald-700 hover:text-white bg-emerald-50 hover:bg-emerald-600 border border-emerald-200 font-medium text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors">
                                                        <CheckCircle size={14} /> Resolve
                                                    </button>
                                                    <button onClick={() => setViewDispute(d)} className="text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 font-medium text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors">
                                                        <MessageSquare size={14} /> View
                                                    </button>
                                                </div>
                                            ) : (
                                                <button onClick={() => setViewDispute(d)} className="text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 font-medium text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 ml-auto transition-colors">
                                                    <MessageSquare size={14} /> View Case
                                                </button>
                                            )
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            {
                showModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all scale-100">
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <ShieldAlert size={20} className="text-red-500" />
                                    File a Dispute
                                </h3>
                                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                                    <X size={20} />
                                </button>
                            </div>
                            <form onSubmit={handleCreate} className="p-6 space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Contract</label>
                                    <select required className="input-base w-full bg-white" value={formData.contractId} onChange={(e) => setFormData({ ...formData, contractId: e.target.value })}>
                                        <option value="">Select an active contract...</option>
                                        {contracts.map(c => <option key={c.id} value={c.id}>{c.title} ({c.id})</option>)}
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Dispute Reason / Title</label>
                                    <input type="text" required placeholder="e.g. Missed deadline on Phase 1" className="input-base w-full" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium text-slate-700">Disputed Amount ($)</label>
                                    <input type="number" required min="1" placeholder="0.00" className="input-base w-full font-mono" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} />
                                </div>
                                <div className="pt-4">
                                    <button type="submit" disabled={isProcessing} className="w-full bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors">
                                        {isProcessing ? 'Submitting...' : 'Submit Dispute'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* View Dispute Detail Modal */}
            {viewDispute && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                <MessageSquare size={20} className="text-blue-500" />
                                Dispute Details
                            </h3>
                            <button onClick={() => setViewDispute(null)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={20} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-slate-50 rounded-xl p-4">
                                    <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Case ID</p>
                                    <p className="font-bold text-slate-900 text-sm">{viewDispute.id}</p>
                                </div>
                                <div className="bg-slate-50 rounded-xl p-4">
                                    <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Status</p>
                                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadge(viewDispute.status)}`}>{viewDispute.status}</span>
                                </div>
                            </div>
                            <div className="bg-slate-50 rounded-xl p-4">
                                <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Dispute Title</p>
                                <p className="font-semibold text-slate-900">{viewDispute.title}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-slate-50 rounded-xl p-4">
                                    <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Contract</p>
                                    <p className="text-sm text-slate-700 font-medium">{viewDispute.contractName || viewDispute.contractId}</p>
                                </div>
                                <div className="bg-slate-50 rounded-xl p-4">
                                    <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Disputed Amount</p>
                                    <p className="font-bold text-slate-900">${viewDispute.amount ? viewDispute.amount.toLocaleString() : '0'}</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-slate-50 rounded-xl p-4">
                                    <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Date Filed</p>
                                    <p className="text-sm text-slate-700">{viewDispute.dateFiled}</p>
                                </div>
                                <div className="bg-slate-50 rounded-xl p-4">
                                    <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">Admin Action</p>
                                    <p className="text-sm font-semibold text-purple-700">{viewDispute.action_status || 'Pending'}</p>
                                </div>
                            </div>
                            {viewDispute.meeting_date && (
                                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-center gap-3">
                                    <Clock size={16} className="text-blue-500 shrink-0" />
                                    <div>
                                        <p className="text-xs text-blue-600 font-semibold uppercase tracking-wider">Arbitration Meeting Scheduled</p>
                                        <p className="text-sm font-bold text-blue-900 mt-0.5">{viewDispute.meeting_date}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="px-6 pb-6">
                            <button onClick={() => setViewDispute(null)} className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition-colors">Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Set Meeting Modal */}
            {showMeetingModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all scale-100">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-blue-50">
                            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                <Clock size={20} className="text-blue-500" />
                                Schedule Arbitration Meeting
                            </h3>
                            <button onClick={() => setShowMeetingModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="bg-blue-50/50 p-4 border border-blue-100 rounded-lg flex gap-3 text-sm text-blue-800">
                                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                                <p>An email notification will be automatically sent to both parties regarding this scheduled meeting time.</p>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-sm font-medium text-slate-700">Meeting Date & Time</label>
                                <input type="text" placeholder="e.g. 2026-03-25 10:00 AM" className="input-base w-full" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} />
                            </div>
                            <div className="pt-4 flex justify-end gap-3">
                                <button onClick={() => setShowMeetingModal(false)} className="px-5 py-2.5 text-slate-600 font-medium hover:bg-slate-100 rounded-lg transition-colors">Cancel</button>
                                <button onClick={submitMeeting} disabled={!meetingDate} className="px-5 py-2.5 bg-blue-600 text-white font-medium hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50">Schedule Meeting</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};

export default DisputesPage;

