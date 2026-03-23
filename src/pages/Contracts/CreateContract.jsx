import React, { useState, useEffect } from 'react';
import {
    FileText, Calendar, DollarSign, User, MapPin, Scale, ArrowLeft, Save,
    Briefcase, ChevronRight, CheckCircle2, Building2, Gavel, FileCheck
} from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useSelector } from 'react-redux';

const InputGroup = ({ label, value, onChange, placeholder, type = "text", disabled = false, required = false }) => (
    <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">
            {label} {required && <span className="text-red-500">*</span>}
        </label>
        <input
            type={type}
            className={`w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all ${disabled ? 'opacity-60 cursor-not-allowed' : 'hover:bg-white hover:border-slate-300'}`}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            disabled={disabled}
        />
    </div>
);

const SelectGroup = ({ label, value, onChange, options }) => (
    <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">
            {label}
        </label>
        <div className="relative">
            <select
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none appearance-none transition-all hover:bg-white cursor-pointer"
                value={value}
                onChange={onChange}
            >
                {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <ChevronRight size={14} className="rotate-90" />
            </div>
        </div>
    </div>
);

const CreateContract = ({ onCancel, onSuccess }) => {
    const { user } = useSelector(state => state.auth);
    const [step, setStep] = useState(1);
    const [maxStep, setMaxStep] = useState(1);
    const [loading, setLoading] = useState(false);

    const steps = [
        { id: 1, label: 'Party Details', icon: <User size={18} />, desc: 'Define who is involved' },
        { id: 2, label: 'Scope & Project', icon: <Briefcase size={18} />, desc: 'What is being delivered?' },
        { id: 3, label: 'Financials', icon: <DollarSign size={18} />, desc: 'Payment terms & value' },
        { id: 4, label: 'Legal & Governance', icon: <Gavel size={18} />, desc: 'Jurisdiction & clauses' }
    ];

    const [formData, setFormData] = useState({
        // 1. Party A
        partyA: {
            legalName: '',
            email: '',
            phone: '',
            website: '',
            regNumber: '',
            taxId: '',
            address: '',
            country: 'USA',
            signatoryName: '',
            designation: ''
        },
        // 2. Party B
        partyB: {
            legalName: '',
            email: '',
            phone: '',
            website: '',
            regNumber: '',
            taxId: '',
            address: '',
            country: '',
            signatoryName: '',
            designation: ''
        },
        // 3. Classification
        agreementType: 'Freelance / Services',

        // 4. Project Details
        title: '',
        scope: '',
        deliverables: '',
        exclusions: '',
        revisionPolicy: '2 Rounds',
        warrantyPeriod: '30 Days',
        quantity: '',
        propertyAddress: '',
        shipmentOrigin: '',
        shipmentDestination: '',
        usageRights: '',

        // 5. Financial
        totalValue: '',
        currency: 'USD',
        paymentStructure: 'Milestone',
        lateFee: '1.5% per month',
        taxHandling: 'Exclusive of Taxes',
        deposit: '',
        escrowDeadline: '',

        // 6. Timeline
        startDate: '',
        endDate: '',
        deliveryDeadline: '',
        inspectionPeriod: '3',
        autoReleaseDays: '7',

        // 7. Legal
        jurisdiction: 'Delaware, USA',
        disputeResolution: 'Mediation',
        liabilityLimitation: 'Capped at Contract Value',
        indemnity: true,
        confidentiality: true,
        forceMajeure: true,
        nonCompete: false,
        terminationConditions: '30 Days Notice',

        // 8. IP
        ipOwnership: 'Party A',
        ipTransferTiming: 'On Payment',
    });

    useEffect(() => {
        if (user) {
            setFormData(prev => ({
                ...prev,
                partyA: {
                    ...prev.partyA,
                    legalName: user.displayName || '',
                    email: user.email || ''
                }
            }));
        }
    }, [user]);

    const handleChange = (section, field, value) => {
        if (section) {
            setFormData(prev => ({
                ...prev,
                [section]: {
                    ...prev[section],
                    [field]: value
                }
            }));
        } else {
            setFormData(prev => ({ ...prev, [field]: value }));
        }
    };

    const validateStep = (currentStep) => {
        const errors = [];
        if (currentStep === 1) {
            if (!formData.partyA.legalName) errors.push("Your Legal Name");
            if (!formData.partyB.email) errors.push("Counterparty Email");
        }
        if (currentStep === 2) {
            if (!formData.title) errors.push("Project Title");
            if (!formData.scope) errors.push("Scope of Work");
        }
        if (currentStep === 3) {
            if (!formData.totalValue) errors.push("Contract Value");
            if (!formData.startDate) errors.push("Start Date");
        }
        return errors;
    };

    const nextStep = () => {
        const errors = validateStep(step);
        if (errors.length > 0) {
            alert(`Please fill in required fields: ${errors.join(', ')}`);
            return;
        }
        setStep(prev => {
            const next = Math.min(prev + 1, 4);
            setMaxStep(m => Math.max(m, next));
            return next;
        });
        window.scrollTo(0, 0);
    };

    const prevStep = () => setStep(prev => Math.max(prev - 1, 1));

    const handleSubmit = async () => {
        setLoading(true);
        try {
            const contractData = {
                ...formData,
                status: 'Draft',
                initiator_uid: user.uid,
                initiator_email: user.email,
                initiator_name: formData.partyA.legalName,
                counterpartyEmail: formData.partyB.email,
                created_at: serverTimestamp(),
                signatures: {
                    partyA: { signed: false },
                    partyB: { signed: false }
                },
                history: [
                    { action: 'Created', by: user.email, at: new Date() }
                ]
            };

            const docRef = await addDoc(collection(db, 'contracts'), contractData);
            onSuccess({ id: docRef.id, ...contractData });
        } catch (error) {
            console.error("Error creating contract:", error);
            alert("Failed to create contract. Please try again.");
        } finally {
            setLoading(false);
        }
    };



    const renderContent = () => {
        switch (step) {
            case 1: return (
                <div className="space-y-8 animate-fade-in-up">
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                            <div className="p-2 bg-slate-100 rounded-lg text-slate-600"><User size={20} /></div>
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Initiator Details (Party A)</h3>
                                <p className="text-sm text-slate-500">Your information as defined in the contract.</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <InputGroup label="Legal Entity Name" value={formData.partyA.legalName} onChange={e => handleChange('partyA', 'legalName', e.target.value)} required />
                            <InputGroup label="Registered Email" value={formData.partyA.email} disabled />
                            <InputGroup label="Business Address" value={formData.partyA.address} onChange={e => handleChange('partyA', 'address', e.target.value)} placeholder="Full registered address" />
                            <InputGroup label="Company Website" value={formData.partyA.website} onChange={e => handleChange('partyA', 'website', e.target.value)} placeholder="https://..." />
                            <InputGroup label="Tax ID / EIN" value={formData.partyA.taxId} onChange={e => handleChange('partyA', 'taxId', e.target.value)} placeholder="Optional" />
                            <InputGroup label="Signatory Name" value={formData.partyA.signatoryName} onChange={e => handleChange('partyA', 'signatoryName', e.target.value)} placeholder="Authorized Rep" />
                            <InputGroup label="Designation" value={formData.partyA.designation} onChange={e => handleChange('partyA', 'designation', e.target.value)} placeholder="e.g. CEO, Director" />
                            <InputGroup label="Phone Number" value={formData.partyA.phone} onChange={e => handleChange('partyA', 'phone', e.target.value)} />
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                            <div className="p-2 bg-slate-100 rounded-lg text-slate-600"><Building2 size={20} /></div>
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Counterparty Details (Party B)</h3>
                                <p className="text-sm text-slate-500">The client or vendor you are contracting with.</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <InputGroup label="Legal Entity Name" value={formData.partyB.legalName} onChange={e => handleChange('partyB', 'legalName', e.target.value)} placeholder="Client Company Ltd." />
                            <InputGroup label="Counterparty Email" value={formData.partyB.email} onChange={e => handleChange('partyB', 'email', e.target.value)} required placeholder="client@example.com" />
                            <InputGroup label="Business Address" value={formData.partyB.address} onChange={e => handleChange('partyB', 'address', e.target.value)} />
                            <InputGroup label="Company Website" value={formData.partyB.website} onChange={e => handleChange('partyB', 'website', e.target.value)} placeholder="https://..." />
                            <InputGroup label="Tax ID / VAT" value={formData.partyB.taxId} onChange={e => handleChange('partyB', 'taxId', e.target.value)} />
                            <InputGroup label="Signatory Name" value={formData.partyB.signatoryName} onChange={e => handleChange('partyB', 'signatoryName', e.target.value)} />
                            <InputGroup label="Designation" value={formData.partyB.designation} onChange={e => handleChange('partyB', 'designation', e.target.value)} />
                            <InputGroup label="Phone Number" value={formData.partyB.phone} onChange={e => handleChange('partyB', 'phone', e.target.value)} />
                        </div>
                    </div>
                </div>
            );
            case 2: return (
                <div className="space-y-8 animate-fade-in-up">
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                            <div className="p-2 bg-slate-100 rounded-lg text-slate-600"><Briefcase size={20} /></div>
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Project Definition</h3>
                                <p className="text-sm text-slate-500">Define the scope, deliverables, and classification.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-6">
                            <div className="space-y-3">
                                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">Agreement Classification</label>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    {['Freelance / Services', 'Real Estate', 'Digital Products', 'Logistics / Shipment', 'Licensing / IP', 'Consulting', 'Procurement', 'Custom'].map(type => (
                                        <button
                                            key={type}
                                            onClick={() => handleChange(null, 'agreementType', type)}
                                            className={`px-3 py-2.5 rounded-lg text-xs font-medium border transition-all text-center ${formData.agreementType === type ? 'bg-slate-900 text-white border-slate-900 shadow-md' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                                        >
                                            {type}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <InputGroup label="Project Title / Agreement Name" value={formData.title} onChange={e => handleChange(null, 'title', e.target.value)} required placeholder="e.g. Master Service Agreement 2026" />

                            <div className="space-y-1.5">
                                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">Detailed Scope of Work *</label>
                                <textarea
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all min-h-[120px]"
                                    placeholder="Describe the services, responsibilities, and expectations in detail..."
                                    value={formData.scope}
                                    onChange={e => handleChange(null, 'scope', e.target.value)}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">Key Deliverables</label>
                                    <textarea
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all min-h-[100px]"
                                        placeholder="- Item 1&#10;- Item 2"
                                        value={formData.deliverables}
                                        onChange={e => handleChange(null, 'deliverables', e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">Exclusions (Out of Scope)</label>
                                    <textarea
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all min-h-[100px]"
                                        placeholder="What is NOT included?"
                                        value={formData.exclusions}
                                        onChange={e => handleChange(null, 'exclusions', e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <InputGroup label="Revision Policy" value={formData.revisionPolicy} onChange={e => handleChange(null, 'revisionPolicy', e.target.value)} placeholder="e.g. 2 Rounds of Revisions" />
                                <InputGroup label="Warranty Period" value={formData.warrantyPeriod} onChange={e => handleChange(null, 'warrantyPeriod', e.target.value)} placeholder="e.g. 30 Days post-launch" />
                            </div>

                            {/* Conditional Inputs */}
                            {formData.agreementType.includes('Real Estate') && (
                                <div className="p-4 bg-blue-50 rounded-lg border border-blue-100 animate-fade-in">
                                    <InputGroup label="Property Address" value={formData.propertyAddress} onChange={e => handleChange(null, 'propertyAddress', e.target.value)} />
                                </div>
                            )}
                            {formData.agreementType.includes('Logistics') && (
                                <div className="grid grid-cols-2 gap-4 p-4 bg-blue-50 rounded-lg border border-blue-100 animate-fade-in">
                                    <InputGroup label="Origin" value={formData.shipmentOrigin} onChange={e => handleChange(null, 'shipmentOrigin', e.target.value)} />
                                    <InputGroup label="Destination" value={formData.shipmentDestination} onChange={e => handleChange(null, 'shipmentDestination', e.target.value)} />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            );
            case 3: return (
                <div className="space-y-8 animate-fade-in-up">
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                            <div className="p-2 bg-slate-100 rounded-lg text-slate-600"><DollarSign size={20} /></div>
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Financial Structure</h3>
                                <p className="text-sm text-slate-500">Compensation, payment terms, and timeline.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-1.5">
                                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Contract Value *</label>
                                <div className="flex gap-2">
                                    <select className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-900 outline-none" value={formData.currency} onChange={e => handleChange(null, 'currency', e.target.value)}>
                                        <option>USD</option><option>EUR</option><option>GBP</option><option>INR</option>
                                    </select>
                                    <input
                                        type="number"
                                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:ring-2 focus:ring-slate-900 outline-none"
                                        placeholder="0.00"
                                        value={formData.totalValue}
                                        onChange={e => handleChange(null, 'totalValue', e.target.value)}
                                    />
                                </div>
                            </div>

                            <SelectGroup
                                label="Payment Model"
                                value={formData.paymentStructure}
                                onChange={e => handleChange(null, 'paymentStructure', e.target.value)}
                                options={['Milestone', 'Lump Sum', 'Recurring', 'Delivery-Based']}
                            />

                            <div className="grid grid-cols-2 gap-4 col-span-1 md:col-span-2">
                                <InputGroup label="Late Payment Penalty" value={formData.lateFee} onChange={e => handleChange(null, 'lateFee', e.target.value)} placeholder="e.g. 1.5% per month" />
                                <SelectGroup label="Tax Handling" value={formData.taxHandling} onChange={e => handleChange(null, 'taxHandling', e.target.value)} options={['Exclusive of Taxes', 'Inclusive of Taxes', 'Tax Exempt']} />
                            </div>

                            <InputGroup label="Start Date" type="date" value={formData.startDate} onChange={e => handleChange(null, 'startDate', e.target.value)} />
                            <InputGroup label="End Date" type="date" value={formData.endDate} onChange={e => handleChange(null, 'endDate', e.target.value)} />

                            <InputGroup label="Auto-Release Period (Days)" type="number" value={formData.autoReleaseDays} onChange={e => handleChange(null, 'autoReleaseDays', e.target.value)} placeholder="e.g. 7" />
                        </div>
                    </div>
                </div>
            );
            case 4: return (
                <div className="space-y-8 animate-fade-in-up">
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                            <div className="p-2 bg-slate-100 rounded-lg text-slate-600"><Gavel size={20} /></div>
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Legal Governance</h3>
                                <p className="text-sm text-slate-500">Jurisdiction, disputes, and intellectual property.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <InputGroup label="Governing Jurisdiction" value={formData.jurisdiction} onChange={e => handleChange(null, 'jurisdiction', e.target.value)} />
                            <SelectGroup label="Dispute Resolution Method" value={formData.disputeResolution} onChange={e => handleChange(null, 'disputeResolution', e.target.value)} options={['Mediation', 'Arbitration', 'Litigation']} />

                            <div className="col-span-1 md:col-span-2 space-y-4 pt-4">
                                {[
                                    { key: 'confidentiality', label: 'Confidentiality Clause (NDA)', sub: 'Strict non-disclosure agreement for both parties.' },
                                    { key: 'indemnity', label: 'Indemnity Clause', sub: 'Standard indemnification protection included.' },
                                    { key: 'forceMajeure', label: 'Force Majeure Clause', sub: 'Excused performance for unforeseeable events.' },
                                    { key: 'nonCompete', label: 'Non-Compete Clause', sub: 'Restrict parties from engaging in similar business.' }
                                ].map(toggle => (
                                    <div key={toggle.key} className="p-4 rounded-lg border border-slate-200 flex items-center justify-between hover:bg-slate-50 cursor-pointer" onClick={() => handleChange(null, toggle.key, !formData[toggle.key])}>
                                        <div>
                                            <p className="text-sm font-bold text-slate-900">{toggle.label}</p>
                                            <p className="text-xs text-slate-500">{toggle.sub}</p>
                                        </div>
                                        <div className={`w-10 h-6 rounded-full p-1 transition-colors ${formData[toggle.key] ? 'bg-slate-900' : 'bg-slate-200'}`}>
                                            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${formData[toggle.key] ? 'translate-x-4' : ''}`}></div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="col-span-1 md:col-span-2 pt-4">
                                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">IP Ownership Rights</label>
                                <div className="grid grid-cols-4 gap-3">
                                    {['Party A', 'Party B', 'Joint', 'License Only'].map(opt => (
                                        <button
                                            key={opt}
                                            onClick={() => handleChange(null, 'ipOwnership', opt)}
                                            className={`py-3 rounded-lg text-xs font-bold border transition-all ${formData.ipOwnership === opt ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-slate-900 ring-offset-2' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                                        >
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            );
            default: return null;
        }
    };

    return (
        <div className="max-w-6xl mx-auto p-6 lg:p-8 font-sans animate-fade-in min-h-screen pb-24">
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Create New Contract</h1>
                    <p className="text-slate-500 mt-1 text-sm">Draft a legally binding agreement in minutes.</p>
                </div>
                <button onClick={onCancel} className="px-4 py-2 rounded-lg text-slate-500 hover:bg-slate-100 text-sm font-medium transition-colors">
                    Cancel Draft
                </button>
            </div>

            <div className="flex flex-col lg:flex-row gap-8 items-start">

                {/* Sidebar Navigation */}
                <nav className="w-full lg:w-72 shrink-0 space-y-2 lg:sticky top-24 bg-white lg:bg-transparent p-4 lg:p-0 rounded-xl border lg:border-none border-slate-200 shadow-sm lg:shadow-none">
                    <p className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 hidden lg:block">Wizard Progress</p>
                    {steps.map((s) => (
                        <button
                            key={s.id}
                            disabled={s.id > maxStep}
                            onClick={() => setStep(s.id)}
                            className={`w-full flex items-start text-left gap-4 px-4 py-3 rounded-xl transition-all duration-200 group relative overflow-hidden ${step === s.id
                                ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/10'
                                : s.id < step || (s.id !== step && s.id <= maxStep)
                                    ? 'bg-white text-emerald-600 border border-emerald-100 hover:bg-slate-50'
                                    : 'bg-transparent text-slate-300 cursor-not-allowed opacity-50'
                                }`}
                        >
                            <div className={`mt-0.5 ${step === s.id ? 'text-white' : s.id < step || s.id < maxStep ? 'text-emerald-500' : 'text-slate-300'}`}>
                                {step === s.id && <CheckCircle2 size={18} className="opacity-0" />}
                                {s.id < step || s.id < maxStep ? <CheckCircle2 size={18} /> : step === s.id ? s.icon : s.icon}
                            </div>
                            <div>
                                <p className={`text-sm font-bold ${step === s.id ? 'text-white' : s.id <= maxStep ? 'text-emerald-700' : 'text-slate-400'}`}>{s.label}</p>
                                <p className={`text-xs mt-0.5 ${step === s.id ? 'text-slate-400' : 'text-slate-400'}`}>{s.desc}</p>
                            </div>
                            {step === s.id && <div className="absolute right-0 top-0 bottom-0 w-1 bg-blue-500"></div>}
                        </button>
                    ))}
                </nav>

                {/* Main Content Area */}
                <div className="flex-1 w-full min-w-0">
                    {renderContent()}

                    {/* Action Bar */}
                    <div className="mt-8 flex justify-between items-center bg-white p-4 rounded-xl border border-slate-100 shadow-sm sticky bottom-4 z-50">
                        <button
                            onClick={prevStep}
                            disabled={step === 1}
                            className="px-6 py-2.5 rounded-lg text-slate-600 font-bold text-sm disabled:opacity-30 hover:bg-slate-50 transition-colors flex items-center gap-2"
                        >
                            <ArrowLeft size={16} /> Back
                        </button>

                        {step < 4 ? (
                            <button
                                onClick={nextStep}
                                className="px-8 py-2.5 bg-slate-900 text-white rounded-lg font-bold text-sm hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/20 flex items-center gap-2"
                            >
                                Next Step <ChevronRight size={16} />
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={loading}
                                className="px-8 py-2.5 bg-emerald-600 text-white rounded-lg font-bold text-sm hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 flex items-center gap-2"
                            >
                                {loading ? 'Generating...' : <>Create Contract <FileCheck size={16} /></>}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CreateContract;
