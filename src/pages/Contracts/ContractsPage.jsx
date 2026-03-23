
import React, { useState, useEffect } from 'react';
import {
    Plus, Search, Filter, FileText, MoreHorizontal, User,
    Calendar, Clock, CheckCircle, AlertTriangle,
    Trash2, Send, PenTool
} from 'lucide-react';
import { useSelector } from 'react-redux';
import CreateContract from './CreateContract';
import ContractView from './ContractView';
import ContractStudio from './ContractStudio';

const ContractsPage = () => {
    const { user } = useSelector(state => state.auth);
    const [viewMode, setViewMode] = useState('list'); // 'list', 'create', 'view', 'studio'
    const [selectedContract, setSelectedContract] = useState(null);
    const [contracts, setContracts] = useState([]);
    const [contractFunds, setContractFunds] = useState({}); // { contractId: depositedAmount }
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [selectedContracts, setSelectedContracts] = useState([]);

    // Initial setup state for new studio contracts
    const [pendingData, setPendingData] = useState({
        title: 'New Contract',
        counterpartyName: '',
        counterpartyEmail: '',
        totalValue: '',
        currency: 'USD',
        startDate: '',
        endDate: '',
        expirationAction: '',
        otherExpirationDetails: '',
        initiatorRole: ''
    });

    // Click outside listener to close menus
    useEffect(() => {
        const handleClickOutside = () => setActiveMenuId(null);
        window.addEventListener('click', handleClickOutside);
        return () => window.removeEventListener('click', handleClickOutside);
    }, []);

    const handleMenuAction = async (e, action, contract) => {
        e.stopPropagation();
        setActiveMenuId(null);

        if (action === 'delete') {
            if (window.confirm('Are you sure you want to delete this contract? This action cannot be undone.')) {
                try {
                    await fetch(`http://localhost:3001/api/contracts/${contract.id}`, { method: 'DELETE' });
                    setContracts(prev => prev.filter(c => c.id !== contract.id));
                } catch (err) {
                    alert('Error deleting: ' + err.message);
                }
            }
        } else if (action === 'invite') {
            alert(`Invitation sent to ${contract.counterpartyEmail} successfully.`);
        } else if (action === 'sign') {
            try {
                const signCheck = await fetch(`http://localhost:3001/api/signatures/${user.uid}`);
                if (!signCheck.ok) {
                    if (signCheck.status === 404) {
                        alert("You must create your digital signature in Settings first! Redirecting...");
                        window.location.href = '/settings';
                        return;
                    }
                    throw new Error("Failed to verify signature.");
                }

                const res = await fetch(`http://localhost:3001/api/contracts/${contract.id}/sign`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ uid: user.uid, email: user.email })
                });
                if (!res.ok) {
                    const errorObj = await res.json();
                    throw new Error(errorObj.error || 'Server error');
                }
                alert("Contract signed successfully!");
            } catch (err) {
                alert('Error signing contract: ' + err.message);
            }
        }
    };

    const hasSigned = (contract) => {
        if (contract.initiator_uid === user?.uid) return contract.initiator_signed === 1;
        if (contract.counterpartyEmail?.toLowerCase() === user?.email?.toLowerCase()) return contract.counterparty_signed === 1;
        return false;
    };

    const toggleMenu = (e, id) => {
        e.stopPropagation();
        setActiveMenuId(activeMenuId === id ? null : id);
    };

    useEffect(() => {
        if (!user) return;

        const fetchContracts = async () => {
            try {
                const [contractsRes, fundsRes] = await Promise.all([
                    fetch(`http://localhost:3001/api/contracts?uid=${user.uid}&email=${user.email}`),
                    fetch(`http://localhost:3001/api/funds?uid=${user.uid}&email=${user.email}`)
                ]);
                const contractsData = await contractsRes.json();
                const fundsData = await fundsRes.json();

                if (contractsData.data) setContracts(contractsData.data);

                // Build a map: contractId -> deposited amount
                if (fundsData.contracts) {
                    const fundsMap = {};
                    fundsData.contracts.forEach(c => { fundsMap[c.id] = c.deposited || 0; });
                    setContractFunds(fundsMap);
                }

                setLoading(false);
            } catch (err) {
                console.error("Failed to fetch contracts:", err);
                setLoading(false);
            }
        };

        fetchContracts();
        const interval = setInterval(fetchContracts, 10000);
        return () => clearInterval(interval);
    }, [user]);

    const handleCreateSuccess = (newContract) => {
        setSelectedContract(newContract);
        setViewMode('list');
    };

    const handleViewContract = (contract) => {
        setSelectedContract(contract);
        setViewMode('view');
    };

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            const visibleIds = filteredContracts.map(c => c.id);
            setSelectedContracts(visibleIds);
        } else {
            setSelectedContracts([]);
        }
    };

    const handleSelectContract = (e, id) => {
        e.stopPropagation();
        if (e.target.checked) {
            setSelectedContracts(prev => [...prev, id]);
        } else {
            setSelectedContracts(prev => prev.filter(cId => cId !== id));
        }
    };

    const handleBulkDelete = async () => {
        if (window.confirm(`Are you sure you want to delete ${selectedContracts.length} contracts? This action cannot be undone.`)) {
            try {
                const idsToDelete = [...selectedContracts];
                setContracts(prev => prev.filter(c => !idsToDelete.includes(c.id)));
                setSelectedContracts([]);
                for (let id of idsToDelete) {
                    await fetch(`http://localhost:3001/api/contracts/${id}`, { method: 'DELETE' });
                }
            } catch (err) {
                alert('Error deleting contracts: ' + err.message);
            }
        }
    };

    const handleBulkInvite = () => {
        alert(`Invitations sent to ${selectedContracts.length} contracts successfully.`);
        setSelectedContracts([]);
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Active': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100"><CheckCircle size={12} /> Active</span>;
            case 'Pending':
            case 'Pending Counterparty': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-100"><Clock size={12} /> Pending Signatures</span>;
            case 'Awaiting Deposit': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100"><Clock size={12} /> Awaiting Deposit</span>;
            case 'Draft': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200"><FileText size={12} /> Draft</span>;
            case 'Disputed': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-100"><AlertTriangle size={12} /> Disputed</span>;
            default: return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-50 text-slate-600 border border-slate-200">{status}</span>;
        }
    };

    const filteredContracts = contracts.filter(c =>
        c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.counterpartyEmail.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (viewMode === 'create') {
        return <CreateContract onCancel={() => setViewMode('list')} onSuccess={handleCreateSuccess} />;
    }

    if (viewMode === 'init') {
        const getNextDay = (dateStr) => {
            if (!dateStr) return '';
            const date = new Date(dateStr);
            date.setDate(date.getDate() + 1);
            return date.toISOString().split('T')[0];
        };

        return (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm animate-fade-in mb-10 overflow-hidden flex flex-col font-sans relative">
                <div className="w-full max-w-4xl mx-auto px-8 py-12 flex-1 flex flex-col">
                    <div className="mb-10 text-center">
                        <h2 className="text-4xl font-black text-slate-900 mb-3 tracking-tight">Initialize New Contract</h2>
                        <p className="text-lg text-slate-500">Configure your agreement terms and counterparty details to prepare the workspace.</p>
                    </div>

                    <div className="space-y-8 flex-1">
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Contract Title</label>
                            <input
                                type="text"
                                value={pendingData.title}
                                onChange={e => setPendingData({ ...pendingData, title: e.target.value })}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                                placeholder="e.g. Service Agreement"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Counterparty Name</label>
                            <input
                                type="text"
                                value={pendingData.counterpartyName}
                                onChange={e => setPendingData({ ...pendingData, counterpartyName: e.target.value })}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                                placeholder="e.g. Acme Corporation"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Counterparty Email <span className="text-slate-400 font-normal normal-case tracking-normal ml-1">(for execution)</span></label>
                            <input
                                type="email"
                                value={pendingData.counterpartyEmail}
                                onChange={e => setPendingData({ ...pendingData, counterpartyEmail: e.target.value })}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                                placeholder="contact@acme.com"
                            />
                            {pendingData.counterpartyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pendingData.counterpartyEmail) && (
                                <p className="text-red-500 text-xs mt-1 font-medium">Please provide a valid email format.</p>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Total Value</label>
                                <div className="flex gap-2">
                                    <select
                                        value={pendingData.currency}
                                        onChange={e => setPendingData({ ...pendingData, currency: e.target.value })}
                                        className="w-[90px] px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                                    >
                                        <option value="USD">USD</option>
                                        <option value="EUR">EUR</option>
                                        <option value="GBP">GBP</option>
                                        <option value="INR">INR</option>
                                        <option value="JPY">JPY</option>
                                        <option value="CNY">CNY</option>
                                    </select>
                                    <input
                                        type="number"
                                        value={pendingData.totalValue}
                                        onChange={e => setPendingData({ ...pendingData, totalValue: e.target.value })}
                                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                                        placeholder="0.00"
                                    />
                                </div>
                                {pendingData.totalValue && Number(pendingData.totalValue) < 100 && (
                                    <p className="text-red-500 text-xs mt-1 font-medium">Total value must be at least 100.</p>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Start Date</label>
                                    <input
                                        type="date"
                                        min={new Date().toISOString().split('T')[0]}
                                        value={pendingData.startDate}
                                        onChange={e => setPendingData({ ...pendingData, startDate: e.target.value })}
                                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">End Date</label>
                                    <input
                                        type="date"
                                        min={getNextDay(pendingData.startDate)}
                                        value={pendingData.endDate}
                                        onChange={e => setPendingData({ ...pendingData, endDate: e.target.value })}
                                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all disabled:opacity-50"
                                        disabled={!pendingData.startDate}
                                    />
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Your Role</label>
                            <select
                                value={pendingData.initiatorRole}
                                onChange={e => setPendingData({ ...pendingData, initiatorRole: e.target.value })}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all mb-2"
                            >
                                <option value="" disabled>Select your role...</option>
                                <option value="Payer">Payer (I am funding this contract)</option>
                                <option value="Payee">Payee (I am providing services/goods)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">If Project Expires Incomplete</label>
                            <select
                                value={pendingData.expirationAction}
                                onChange={e => setPendingData({ ...pendingData, expirationAction: e.target.value })}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all mb-2"
                            >
                                <option value="" disabled>Select an action...</option>
                                <option value="Release Full Payment to Counterparty">Release Full Payment to Counterparty</option>
                                <option value="Lock the Funds">Lock the Funds</option>
                                <option value="Other">Other</option>
                            </select>

                            {pendingData.expirationAction === 'Other' && (
                                <>
                                    <textarea
                                        value={pendingData.otherExpirationDetails}
                                        onChange={e => setPendingData({ ...pendingData, otherExpirationDetails: e.target.value })}
                                        className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all min-h-[100px]"
                                        placeholder="Provide detailed legal terms (minimum 200 words)..."
                                    />
                                    <p className="text-xs text-slate-500 mt-1 flex justify-between">
                                        <span>Required words to validate terms:</span>
                                        <span className={`${pendingData.otherExpirationDetails.trim().split(/\s+/).filter(Boolean).length > 200 ? 'text-emerald-500' : 'text-red-500 font-bold'}`}>
                                            {pendingData.otherExpirationDetails.trim().split(/\s+/).filter(Boolean).length} / 201
                                        </span>
                                    </p>
                                    {pendingData.otherExpirationDetails.trim().split(/\s+/).filter(Boolean).length <= 200 && pendingData.otherExpirationDetails.trim().length > 0 && (
                                        <p className="text-red-500 text-xs mt-1 font-medium">Provide at least 200 words for the explicit 'Other' definition.</p>
                                    )}
                                </>
                            )}
                        </div>
                    </div>

                    <div className="mt-12 flex justify-end gap-4 pt-6 border-t border-slate-100 bg-white">
                        <button
                            onClick={() => setViewMode('list')}
                            className="px-6 py-3 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors font-semibold shadow-sm border border-slate-200"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={() => setViewMode('studio')}
                            disabled={
                                !pendingData.counterpartyEmail ||
                                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pendingData.counterpartyEmail) ||
                                !pendingData.totalValue ||
                                Number(pendingData.totalValue) < 100 ||
                                !pendingData.startDate ||
                                !pendingData.endDate ||
                                new Date(pendingData.endDate) <= new Date(pendingData.startDate) ||
                                !pendingData.expirationAction ||
                                !pendingData.initiatorRole ||
                                (pendingData.expirationAction === 'Other' && pendingData.otherExpirationDetails.trim().split(/\s+/).filter(Boolean).length <= 200)
                            }
                            className="px-8 py-3 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/10 font-bold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-base"
                        >
                            Build Execution Workspace
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (viewMode === 'studio') {
        return <ContractStudio onBack={() => setViewMode('list')} onSave={handleCreateSuccess} initialData={pendingData} />;
    }

    if (viewMode === 'view' && selectedContract) {
        return <ContractView contract={selectedContract} onBack={() => setViewMode('list')} onEdit={() => {
            setPendingData({
                id: selectedContract.id,
                title: selectedContract.title || '',
                counterpartyName: selectedContract.counterpartyName || '',
                counterpartyEmail: selectedContract.counterpartyEmail || '',
                totalValue: selectedContract.value || '',
                currency: selectedContract.currency || 'USD',
                startDate: selectedContract.startDate || '',
                endDate: selectedContract.endDate || '',
                expirationAction: selectedContract.expirationAction || '',
                otherExpirationDetails: selectedContract.otherExpirationDetails || '',
                initiatorRole: selectedContract.initiatorRole || 'Payer',
                content: selectedContract.content
            });
            setViewMode('studio');
        }} />;
    }

    return (
        <div className="space-y-8 animate-fade-in pb-10 font-sans">
            {/* Page Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Contract Control Center</h1>
                    <p className="text-slate-500 text-sm mt-1">Create, manage, and sign your digital legal agreements.</p>
                </div>
                <button
                    onClick={() => setViewMode('init')}
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/10 flex items-center gap-2"
                >
                    <Plus size={18} /> Create Contract
                </button>
            </div>

            {/* List View Controls */}
            <div className="flex flex-col md:flex-row gap-4 justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="relative w-full md:w-96">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search contracts..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-slate-900 focus:border-slate-400 outline-none transition-all"
                    />
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <button className="px-3 py-2 text-slate-600 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 flex items-center gap-2">
                        <Filter size={16} /> Filter
                    </button>
                </div>
            </div>

            {/* Contracts Table */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-visible pb-32">
                {selectedContracts.length > 0 && (
                    <div className="bg-blue-50/50 border-b border-blue-100 p-4 flex items-center justify-between animate-fade-in">
                        <span className="text-sm font-semibold text-blue-900">
                            {selectedContracts.length} contract{selectedContracts.length > 1 ? 's' : ''} selected
                        </span>
                        <div className="flex gap-3">
                            <button
                                onClick={handleBulkInvite}
                                className="px-3 py-1.5 flex items-center gap-2 text-sm font-medium text-blue-700 bg-blue-100/50 rounded-lg hover:bg-blue-200/50 transition-colors"
                            >
                                <Send size={14} /> Send Invites
                            </button>
                            <button
                                onClick={handleBulkDelete}
                                className="px-3 py-1.5 flex items-center gap-2 text-sm font-medium text-red-700 bg-red-100/50 rounded-lg hover:bg-red-200/50 transition-colors"
                            >
                                <Trash2 size={14} /> Delete Selected
                            </button>
                        </div>
                    </div>
                )}
                <div className="overflow-x-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase font-semibold tracking-wider border-b border-slate-100">
                                <th className="px-6 py-4 w-12 text-center">
                                    <input
                                        type="checkbox"
                                        checked={filteredContracts.length > 0 && selectedContracts.length === filteredContracts.length}
                                        onChange={handleSelectAll}
                                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                    />
                                </th>
                                <th className="px-6 py-4">Contract Details</th>
                                <th className="px-6 py-4">Counterparty</th>
                                <th className="px-6 py-4">Value</th>
                                <th className="px-6 py-4">Timeline</th>
                                <th className="px-6 py-4">Role</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Created Date</th>
                                <th className="px-6 py-4"></th>
                            </tr>
                        </thead>
                        <tbody className="text-sm divide-y divide-slate-100">
                            {filteredContracts.length > 0 ? filteredContracts.map((contract) => (
                                <tr
                                    key={contract.id}
                                    onClick={() => handleViewContract(contract)}
                                    className={`transition-colors cursor-pointer group relative ${selectedContracts.includes(contract.id) ? 'bg-blue-50/30' : 'hover:bg-slate-50/80'}`}
                                >
                                    <td className="px-6 py-4 text-center">
                                        <input
                                            type="checkbox"
                                            checked={selectedContracts.includes(contract.id)}
                                            onChange={(e) => handleSelectContract(e, contract.id)}
                                            onClick={(e) => e.stopPropagation()}
                                            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                        />
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                                <FileText size={18} />
                                            </div>
                                            <div>
                                                <p className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">{contract.title}</p>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded text-[10px] font-bold tracking-wider font-mono">
                                                        ID: {contract.id.slice(0, 8).toUpperCase()}
                                                    </span>
                                                    <p className="text-xs text-slate-500 truncate max-w-[150px]">{contract.description}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2 text-slate-700">
                                            <User size={14} className="text-slate-400" />
                                            <span>{contract.counterpartyEmail}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 font-bold text-slate-900">
                                        {contract.currency} {contract.value}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-xs text-slate-500 flex flex-col gap-1">
                                            <span><span className="font-semibold text-slate-700">Start:</span> {contract.startDate ? new Date(contract.startDate).toLocaleDateString() : 'TBD'}</span>
                                            <span><span className="font-semibold text-slate-700">End:</span> {contract.endDate ? new Date(contract.endDate).toLocaleDateString() : 'TBD'}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`text-xs px-2 py-1 rounded max-w-fit font-medium ${contract.initiator_uid === user.uid ? 'bg-violet-50 text-violet-700' : 'bg-orange-50 text-orange-700'}`}>
                                            {contract.initiator_uid === user.uid ? 'Initiator' : 'Counterparty'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        {getStatusBadge(contract.status)}
                                    </td>
                                    <td className="px-6 py-4 text-right text-slate-500 font-mono text-xs">
                                        {contract.created_at ? new Date(contract.created_at).toLocaleDateString() : 'Just now'}
                                    </td>
                                    <td className="px-6 py-4 text-right relative">
                                        <button
                                            onClick={(e) => toggleMenu(e, contract.id)}
                                            className={`p-2 rounded-full transition-colors ${activeMenuId === contract.id ? 'bg-slate-200 text-slate-900' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
                                        >
                                            <MoreHorizontal size={16} />
                                        </button>

                                        {/* Dropdown Menu */}
                                        {activeMenuId === contract.id && (
                                            <div className="absolute right-0 top-12 w-52 bg-white border border-slate-200 rounded-lg shadow-xl z-50 animate-fade-in-up flex flex-col items-start py-1 overflow-visible">
                                                {!hasSigned(contract) && (
                                                    <button
                                                        onClick={(e) => handleMenuAction(e, 'sign', contract)}
                                                        className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2 border-b border-slate-50 font-medium"
                                                    >
                                                        <PenTool size={14} className="text-emerald-500" /> Sign Contract
                                                    </button>
                                                )}
                                                <button
                                                    onClick={(e) => handleMenuAction(e, 'invite', contract)}
                                                    className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2 border-b border-slate-50"
                                                >
                                                    <Send size={14} className="text-blue-500" /> Invite to Sign
                                                </button>
                                                {contractFunds[contract.id] > 0 ? (
                                                    <div className="w-full px-4 py-2 text-left text-sm text-slate-400 flex items-center gap-2 cursor-not-allowed" title="Cannot delete: this contract has deposited funds">
                                                        <Trash2 size={14} /> Delete <span className="text-[10px] ml-auto bg-slate-100 text-slate-400 px-1.5 rounded">Locked</span>
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={(e) => handleMenuAction(e, 'delete', contract)}
                                                        className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                                                    >
                                                        <Trash2 size={14} /> Delete
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan="9" className="px-6 py-12 text-center text-slate-500">
                                        <div className="flex flex-col items-center gap-3">
                                            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-slate-400">
                                                <FileText size={24} />
                                            </div>
                                            <p className="font-medium text-slate-900">No contracts found</p>
                                            <p className="text-sm">Create your first contract to get started.</p>
                                            <button
                                                onClick={() => setViewMode('init')}
                                                className="mt-2 text-sm font-medium text-blue-600 hover:underline"
                                            >
                                                Create Contract
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default ContractsPage;
