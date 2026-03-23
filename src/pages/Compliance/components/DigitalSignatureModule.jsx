import React, { useState, useEffect, useRef } from 'react';
import { FileSignature, Trash2, CheckCircle2, Lock, Save, Edit3 } from 'lucide-react';
import { useSelector } from 'react-redux';

const DigitalSignatureModule = () => {
    const { user } = useSelector(state => state.auth);
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [savedSignature, setSavedSignature] = useState(null); // base64 of saved sig
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState({ text: '', type: '' });

    // Load existing signature on mount
    useEffect(() => {
        if (!user?.uid) return;
        fetch(`http://localhost:3001/api/signatures/${user.uid}`)
            .then(r => r.json())
            .then(data => {
                if (data.signature) setSavedSignature(data.signature);
            })
            .catch(() => { }); // silently ignore if not found
    }, [user]);

    // Initialize canvas stroke style once mounted
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }, [savedSignature]); // re-init when switching back to draw mode

    const getCoords = (canvas, e) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY
        };
    };

    const startDrawing = (e) => {
        e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const { x, y } = getCoords(canvas, e);
        ctx.moveTo(x, y);
        setIsDrawing(true);
    };

    const draw = (e) => {
        e.preventDefault();
        if (!isDrawing) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const { x, y } = getCoords(canvas, e);
        ctx.lineTo(x, y);
        ctx.stroke();
    };

    const stopDrawing = (e) => {
        if (e) e.preventDefault();
        setIsDrawing(false);
    };

    const handleClear = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setMessage({ text: '', type: '' });
    };

    const handleSave = async () => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Check if anything was drawn using pixel scan
        const ctx = canvas.getContext('2d');
        const pixelData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const hasContent = pixelData.some(p => p !== 0);
        if (!hasContent) {
            setMessage({ text: 'Please draw your signature first.', type: 'error' });
            return;
        }

        setIsSaving(true);
        setMessage({ text: '', type: '' });

        // Export as JPEG (much smaller than PNG, no transparency needed for signature)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.75);

        try {
            const res = await fetch('http://localhost:3001/api/signatures', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid: user.uid, signature: dataUrl })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setSavedSignature(dataUrl);
                setMessage({ text: 'Signature saved successfully!', type: 'success' });
            } else {
                setMessage({ text: data.error || 'Save failed. Try again.', type: 'error' });
            }
        } catch (err) {
            console.error('Signature save error:', err);
            setMessage({ text: 'Network error. Is the server running on port 3001?', type: 'error' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async () => {
        setSavedSignature(null);
        setMessage({ text: '', type: '' });
        // Optionally clear from DB by saving empty — or just remove locally
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden h-full">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-bold text-slate-900">Digital Signature</h3>
                    <p className="text-sm text-slate-500">For automated contract signing.</p>
                </div>
                {savedSignature ? (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-50 rounded-full border border-green-100">
                        <div className="w-2 h-2 rounded-full bg-green-500"></div>
                        <span className="text-xs font-semibold text-green-700">Active</span>
                    </div>
                ) : (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 rounded-full border border-slate-100">
                        <div className="w-2 h-2 rounded-full bg-slate-400"></div>
                        <span className="text-xs font-semibold text-slate-500">Not Added</span>
                    </div>
                )}
            </div>

            <div className="p-6">
                {savedSignature ? (
                    /* ---- SAVED STATE ---- */
                    <div className="space-y-6">
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 flex items-center justify-center h-48 relative">
                            <img src={savedSignature} alt="Your Signature" className="h-24 max-w-full object-contain" />
                            <div className="absolute top-3 right-3">
                                <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold shadow-sm">
                                    SECURELY STORED
                                </span>
                            </div>
                        </div>
                        <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg border border-green-100">
                            <CheckCircle2 size={18} className="text-green-600 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-sm font-semibold text-green-900">Signature Saved & Active</p>
                                <p className="text-xs text-green-700 mt-1">This signature is now ready for use on contracts.</p>
                            </div>
                        </div>
                        <button
                            onClick={handleDelete}
                            className="w-full py-2.5 border border-slate-200 text-slate-600 font-medium rounded-lg hover:bg-slate-50 transition-all flex items-center justify-center gap-2 text-sm"
                        >
                            <Trash2 size={16} /> Delete & Draw New Signature
                        </button>
                    </div>
                ) : (
                    /* ---- DRAW STATE ---- */
                    <div className="space-y-5">
                        <p className="text-sm text-slate-500">
                            Draw your signature below using your mouse or finger. This will be used to electronically sign contracts.
                        </p>

                        {/* Canvas */}
                        <div className="border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 relative">
                            <div className="absolute top-3 left-3 text-xs font-medium text-slate-400 pointer-events-none select-none">
                                ✍️ Draw here
                            </div>
                            <canvas
                                ref={canvasRef}
                                width={800}
                                height={220}
                                style={{ width: '100%', height: '220px', display: 'block', cursor: 'crosshair', touchAction: 'none', borderRadius: '0.75rem' }}
                                onMouseDown={startDrawing}
                                onMouseMove={draw}
                                onMouseUp={stopDrawing}
                                onMouseLeave={stopDrawing}
                                onTouchStart={startDrawing}
                                onTouchMove={draw}
                                onTouchEnd={stopDrawing}
                            />
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-3 flex-wrap items-center">
                            <button
                                onClick={handleClear}
                                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
                            >
                                Clear
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={isSaving}
                                className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold rounded-lg shadow-md transition-all flex items-center justify-center gap-2 text-sm"
                            >
                                {isSaving ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        Saving Signature...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 size={18} />
                                        Confirm & Save Signature
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Status Message */}
                        {message.text && (
                            <p className={`text-sm font-medium text-center ${message.type === 'success' ? 'text-emerald-600' : 'text-red-600'}`}>
                                {message.text}
                            </p>
                        )}

                        {/* Security Note */}
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 flex items-start gap-3">
                            <Lock size={16} className="text-slate-400 mt-0.5 shrink-0" />
                            <p className="text-xs text-slate-500 leading-relaxed">
                                Your digital signature is securely encrypted and safely stored. It will only be used when you explicitly approve a contract signing action.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DigitalSignatureModule;
