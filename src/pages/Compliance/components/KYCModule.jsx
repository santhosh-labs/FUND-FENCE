import React, { useState } from 'react';
import { Upload, CheckCircle, AlertCircle, FileText, Loader2, X, Lock, User, CreditCard } from 'lucide-react';
import { db, storage, auth } from '../../../services/firebase'; // Assuming setup
import { doc, updateDoc, getDoc, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

const KYCModule = () => {
    const [status, setStatus] = useState('pending'); // pending, submitted, verified, rejected
    const [files, setFiles] = useState({ id: null, address: null, selfie: null });
    const [previews, setPreviews] = useState({ id: null, address: null, selfie: null });
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        fullName: '',
        idType: '',
        idNumber: ''
    });

    // Camera States
    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const videoRef = React.useRef(null);
    const canvasRef = React.useRef(null);

    // Status Badge Logic
    const getStatusBadge = () => {
        switch (status) {
            case 'verified': return <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold flex items-center gap-1"><CheckCircle size={12} /> Verified</span>;
            case 'submitted': return <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Under Review</span>;
            case 'rejected': return <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-semibold flex items-center gap-1"><AlertCircle size={12} /> Rejected</span>;
            default: return <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-semibold">Pending Submission</span>;
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e, type) => {
        const file = e.target.files[0];
        if (file) {
            setFiles(prev => ({ ...prev, [type]: file }));
            setPreviews(prev => ({ ...prev, [type]: URL.createObjectURL(file) }));
        }
    };

    const removeFile = (type) => {
        setFiles(prev => ({ ...prev, [type]: null }));
        setPreviews(prev => ({ ...prev, [type]: null }));
        if (type === 'selfie') setIsCameraOpen(false);
    };

    // Camera Logic
    const startCamera = async () => {
        setIsCameraOpen(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch (err) {
            console.error("Error accessing camera:", err);
            alert("Could not access camera. Please allow permissions or upload a file.");
            setIsCameraOpen(false);
        }
    };

    const stopCamera = () => {
        if (videoRef.current && videoRef.current.srcObject) {
            const tracks = videoRef.current.srcObject.getTracks();
            tracks.forEach(track => track.stop());
        }
        setIsCameraOpen(false);
    };

    const capturePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const context = canvasRef.current.getContext('2d');
            // Set canvas dimensions to match video
            canvasRef.current.width = videoRef.current.videoWidth;
            canvasRef.current.height = videoRef.current.videoHeight;

            // Draw video frame to canvas
            context.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);

            // Convert to Blob/File
            canvasRef.current.toBlob((blob) => {
                const file = new File([blob], "selfie_capture.png", { type: "image/png" });
                setFiles(prev => ({ ...prev, selfie: file }));
                setPreviews(prev => ({ ...prev, selfie: URL.createObjectURL(blob) }));
                stopCamera();
            }, 'image/png');
        }
    };

    const handleSubmit = async () => {
        setLoading(true);
        try {
            // Mock Upload Logic
            await new Promise(resolve => setTimeout(resolve, 2000));
            setStatus('submitted');
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white px-2 py-4 md:p-6 h-full flex flex-col">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h3 className="text-lg font-bold text-slate-900">KYC Verification</h3>
                    <p className="text-sm text-slate-500">Identity verification required for fund releases.</p>
                </div>
                {getStatusBadge()}
            </div>

            <div className="space-y-8 flex-1">
                {/* Personal Information */}
                <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">Personal Details</h4>
                    <div className="space-y-4">
                        <div>
                            <label className="text-sm font-medium text-slate-700 block mb-1.5">Full Legal Name</label>
                            <div className="relative group">
                                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                    <User size={16} />
                                </div>
                                <input
                                    type="text"
                                    name="fullName"
                                    value={formData.fullName}
                                    onChange={handleInputChange}
                                    placeholder="As per your government ID"
                                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-md text-sm text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all shadow-sm placeholder:text-slate-400"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-slate-700 block mb-1.5">Government ID Type</label>
                                <div className="relative h-full">
                                    <select
                                        name="idType"
                                        value={formData.idType}
                                        onChange={handleInputChange}
                                        className={`w-full px-4 py-2.5 bg-white border border-slate-300 rounded-md text-sm font-normal focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all appearance-none shadow-sm cursor-pointer ${!formData.idType ? 'text-slate-400' : 'text-slate-900'}`}
                                    >
                                        <option value="" disabled hidden>Select ID Type</option>
                                        <option value="passport" className="text-slate-900">Passport</option>
                                        <option value="national_id" className="text-slate-900">National ID Card</option>
                                        <option value="drivers_license" className="text-slate-900">Driver's License</option>
                                    </select>
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-slate-700 block mb-1.5">ID Number</label>
                                <div className="relative group">
                                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                        <CreditCard size={16} />
                                    </div>
                                    <input
                                        type="text"
                                        name="idNumber"
                                        value={formData.idNumber}
                                        onChange={handleInputChange}
                                        placeholder="Enter ID Number"
                                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-md text-sm text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all shadow-sm placeholder:text-slate-400"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Document Uploads */}
                <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">Document Verification</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* ID Document Upload */}
                        <div className="space-y-3">
                            <label className="text-sm font-medium text-slate-700 block">Upload Government ID</label>
                            {!files.id ? (
                                <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-slate-50 transition-colors cursor-pointer relative h-48">
                                    <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleFileChange(e, 'id')} accept="image/*,.pdf" />
                                    <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-3">
                                        <Upload size={20} />
                                    </div>
                                    <p className="text-sm font-medium text-slate-900">Click to upload ID</p>
                                    <p className="text-xs text-slate-400 mt-1">Front & Back if applicable</p>
                                </div>
                            ) : (
                                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 relative group h-48 flex flex-col items-center justify-center">
                                    <div className="w-16 h-16 bg-white rounded-lg border border-slate-200 flex items-center justify-center overflow-hidden mb-3 shadow-sm">
                                        {files.id.type.startsWith('image') ? (
                                            <img src={previews.id} alt="Preview" className="w-full h-full object-cover" />
                                        ) : (
                                            <FileText size={24} className="text-slate-400" />
                                        )}
                                    </div>
                                    <p className="text-xs font-semibold text-slate-900 truncate max-w-[150px]">{files.id.name}</p>
                                    <button onClick={() => removeFile('id')} className="absolute top-2 right-2 p-1 bg-white hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-full border border-slate-200 shadow-sm transition-colors">
                                        <X size={14} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Proof of Address Upload */}
                        <div className="space-y-3">
                            <label className="text-sm font-medium text-slate-700 block">Proof of Address</label>
                            {!files.address ? (
                                <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-slate-50 transition-colors cursor-pointer relative h-48">
                                    <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleFileChange(e, 'address')} accept="image/*,.pdf" />
                                    <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mb-3">
                                        <FileText size={20} />
                                    </div>
                                    <p className="text-sm font-medium text-slate-900">Click to upload Proof</p>
                                    <p className="text-xs text-slate-400 mt-1">Utility Bill, Bank Statement</p>
                                </div>
                            ) : (
                                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 relative group h-48 flex flex-col items-center justify-center">
                                    <div className="w-16 h-16 bg-white rounded-lg border border-slate-200 flex items-center justify-center overflow-hidden mb-3 shadow-sm">
                                        <FileText size={24} className="text-slate-400" />
                                    </div>
                                    <p className="text-xs font-semibold text-slate-900 truncate max-w-[150px]">{files.address.name}</p>
                                    <button onClick={() => removeFile('address')} className="absolute top-2 right-2 p-1 bg-white hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-full border border-slate-200 shadow-sm transition-colors">
                                        <X size={14} />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Selfie Section */}
                <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">Liveness Check</h4>
                    <div className="space-y-3 md:col-span-2">
                        <label className="text-sm font-medium text-slate-700 block">Face Capture (Live Selfie)</label>
                        {!files.selfie && !isCameraOpen ? (
                            <div
                                onClick={startCamera}
                                className="border-2 border-dashed border-slate-200 rounded-xl p-10 flex flex-col items-center justify-center text-center gap-4 h-64 hover:bg-slate-50 hover:border-blue-300 transition-all cursor-pointer group"
                            >
                                <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <span className="text-3xl">📷</span>
                                </div>
                                <div>
                                    <h4 className="text-base font-semibold text-slate-900">Take Live Selfie</h4>
                                    <p className="text-sm text-slate-500 mt-1">Click here to open camera</p>
                                </div>
                            </div>
                        ) : isCameraOpen ? (
                            <div className="rounded-xl overflow-hidden bg-black relative h-[500px] flex flex-col shadow-2xl ring-4 ring-slate-100">
                                <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover flex-1"></video>
                                <canvas ref={canvasRef} className="hidden"></canvas>
                                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-6 z-10">
                                    <button onClick={stopCamera} className="px-6 py-3 bg-white/20 backdrop-blur-md text-white text-sm font-medium rounded-full hover:bg-white/30 border border-white/20 transition-all">
                                        Cancel
                                    </button>
                                    <button onClick={capturePhoto} className="px-8 py-3 bg-white text-slate-900 text-sm font-bold rounded-full hover:bg-blue-50 shadow-xl transform active:scale-95 transition-all flex items-center gap-2">
                                        <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse"></div>
                                        Capture Photo
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-xl">
                                <div className="flex items-center gap-4">
                                    <img src={previews.selfie} alt="Selfie" className="w-16 h-16 rounded-lg object-cover border border-slate-200 shadow-sm" />
                                    <div>
                                        <span className="text-sm font-bold text-slate-900 block">Selfie Captured</span>
                                        <span className="text-xs text-green-600 font-medium flex items-center gap-1">
                                            <CheckCircle size={10} /> Live verification ready
                                        </span>
                                    </div>
                                </div>
                                <button onClick={() => removeFile('selfie')} className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-full transition-colors">
                                    <X size={20} />
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                    <button
                        onClick={handleSubmit}
                        disabled={loading || !files.id || !files.address || !files.selfie || !formData.fullName || !formData.idType || !formData.idNumber}
                        className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {loading ? <Loader2 size={18} className="animate-spin" /> : "Submit Verification Request"}
                    </button>

                </div>
                <div className="bg-slate-50 p-4 border-t border-slate-100 flex items-start gap-3">
                    <Lock size={16} className="text-slate-400 mt-0.5 shrink-0" />
                    <p className="text-xs text-slate-500 leading-relaxed">
                        All KYC details are encrypted and stored securely.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default KYCModule;
