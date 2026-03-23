import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Download, PenTool, CheckCircle, CheckCircle2, AlertCircle, Clock, Edit } from 'lucide-react';
import html2pdf from 'html2pdf.js';
import { useSelector } from 'react-redux';
import ReadOnlyEditor from './ContractStudio/ReadOnlyEditor';

const ContractView = ({ contract, onBack, onEdit }) => {
    const { user } = useSelector(state => state.auth);
    const [signing, setSigning] = useState(false);
    const [storedSignatureUrl, setStoredSignatureUrl] = useState(null);
    const [contractData, setContractData] = useState(contract);

    // Fetch user's saved signature from SQLite backend
    useEffect(() => {
        if (!user?.uid) return;
        fetch(`http://localhost:3001/api/signatures/${user.uid}`)
            .then(r => r.json())
            .then(data => {
                if (data.signature) setStoredSignatureUrl(data.signature);
            })
            .catch(() => { });
    }, [user]);

    // Refresh contract data to get latest signature status
    const refreshContract = () => {
        fetch(`http://localhost:3001/api/contracts?uid=${user.uid}&email=${user.email}`)
            .then(r => r.json())
            .then(data => {
                if (data.data) {
                    const updated = data.data.find(c => c.id === contract.id);
                    if (updated) setContractData(updated);
                }
            })
            .catch(() => { });
    };

    useEffect(() => { refreshContract(); }, []);

    // Identify user role
    const isInitiator = contractData.initiator_uid === user?.uid;
    const isCounterparty = contractData.counterpartyEmail?.toLowerCase() === user?.email?.toLowerCase();

    const iHaveSigned = isInitiator ? contractData.initiator_signed === 1 : contractData.counterparty_signed === 1;
    const initiatorSigned = contractData.initiator_signed === 1;
    const counterpartySigned = contractData.counterparty_signed === 1;
    const bothSigned = initiatorSigned && counterpartySigned;

    // Data Normalization using SQLite schema
    const partyA = {
        legalName: contractData.initiator_name || (isInitiator ? user?.displayName : null) || contractData.initiator_email || 'Initiator',
        email: contractData.initiator_email || '',
        name: contractData.initiator_name || (isInitiator ? user?.displayName : null) || (contractData.initiator_email ? contractData.initiator_email.split('@')[0] : 'Initiator'),
        sigUrl: contractData.initiator_sig_url || null,
        signed: contractData.initiator_signed === 1
    };
    const partyB = {
        legalName: contractData.counterpartyName || (isCounterparty ? user?.displayName : null) || contractData.counterpartyEmail || 'Counterparty',
        email: contractData.counterpartyEmail || '',
        name: contractData.counterpartyName || (isCounterparty ? user?.displayName : null) || (contractData.counterpartyEmail ? contractData.counterpartyEmail.split('@')[0] : 'Counterparty'),
        sigUrl: contractData.counterparty_sig_url || null,
        signed: contractData.counterparty_signed === 1
    };

    // Deep clone the TipTap content and inject the live signature variables 
    const enrichedContent = useMemo(() => {
        if (!contractData.content) return null;
        try {
            const newContent = JSON.parse(JSON.stringify(contractData.content));

            const processNode = (node) => {
                if (node.type === 'signatureBlock' && node.attrs) {
                    // Update exact Signature values matching current database state
                    if (node.attrs.party === 'Party A') {
                        node.attrs.status = initiatorSigned ? 'signed' : 'pending';
                        node.attrs.signatureUrl = partyA.sigUrl;
                        node.attrs.signatoryName = partyA.name; // Can fallback to legalName depending on usage
                    } else if (node.attrs.party === 'Party B') {
                        node.attrs.status = counterpartySigned ? 'signed' : 'pending';
                        node.attrs.signatureUrl = partyB.sigUrl;
                        node.attrs.signatoryName = partyB.name;
                    }
                }

                if (node.content && Array.isArray(node.content)) {
                    node.content.forEach(processNode);
                }
            };

            processNode(newContent);
            return newContent;
        } catch (e) {
            console.error("Failed to inject signatures into content", e);
            return contractData.content;
        }
    }, [contractData.content, initiatorSigned, counterpartySigned, partyA.sigUrl, partyB.sigUrl, partyA.name, partyB.name]);

    const handleDownloadPDF = async () => {
        const element = document.getElementById('contract-content');
        const mainEl = document.querySelector('.overflow-y-auto');
        let prevScroll = 0;
        if (mainEl) {
            prevScroll = mainEl.scrollTop;
            mainEl.scrollTop = 0;
        }

        window.dispatchEvent(new Event('export-pdf-start'));

        // Delay to allow DOM to remove gaps and layout bounds to adjust
        await new Promise(resolve => setTimeout(resolve, 300));

        try {
            const opt = {
                margin: 0,
                filename: `Contract-${contract.id}.pdf`,
                image: { type: 'jpeg', quality: 1.0 },
                html2canvas: {
                    scale: 2, // Max scale for ultra crisp letterheads
                    useCORS: true,
                    logging: true,
                    windowWidth: 816,
                    onclone: (doc) => {
                        const clonedEditors = doc.querySelectorAll('.ProseMirror');
                        clonedEditors.forEach(ed => {
                            ed.style.margin = '0 auto';
                            ed.style.width = '100%';
                        });

                        // Fix for absolute positioned elements inside container overlapping the bottom edge on snapshot
                        const containers = doc.querySelectorAll('.page-container');
                        containers.forEach(c => {
                            c.style.transform = 'none';
                        });
                    }
                },
                jsPDF: { unit: 'px', format: [816, 1056], orientation: 'portrait' } // using logical 816x1056
            };

            await html2pdf().set(opt).from(element).save();
        } catch (error) {
            console.error("PDF export failed:", error);
            alert("Failed to generate PDF. Please try again.");
        } finally {
            window.dispatchEvent(new Event('export-pdf-end'));
            setTimeout(() => {
                if (mainEl) mainEl.scrollTop = prevScroll;
            }, 100);
        }
    };

    const handleSign = async () => {
        if (!storedSignatureUrl) {
            alert("No signature found. Please go to Compliance → Digital Signature and draw your signature first.");
            return;
        }
        if (!isInitiator && !initiatorSigned) {
            alert("The contract initiator must sign first before the counterparty can sign.");
            return;
        }
        if (iHaveSigned) {
            alert("You have already signed this contract.");
            return;
        }

        setSigning(true);
        try {
            const res = await fetch(`http://localhost:3001/api/contracts/${contractData.id}/sign`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid: user.uid, email: user.email, sig_url: storedSignatureUrl })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                alert(isInitiator
                    ? "✅ You have signed! The counterparty can now sign to activate the contract."
                    : "✅ Both parties have signed! The contract is now Active and funds can be deposited."
                );
                refreshContract();
            } else {
                alert(data.error || 'Signing failed.');
            }
        } catch (err) {
            alert('Network error signing contract: ' + err.message);
        } finally {
            setSigning(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto animate-fade-in pb-10">
            {/* Header Actions */}
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-slate-200">
                <button
                    onClick={onBack}
                    className="flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors font-semibold"
                >
                    <ArrowLeft size={18} />
                    Back to Contracts
                </button>

                <div className="flex items-center gap-4">
                    {/* Warning if pending signature from the logged-in user */}
                    {!iHaveSigned && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 text-amber-700 rounded-lg text-sm font-semibold border border-amber-200">
                            <AlertCircle size={16} />
                            Your signature is required
                        </div>
                    )}

                    <button
                        onClick={handleDownloadPDF}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold transition-colors shadow-sm"
                    >
                        <Download size={18} />
                        Download PDF
                    </button>

                    {/* Sign Button */}
                    {!iHaveSigned && bothSigned === false && (
                        <button
                            onClick={handleSign}
                            disabled={signing || (!isInitiator && !initiatorSigned)}
                            className="flex items-center gap-2 px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold shadow disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <PenTool size={18} />
                            {signing ? 'Signing...' : 'Sign this Document'}
                        </button>
                    )}
                </div>
            </div>

            {/* Contract Status Banner */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm mb-8 flex flex-col gap-4">
                <div className="flex justify-between items-start">
                    <div>
                        <h2 className="text-xl font-bold text-slate-900 leading-tight">{contractData.title}</h2>
                        <div className="flex items-center gap-2 mt-2">
                            <span className={`px-2 py-0.5 text-xs font-bold uppercase tracking-wider rounded ${contractData.status === 'Active' ? 'bg-emerald-100 text-emerald-700'
                                : contractData.status === 'Pending' ? 'bg-amber-100 text-amber-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}>
                                {contractData.status}
                            </span>
                            <span className="text-slate-400 text-sm">|</span>
                            {/* Hide role logic slightly since it duplicates the parties area, keep brief */}
                            <span className="text-slate-500 text-sm">Value: {contractData.currency || 'USD'} {Number(contractData.value || 0).toLocaleString()}</span>
                        </div>
                    </div>
                    {/* Quick Edit Access for Drafts - only initiator can edit pending contracts */}
                    {isInitiator && !initiatorSigned && onEdit && (
                        <button
                            onClick={() => onEdit(contractData)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg text-sm font-bold transition-colors"
                        >
                            <Edit size={16} />
                            Edit Document
                        </button>
                    )}
                </div>

                {/* Signatures Status UI embedded in header */}
                <div className="grid grid-cols-2 gap-4 mt-2 border-t border-slate-100 pt-4">
                    <div className={`flex items-center gap-3 p-3 rounded-lg border ${initiatorSigned ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                        {initiatorSigned ? <CheckCircle2 size={18} className="text-emerald-600 shrink-0" /> : <Clock size={18} className="text-amber-500 shrink-0" />}
                        <div>
                            <p className="text-xs font-bold text-slate-700">Initiator (Party A)</p>
                            <p className="text-[11px] text-slate-500">{contractData.initiator_email || 'Initiator'}</p>
                            <p className={`text-[11px] font-semibold mt-0.5 ${initiatorSigned ? 'text-emerald-600' : 'text-amber-600'
                                }`}>{initiatorSigned ? '✓ Signed' : 'Awaiting Signature'}</p>
                        </div>
                    </div>
                    <div className={`flex items-center gap-3 p-3 rounded-lg border ${counterpartySigned ? 'bg-emerald-50 border-emerald-200'
                        : !initiatorSigned ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-amber-50 border-amber-200'
                        }`}>
                        {counterpartySigned
                            ? <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                            : <Clock size={18} className="text-amber-500 shrink-0" />}
                        <div>
                            <p className="text-xs font-bold text-slate-700">Counterparty (Party B)</p>
                            <p className="text-[11px] text-slate-500">{contractData.counterpartyEmail}</p>
                            <p className={`text-[11px] font-semibold mt-0.5 ${counterpartySigned ? 'text-emerald-600'
                                : !initiatorSigned ? 'text-slate-400' : 'text-amber-600'
                                }`}>
                                {counterpartySigned ? '✓ Signed' : !initiatorSigned ? 'Waiting for Initiator' : 'Awaiting Signature'}
                            </p>
                        </div>
                    </div>
                </div>
                {bothSigned && (
                    <div className="mt-3 flex items-center gap-2 p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                        <CheckCircle2 size={16} className="text-emerald-600" />
                        <p className="text-sm font-semibold text-emerald-700">Both parties have signed — contract is Active!</p>
                    </div>
                )}
            </div>

            {enrichedContent ? (
                <div className="pt-2">
                    <ReadOnlyEditor content={enrichedContent} title={contractData.title} />
                </div>
            ) : (
                /* Legacy Fallback Document Paper */
                <div
                    id="contract-content"
                    className="bg-white shadow-2xl mx-auto relative flex flex-col min-h-[1056px] w-[816px] text-slate-900"
                    style={{
                        backgroundImage: 'url("/FUND FENCE PDF DESIGN BG.jpg")',
                        backgroundSize: '100% 1056px',
                        backgroundRepeat: 'repeat-y'
                    }}
                >
                    <div className="px-[60px] pb-[200px] flex-1 flex flex-col relative z-10 pt-20">
                        <h1 className="text-3xl font-bold text-slate-900 mb-8 border-b border-slate-200 pb-4">{contractData.title}</h1>
                        <div className="space-y-6 text-sm leading-relaxed text-slate-700 text-justify font-sans">

                            <div className="p-6 bg-slate-50/50 border-l-4 border-slate-900 shadow-sm mb-8 rounded-r-lg">
                                <h4 className="font-bold text-slate-900 mb-4 border-b border-slate-200 pb-2">Contract Parties</h4>
                                <div className="grid grid-cols-2 gap-8">
                                    <div>
                                        <p className="text-[10px] uppercase font-bold text-slate-400 mb-1 tracking-widest">Party A (Initiator)</p>
                                        <p className="font-bold text-slate-900 text-base uppercase">{partyA.name}</p>
                                        <p className="text-slate-500 text-xs mt-1">{partyA.email}</p>
                                        <p className="text-slate-500 text-xs mt-1 italic">Role: {contractData.initiatorRole || 'Payer'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase font-bold text-slate-400 mb-1 tracking-widest">Party B (Counterparty)</p>
                                        <p className="font-bold text-slate-900 text-base uppercase">{partyB.legalName}</p>
                                        <p className="text-slate-500 text-xs mt-1">{partyB.email}</p>
                                        <p className="text-slate-500 text-xs mt-1 italic">Role: {contractData.initiatorRole === 'Payer' ? 'Payee' : 'Payer'}</p>
                                    </div>
                                </div>
                            </div>

                            <p>
                                This <strong>Agreement</strong> is made effective as of {new Date(contractData.startDate || contractData.created_at || new Date()).toLocaleDateString()} by and between the parties listed above.
                            </p>

                            <div>
                                <h4 className="font-bold text-slate-900 mb-2 mt-6 uppercase tracking-wide">1. Scope of Engagement</h4>
                                <p>
                                    This agreement is for the project titled <strong>"{contractData.title}"</strong>.
                                    {contractData.description ? ` ${contractData.description}` : ''}
                                </p>
                            </div>

                            <div>
                                <h4 className="font-bold text-slate-900 mb-2 mt-6 uppercase tracking-wide">2. Financial Terms</h4>
                                <p>
                                    Total Contract Value: <span className="font-bold text-slate-900">{contractData.currency || 'USD'} {Number(contractData.value || 0).toLocaleString()}</span>
                                </p>
                            </div>

                            <div>
                                <h4 className="font-bold text-slate-900 mb-2 mt-6 uppercase tracking-wide">3. Term &amp; Termination</h4>
                                <p>Start Date: <strong>{contractData.startDate || '—'}</strong>. End Date: <strong>{contractData.endDate || 'Until Completion'}</strong>.</p>
                            </div>

                            {/* Signatures Area */}
                            <div className="mt-16 grid grid-cols-2 gap-12 border-t border-slate-200 pt-12">
                                {/* Party A Signature */}
                                <div>
                                    <div className="h-20 border-b border-slate-400 flex items-end relative">
                                        {partyA.sigUrl ? (
                                            <>
                                                <img src={partyA.sigUrl} alt="Party A Signature" className="absolute bottom-2 left-0 h-16 mix-blend-multiply opacity-90 object-contain" />
                                                <span className="text-[10px] text-emerald-600 absolute top-0 right-0 font-bold border border-emerald-200 bg-emerald-50 px-1 rounded">✓ SIGNED</span>
                                            </>
                                        ) : (
                                            <span className="text-[10px] text-slate-300 absolute top-0 right-0 border border-slate-100 px-1 rounded">Awaiting</span>
                                        )}
                                    </div>
                                    <p className="text-xs font-bold text-slate-900 mt-2 uppercase">{partyA.name}</p>
                                    <p className="text-[10px] text-slate-500">Party A · Initiator</p>
                                    <p className="text-[10px] text-slate-400">{partyA.email}</p>
                                </div>
                                {/* Party B Signature */}
                                <div>
                                    <div className="h-20 border-b border-slate-400 flex items-end relative">
                                        {partyB.sigUrl ? (
                                            <>
                                                <img src={partyB.sigUrl} alt="Party B Signature" className="absolute bottom-2 left-0 h-16 mix-blend-multiply opacity-90 object-contain" />
                                                <span className="text-[10px] text-emerald-600 absolute top-0 right-0 font-bold border border-emerald-200 bg-emerald-50 px-1 rounded">✓ SIGNED</span>
                                            </>
                                        ) : (
                                            <span className="text-[10px] text-slate-300 absolute top-0 right-0 border border-slate-100 px-1 rounded">Awaiting</span>
                                        )}
                                    </div>
                                    <p className="text-xs font-bold text-slate-900 mt-2 uppercase">{partyB.name}</p>
                                    <p className="text-[10px] text-slate-500">Party B · Counterparty</p>
                                    <p className="text-[10px] text-slate-400">{partyB.email}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Sticky Sign Action Bar */}
            {!bothSigned && (isInitiator || isCounterparty) && storedSignatureUrl && (
                <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-6 z-50">
                    <div className="flex items-center gap-3">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span className="font-medium text-sm">
                            {iHaveSigned
                                ? 'You have signed — waiting for the other party'
                                : !isInitiator && !initiatorSigned
                                    ? 'Waiting for initiator to sign first'
                                    : 'Signature ready to apply'}
                        </span>
                    </div>
                    {!iHaveSigned && (isInitiator || initiatorSigned) && (
                        <button
                            onClick={handleSign}
                            disabled={signing}
                            className="bg-white text-slate-900 px-6 py-2 rounded-full font-bold hover:bg-slate-100 transition-colors disabled:opacity-70"
                        >
                            {signing ? 'Signing...' : 'Sign Contract Now'}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};

export default ContractView;
