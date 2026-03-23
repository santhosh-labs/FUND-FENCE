import React, { useState } from 'react';
import { ShieldCheck, Building2, FileSignature } from 'lucide-react';
import KYCModule from './components/KYCModule';
import BankDetailsModule from './components/BankDetailsModule';
import DigitalSignatureModule from './components/DigitalSignatureModule';

const CompliancePage = () => {
    const [activeTab, setActiveTab] = useState('kyc');

    const tabs = [
        { id: 'kyc', label: 'KYC Verification', icon: <ShieldCheck size={18} /> },
        { id: 'bank', label: 'Bank Details', icon: <Building2 size={18} /> },
        { id: 'signature', label: 'Digital Signature', icon: <FileSignature size={18} /> }
    ];

    return (
        <div className="max-w-6xl mx-auto p-6 lg:p-8 font-inter animate-fade-in">
            {/* Page Header */}
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Compliance & Trust</h1>
                <p className="text-slate-500 mt-1 text-sm">Manage your identity verification, banking details, and security settings.</p>
            </div>

            <div className="flex flex-col lg:flex-row gap-8 items-start">
                {/* Sidebar Navigation */}
                <nav className="w-full lg:w-64 shrink-0 space-y-1 lg:sidebar-sticky top-24">
                    <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 hidden lg:block">Settings</p>
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 group ${activeTab === tab.id
                                ? 'bg-slate-900 text-white shadow-md shadow-slate-200'
                                : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                }`}
                        >
                            <span className={`${activeTab === tab.id ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`}>
                                {tab.icon}
                            </span>
                            {tab.label}
                        </button>
                    ))}
                </nav>

                {/* Main Content Area */}
                <div className="flex-1 w-full min-w-0">
                    <div className="h-full">
                        {activeTab === 'kyc' && <KYCModule />}
                        {activeTab === 'bank' && <BankDetailsModule />}
                        {activeTab === 'signature' && <DigitalSignatureModule />}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CompliancePage;
