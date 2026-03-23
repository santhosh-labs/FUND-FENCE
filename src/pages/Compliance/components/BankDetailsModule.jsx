import React, { useState, useEffect } from 'react';
import { Save, Lock, Eye, EyeOff, Building2, CreditCard, User, Globe } from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, auth } from '../../../services/firebase';

const BankDetailsModule = () => {
    const [isEditing, setIsEditing] = useState(true);
    const [loading, setLoading] = useState(false);
    const [showAccount, setShowAccount] = useState(false);

    const [formData, setFormData] = useState({
        accountHolder: '',
        bankName: '',
        accountNumber: '',
        ifscSwift: ''
    });

    useEffect(() => {
        // Mock fetch existing data
        // const fetchData = async () => { ... }
    }, []);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            // Mock Save to Firestore
            // await setDoc(doc(db, "users", auth.currentUser.uid, "compliance", "bank_details"), formData);
            await new Promise(resolve => setTimeout(resolve, 1500));
            setIsEditing(false);
        } catch (error) {
            console.error("Error saving bank details:", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden h-full flex flex-col">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-bold text-slate-900">Bank Details</h3>
                    <p className="text-sm text-slate-500">For secure fund withdrawals.</p>
                </div>
                {!isEditing && (
                    <button onClick={() => setIsEditing(true)} className="text-sm font-medium text-blue-600 hover:text-blue-700">
                        Edit Details
                    </button>
                )}
            </div>

            <div className="p-6 space-y-5 flex-1">
                <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700">Account Holder Name</label>
                    <div className="relative">
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                            <User size={16} />
                        </div>
                        <input
                            type="text"
                            name="accountHolder"
                            value={formData.accountHolder}
                            onChange={handleChange}
                            disabled={!isEditing}
                            placeholder="John Doe"
                            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-md text-sm text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700">Bank Name</label>
                    <div className="relative">
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                            <Building2 size={16} />
                        </div>
                        <input
                            type="text"
                            name="bankName"
                            value={formData.bankName}
                            onChange={handleChange}
                            disabled={!isEditing}
                            placeholder="Chase Bank"
                            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-md text-sm text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-slate-700">Account Number / IBAN</label>
                        <div className="relative">
                            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                                <CreditCard size={16} />
                            </div>
                            <input
                                type={showAccount || isEditing ? "text" : "password"}
                                name="accountNumber"
                                value={formData.accountNumber}
                                onChange={handleChange}
                                disabled={!isEditing}
                                placeholder="•••• •••• •••• 1234"
                                className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-300 rounded-md text-sm text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500"
                            />
                            {!isEditing && (
                                <button type="button" onClick={() => setShowAccount(!showAccount)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                    {showAccount ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-slate-700">IFSC / SWIFT Code</label>
                        <div className="relative">
                            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                                <Globe size={16} />
                            </div>
                            <input
                                type="text"
                                name="ifscSwift"
                                value={formData.ifscSwift}
                                onChange={handleChange}
                                disabled={!isEditing}
                                placeholder="ABCD123456"
                                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-md text-sm text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500 uppercase"
                            />
                        </div>
                    </div>
                </div>

                {isEditing && (
                    <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
                        <button
                            onClick={() => setIsEditing(false)}
                            className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 rounded-lg transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={loading}
                            className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg shadow-sm transition-all flex items-center gap-2"
                        >
                            {loading ? "Saving..." : <><Save size={16} /> Save Details</>}
                        </button>
                    </div>
                )}
            </div>

            <div className="bg-slate-50 p-4 border-t border-slate-100 flex items-start gap-3">
                <Lock size={16} className="text-slate-400 mt-0.5 shrink-0" />
                <p className="text-xs text-slate-500 leading-relaxed">
                    All Banking details are encrypted and stored securely.
                </p>
            </div>
        </div>
    );
};

export default BankDetailsModule;
