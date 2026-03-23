
import React, { useState, useRef } from 'react';
import {
    Save, ArrowLeft, Download, Check
} from 'lucide-react';
import html2pdf from 'html2pdf.js';
import Editor from './Editor';
import Sidebar from './Sidebar';
import { useSelector } from 'react-redux';

const ContractStudio = ({ onBack, onSave, initialData }) => {
    // Basic state for now
    const { user } = useSelector(state => state.auth);
    const [contractData, setContractData] = useState({
        title: initialData?.title || 'New Contract',
        totalValue: initialData?.totalValue || 0,
        currency: initialData?.currency || 'USD',
        startDate: initialData?.startDate || '',
        endDate: initialData?.endDate || '',
        expirationAction: initialData?.expirationAction || '',
        otherExpirationDetails: initialData?.otherExpirationDetails || '',
        initiatorRole: initialData?.initiatorRole || 'Payer'
    });

    const [editor, setEditor] = useState(null);
    const [isSaving, setIsSaving] = useState(false);

    const handleEditorUpdate = (jsonContent) => {
        // Future: Extract milestones and calculate total value
    };

    const handleSave = async (status) => {
        if (!editor || !user) return;

        const content = editor.getJSON();
        const jsonStr = JSON.stringify(content);

        if (status === 'Pending') {
            if (!jsonStr.includes('"party":"Party A"') || !jsonStr.includes('"party":"Party B"')) {
                alert("You must insert both Party A and Party B signature blocks from the sidebar before publishing.");
                return;
            }
        }

        setIsSaving(true);
        try {
            const contractPayload = {
                title: contractData.title,
                status: status,
                initiator_uid: user.uid,
                initiator_email: user.email,
                initiator_name: user.displayName || 'Initiator',
                counterpartyEmail: initialData?.counterpartyEmail || 'pending@counterparty.com',
                counterpartyName: initialData?.counterpartyName || 'Counterparty',
                created_at: new Date().toISOString(),
                currency: contractData.currency,
                value: contractData.totalValue,
                startDate: contractData.startDate,
                endDate: contractData.endDate,
                expirationAction: contractData.expirationAction,
                otherExpirationDetails: contractData.otherExpirationDetails,
                initiatorRole: contractData.initiatorRole,
                content: content,
                signatures: {
                    partyA: { signed: false },
                    partyB: { signed: false }
                },
                history: [
                    { action: status === 'Draft' ? 'Draft Saved' : 'Published', by: user.email, at: new Date() }
                ]
            };

            let currentId = initialData?.id || null;
            let url = 'http://localhost:3001/api/contracts';
            let method = 'POST';

            if (currentId) {
                contractPayload.id = currentId;
                url = `http://localhost:3001/api/contracts/${currentId}`;
                method = 'PUT';
            }

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(contractPayload)
            });

            if (!res.ok) throw new Error('Failed to save to backend');
            const data = await res.json();

            if (method === 'POST') {
                currentId = data.data.id;
            }

            if (onSave) {
                onSave({ id: currentId, ...contractPayload });
            }
            alert("Contract saved successfully.");
        } catch (error) {
            console.error("Save error", error);
            alert("Failed to save to database: " + error.message);
        }

        setIsSaving(false);
    };

    const generatePDF = async () => {
        window.dispatchEvent(new Event('export-pdf-start'));

        // Reset scroll position to avoid html2canvas clipping bugs
        const mainEl = document.querySelector('main');
        const prevScroll = mainEl ? mainEl.scrollTop : 0;
        if (mainEl) mainEl.scrollTop = 0;

        // Wait for React to re-render the Editor without the gaps and shadows
        await new Promise(resolve => setTimeout(resolve, 500));

        const element = document.getElementById('contract-paper-wrapper');
        if (!element) {
            window.dispatchEvent(new Event('export-pdf-end'));
            return;
        }

        try {
            const opt = {
                margin: 0,
                filename: `${contractData.title.replace(/\s+/g, '_')}.pdf`,
                image: { type: 'jpeg', quality: 1.0 },
                html2canvas: {
                    scale: 4,
                    useCORS: true,
                    logging: false,
                    scrollY: 0
                },
                jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
            };

            await html2pdf().set(opt).from(element).save();
        } catch (err) {
            console.error("PDF Generation Error", err);
            alert("Failed to generate PDF. Please try again.");
        } finally {
            window.dispatchEvent(new Event('export-pdf-end'));
            // Restore scroll after a brief delay to let DOM reset
            setTimeout(() => {
                if (mainEl) mainEl.scrollTop = prevScroll;
            }, 100);
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-50 z-50 flex flex-col font-sans">
            {/* Header */}
            <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shadow-sm z-20 shrink-0">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div className="h-8 w-px bg-slate-200"></div>
                    <input
                        type="text"
                        value={contractData.title}
                        onChange={(e) => setContractData({ ...contractData, title: e.target.value })}
                        className="text-lg font-semibold text-slate-900 bg-transparent border-none focus:ring-0 placeholder-slate-400 w-96 font-headings"
                        placeholder="Untitled Contract"
                    />
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={generatePDF}
                        className="px-4 py-2 text-slate-600 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors flex items-center gap-2"
                    >
                        <Download size={16} /> Export PDF
                    </button>
                    <button
                        onClick={() => handleSave('Draft')}
                        disabled={isSaving}
                        className="px-4 py-2 text-slate-600 bg-slate-100 border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 shadow-sm flex items-center gap-2 disabled:opacity-70 transition-colors"
                    >
                        <Save size={16} /> Save as Draft
                    </button>
                    <button
                        onClick={() => handleSave('Pending')}
                        disabled={isSaving}
                        className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 shadow-lg shadow-slate-900/10 flex items-center gap-2 disabled:opacity-70 transition-colors"
                    >
                        {isSaving ? 'Saving...' : <><Check size={18} /> Publish Contract</>}
                    </button>
                </div>
            </header>

            <div className="flex-1 flex overflow-hidden">
                {/* Left Sidebar - Tools */}
                <Sidebar editor={editor} />

                {/* Main Canvas Area */}
                <main className="flex-1 overflow-y-auto bg-slate-100 p-8 flex justify-center relative">
                    {/* Toolbar is now INSIDE Editor component */}
                    <Editor
                        title={contractData.title}
                        content={initialData?.content || `
                            <h1>Contract Agreement</h1>
                            <p>This agreement is made on <strong>${new Date().toLocaleDateString()}</strong>.</p>
                            <p>Start adding sections from the sidebar...</p>
                        `}
                        onChange={handleEditorUpdate}
                        onEditorReady={setEditor}
                    />
                </main>
            </div>
        </div>
    );
};

export default ContractStudio;
