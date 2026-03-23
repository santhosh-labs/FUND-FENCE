import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { User, Shield, Lock, Smartphone, LogOut, CheckCircle, AlertTriangle, Building, MapPin, Globe, Phone, Mail, Save, Calendar, UserCheck, X, PenTool, Edit3, Trash2 } from 'lucide-react';
import { auth, db } from '../../services/firebase';
import { updateProfile, updatePassword, signOut, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, collection, deleteDoc, query, orderBy, getDocs } from 'firebase/firestore';
import { loginSuccess, logout } from '../../authentication/authSlice';
import { useNavigate } from 'react-router-dom';

const SettingsPage = () => {
    const { user } = useSelector((state) => state.auth);
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('profile');
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState({ text: '', type: '' });

    // Signature State
    const [signature, setSignature] = useState(null);
    const canvasRef = React.useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [isSavingSig, setIsSavingSig] = useState(false);
    const [sigMessage, setSigMessage] = useState({ text: '', type: '' });

    // Profile State
    const [profileData, setProfileData] = useState({
        fullName: '',
        dob: '',
        gender: '',
        phone: '',
        email: '',
        country: '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        state: '',
        zipCode: '',
        timezone: 'UTC',
    });

    // Security State
    const [securityData, setSecurityData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });
    const [loginHistory, setLoginHistory] = useState([]);
    const currentSessionId = localStorage.getItem('device_session_id');

    // Fetch User Data from Firestore (Real-time)
    useEffect(() => {
        if (!user?.uid) return;

        // Helper to safely format date for input
        const formatDateForInput = (dateValue) => {
            if (!dateValue) return '';

            // If it's a Firestore Timestamp
            if (dateValue?.toDate) {
                const date = dateValue.toDate();
                // Format as YYYY-MM-DD using local time to prevent timezone shifts
                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, '0');
                const day = String(date.getDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            }

            // If it's a string
            if (typeof dateValue === 'string') {
                // If it already matches YYYY-MM-DD, return it
                if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
                    return dateValue;
                }

                // Try to parse other string formats
                const parsedDate = new Date(dateValue);
                if (!isNaN(parsedDate.getTime())) {
                    const year = parsedDate.getFullYear();
                    const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
                    const day = String(parsedDate.getDate()).padStart(2, '0');
                    return `${year}-${month}-${day}`;
                }
            }

            return '';
        };

        const userRef = doc(db, 'users', user.uid);
        const sessionsRef = collection(db, 'users', user.uid, 'active_sessions');

        // Fetch signature from backend
        fetch(`http://localhost:3001/api/signatures/${user.uid}`)
            .then(res => res.json())
            .then(data => {
                if (data.signature) setSignature(data.signature);
            }).catch(console.error);

        // Profile Listener
        const unsubscribeProfile = onSnapshot(userRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                setProfileData(prev => ({
                    ...prev,
                    fullName: data.full_name || user.displayName || '',
                    dob: formatDateForInput(data.dob || data.date_of_birth || data.birthDate),
                    gender: data.gender || 'Select Gender',
                    phone: data.phone_number || '',
                    email: user.email || '',
                    country: data.country || 'Select Country',
                    addressLine1: data.address_line1 || '',
                    addressLine2: data.address_line2 || '',
                    city: data.city || '',
                    state: data.state || '',
                    zipCode: data.zip_code || '',
                    timezone: data.timezone || 'UTC'
                }));
            } else {
                setProfileData(prev => ({
                    ...prev,
                    fullName: user.displayName || '',
                    email: user.email || ''
                }));
            }
        }, (error) => {
            console.error("Error fetching user details real-time:", error);
        });

        // Sessions Listener
        const unsubscribeSessions = onSnapshot(sessionsRef, (snapshot) => {
            const sessions = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            // Sort by last_active descending client-side
            sessions.sort((a, b) => {
                const timeA = a.last_active?.seconds || 0;
                const timeB = b.last_active?.seconds || 0;
                return timeB - timeA;
            });
            setLoginHistory(sessions);
        }, (error) => {
            console.error("Error fetching sessions:", error);
        });

        return () => {
            unsubscribeProfile();
            unsubscribeSessions();
        };
    }, [user?.uid]);

    const handleProfileUpdate = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setMessage({ text: '', type: '' });

        try {
            // 1. Update Firebase Auth Profile (DisplayName)
            if (auth.currentUser && profileData.fullName !== user.displayName) {
                await updateProfile(auth.currentUser, {
                    displayName: profileData.fullName
                });
            }

            // 2. Update Firestore Document
            const userRef = doc(db, 'users', user.uid);
            await setDoc(userRef, {
                full_name: profileData.fullName,
                dob: profileData.dob,
                gender: profileData.gender,
                phone_number: profileData.phone,
                country: profileData.country,
                address_line1: profileData.addressLine1,
                address_line2: profileData.addressLine2,
                city: profileData.city,
                state: profileData.state,
                zip_code: profileData.zipCode,
                timezone: profileData.timezone,
                // Ensure email and role persist or are updated if needed
                email: user.email,
                role_type: user.role || 'universal_user'
            }, { merge: true });

            // 3. Update Redux Store
            dispatch(loginSuccess({
                user: { ...user, displayName: profileData.fullName },
                token: localStorage.getItem('token')
            }));

            setMessage({ text: 'Profile updated successfully!', type: 'success' });
        } catch (error) {
            console.error("Error updating profile:", error);
            setMessage({ text: 'Failed to update profile. Please try again.', type: 'error' });
        } finally {
            setIsLoading(false);
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        if (securityData.newPassword !== securityData.confirmPassword) {
            setMessage({ text: 'Passwords do not match.', type: 'error' });
            return;
        }

        if (securityData.newPassword.length < 6) {
            setMessage({ text: 'Password should be at least 6 characters.', type: 'error' });
            return;
        }

        if (!securityData.currentPassword) {
            setMessage({ text: 'Please enter your current password.', type: 'error' });
            return;
        }

        setIsLoading(true);
        setMessage({ text: '', type: '' });

        try {
            // Re-authenticate user
            const credential = EmailAuthProvider.credential(auth.currentUser.email, securityData.currentPassword);
            await reauthenticateWithCredential(auth.currentUser, credential);

            // If re-auth successful, update password
            await updatePassword(auth.currentUser, securityData.newPassword);
            setMessage({ text: 'Password changed successfully!', type: 'success' });
            setSecurityData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (error) {
            console.error("Error changing password:", error);
            if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
                setMessage({ text: 'Incorrect current password.', type: 'error' });
            } else if (error.code === 'auth/requires-recent-login') {
                setMessage({ text: 'Please logout and login again to change password.', type: 'error' });
            } else {
                setMessage({ text: 'Failed to change password. ' + error.message, type: 'error' });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleLogoutAll = async () => {
        if (window.confirm("Are you sure you want to logout from all devices? This will sign you out currently as well.")) {
            setIsLoading(true);
            try {
                // Delete all sessions in Firestore
                const sessionsRef = collection(db, 'users', user.uid, 'active_sessions');
                const snapshot = await getDocs(sessionsRef);
                const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
                await Promise.all(deletePromises);

                // Logout locally
                await signOut(auth);
                dispatch(logout());
                navigate('/login');
            } catch (error) {
                console.error("Logout failed", error);
                setMessage({ text: 'Failed to log out all devices.', type: 'error' });
            } finally {
                setIsLoading(false);
            }
        }
    }

    const handleRevokeSession = async (sessionId) => {
        if (window.confirm("Are you sure you want to revoke this session? The device will be logged out.")) {
            try {
                await deleteDoc(doc(db, 'users', user.uid, 'active_sessions', sessionId));
                setMessage({ text: 'Session revoked successfully.', type: 'success' });
            } catch (error) {
                console.error("Error revoking session:", error);
                setMessage({ text: 'Failed to revoke session.', type: 'error' });
            }
        }
    };

    // Safe access to device info for rendering
    const getDeviceInfo = (session) => {
        const device = session?.device || 'Unknown Device';
        const isMobile = device.toLowerCase().includes('iphone') || device.toLowerCase().includes('android');
        return { device, isMobile };
    };

    const getCanvasCoords = (canvas, e) => {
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
        const { x, y } = getCanvasCoords(canvas, e);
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
        const { x, y } = getCanvasCoords(canvas, e);
        ctx.lineTo(x, y);
        ctx.stroke();
    };

    const stopDrawing = (e) => {
        if (e) e.preventDefault();
        setIsDrawing(false);
    };

    const handleClearCanvas = () => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    };

    const handleSaveSignature = async () => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Reliable blank check: scan pixel data
        const ctx = canvas.getContext('2d');
        const pixelData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const hasDrawing = pixelData.some(p => p !== 0);
        if (!hasDrawing) {
            setSigMessage({ text: 'Please draw your signature first.', type: 'error' });
            return;
        }

        setIsSavingSig(true);
        setSigMessage({ text: '', type: '' });

        // Save as PNG to preserve transparent background (JPEG makes it black)
        const dataUrl = canvas.toDataURL('image/png');
        try {
            const res = await fetch('http://localhost:3001/api/signatures', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid: user.uid, signature: dataUrl })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setSignature(dataUrl);
                setSigMessage({ text: 'Signature saved securely!', type: 'success' });
            } else {
                setSigMessage({ text: data.error || 'Server error saving signature.', type: 'error' });
            }
        } catch (e) {
            console.error('Signature save error:', e);
            setSigMessage({ text: 'Network error. Is the server running?', type: 'error' });
        } finally {
            setIsSavingSig(false);
        }
    };

    const tabs = [
        { id: 'profile', label: 'Profile & Identity', icon: <User size={18} /> },
        { id: 'security', label: 'Security & Access', icon: <Shield size={18} /> },
        { id: 'signature', label: 'Digital Signatures', icon: <Edit3 size={18} /> },
    ];

    if (!user) return null; // Prevent rendering if no user (should be handled by PrivateRoute but extra safety)

    return (
        <div className="max-w-6xl mx-auto p-6 lg:p-8 font-inter animate-fade-in">
            {/* Page Header */}
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Account Settings</h1>
                <p className="text-slate-500 mt-1 text-sm">Manage your personal information and security preferences.</p>
            </div>

            {/* Notification Message */}
            {message.text && (
                <div className={`mb-6 p-4 rounded-lg flex items-center gap-3 ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
                    {message.type === 'success' ? <CheckCircle size={20} /> : <AlertTriangle size={20} />}
                    <span className="text-sm font-medium">{message.text}</span>
                </div>
            )}

            <div className="flex flex-col lg:flex-row gap-8 items-start">
                {/* Sidebar Navigation */}
                <nav className="w-full lg:w-64 shrink-0 space-y-1 lg:sidebar-sticky top-24">
                    <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 hidden lg:block">Preferences</p>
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

                {/* Content Area */}
                <div className="flex-1 w-full min-w-0 space-y-6">
                    {activeTab === 'profile' && (
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <User className="text-slate-900" size={20} />
                                    Profile & Identity
                                </h2>
                            </div>

                            <form onSubmit={handleProfileUpdate} className="p-6 space-y-6">
                                {/* Header Section */}
                                <div className="flex items-center gap-6 pb-6 border-b border-slate-100">
                                    <div className="h-20 w-20 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 text-2xl font-bold border-4 border-slate-50 shadow-sm">
                                        {profileData.fullName ? profileData.fullName.charAt(0).toUpperCase() : <User size={32} />}
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="font-semibold text-slate-900">{profileData.fullName || 'New User'}</h3>
                                        <p className="text-xs text-slate-500">Personal Account</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Full Name */}
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-slate-700">Full Name</label>
                                        <div className="relative group">
                                            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={18} />
                                            <input
                                                type="text"
                                                value={profileData.fullName}
                                                onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                                                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="e.g. John Doe"
                                            />
                                        </div>
                                    </div>

                                    {/* Date of Birth */}
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-slate-700">Date of Birth</label>
                                        <div className="relative group">
                                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={18} />
                                            <input
                                                type="date"
                                                value={profileData.dob}
                                                onChange={(e) => setProfileData({ ...profileData, dob: e.target.value })}
                                                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                            />
                                        </div>
                                    </div>

                                    {/* Gender */}
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-slate-700">Gender</label>
                                        <div className="relative group">
                                            <UserCheck className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={18} />
                                            <select
                                                value={profileData.gender}
                                                onChange={(e) => setProfileData({ ...profileData, gender: e.target.value })}
                                                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all appearance-none bg-white outline-none cursor-pointer"
                                            >
                                                <option disabled>Select Gender</option>
                                                <option value="Male">Male</option>
                                                <option value="Female">Female</option>
                                                <option value="Other">Other</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Mobile Number */}
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-slate-700">Mobile Number</label>
                                        <div className="relative group">
                                            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={18} />
                                            <input
                                                type="tel"
                                                value={profileData.phone}
                                                onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                                                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="+1 (555) 000-0000"
                                            />
                                        </div>
                                    </div>

                                    {/* Country */}
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-slate-700">Country</label>
                                        <div className="relative group">
                                            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={18} />
                                            <select
                                                value={profileData.country}
                                                onChange={(e) => setProfileData({ ...profileData, country: e.target.value })}
                                                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all appearance-none bg-white outline-none cursor-pointer"
                                            >
                                                <option disabled>Select Country</option>
                                                <option>United States</option>
                                                <option>Canada</option>
                                                <option>United Kingdom</option>
                                                <option>India</option>
                                                <option>Germany</option>
                                                <option>Australia</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Email Address */}
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-slate-700">Email Address <span className="text-xs text-green-600 font-normal ml-2 bg-green-50 px-2 py-0.5 rounded-full border border-green-100">Verified</span></label>
                                        <div className="relative">
                                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                            <input
                                                type="email"
                                                value={profileData.email}
                                                disabled
                                                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-500 cursor-not-allowed"
                                            />
                                        </div>
                                    </div>

                                    {/* Address Line 1 */}
                                    <div className="md:col-span-2 space-y-2">
                                        <label className="text-sm font-medium text-slate-700">Address Line 1</label>
                                        <div className="relative group">
                                            <MapPin className="absolute left-3 top-3 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={18} />
                                            <input
                                                type="text"
                                                value={profileData.addressLine1}
                                                onChange={(e) => setProfileData({ ...profileData, addressLine1: e.target.value })}
                                                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="Building Number"
                                            />
                                        </div>
                                    </div>

                                    {/* Address Line 2 */}
                                    <div className="md:col-span-2 space-y-2">
                                        <label className="text-sm font-medium text-slate-700">Address Line 2 (Optional)</label>
                                        <div className="relative group">
                                            <MapPin className="absolute left-3 top-3 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={18} />
                                            <input
                                                type="text"
                                                value={profileData.addressLine2}
                                                onChange={(e) => setProfileData({ ...profileData, addressLine2: e.target.value })}
                                                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="Street Address"
                                            />
                                        </div>
                                    </div>

                                    {/* City, State, Zip */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:col-span-2">
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-slate-700">City</label>
                                            <input
                                                type="text"
                                                value={profileData.city}
                                                onChange={(e) => setProfileData({ ...profileData, city: e.target.value })}
                                                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="City"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-slate-700">State / Province</label>
                                            <input
                                                type="text"
                                                value={profileData.state}
                                                onChange={(e) => setProfileData({ ...profileData, state: e.target.value })}
                                                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="State"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-slate-700">Zip / Postal Code</label>
                                            <input
                                                type="text"
                                                value={profileData.zipCode}
                                                onChange={(e) => setProfileData({ ...profileData, zipCode: e.target.value })}
                                                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="Zip Code"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-6 flex justify-end border-t border-slate-100">
                                    <button
                                        type="submit"
                                        disabled={isLoading}
                                        className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 font-medium transition-all shadow-md shadow-slate-200 disabled:opacity-70 disabled:cursor-not-allowed hover:shadow-lg active:scale-95 duration-200"
                                    >
                                        {isLoading ? 'Saving...' : <><Save size={18} /> Save Changes</>}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {activeTab === 'security' && (
                        <div className="space-y-6">
                            {/* Password Section */}
                            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                        <Lock className="text-slate-900" size={20} />
                                        Security & Access
                                    </h2>
                                </div>
                                <div className="p-6">
                                    <form onSubmit={handlePasswordChange} className="space-y-4 max-w-2xl">
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-slate-700">Current Password</label>
                                            <input
                                                type="password"
                                                value={securityData.currentPassword}
                                                onChange={(e) => setSecurityData({ ...securityData, currentPassword: e.target.value })}
                                                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="Enter current password"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-slate-700">New Password</label>
                                            <input
                                                type="password"
                                                value={securityData.newPassword}
                                                onChange={(e) => setSecurityData({ ...securityData, newPassword: e.target.value })}
                                                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="Enter new Password"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-slate-700">Confirm New Password</label>
                                            <input
                                                type="password"
                                                value={securityData.confirmPassword}
                                                onChange={(e) => setSecurityData({ ...securityData, confirmPassword: e.target.value })}
                                                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all outline-none"
                                                placeholder="Re-enter new password"
                                                required
                                            />
                                        </div>
                                        <div className="pt-4">
                                            <button
                                                type="submit"
                                                disabled={isLoading}
                                                className="px-6 py-2.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 rounded-lg font-medium transition-colors shadow-sm active:scale-95 duration-200"
                                            >
                                                {isLoading ? 'Updating...' : 'Update Password'}
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            </div>

                            {/* Active Sessions Section */}
                            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                                    <div className="flex items-center gap-2">
                                        <Smartphone className="text-slate-900" size={20} />
                                        <h2 className="text-lg font-bold text-slate-900">Active Sessions</h2>
                                    </div>
                                    <button
                                        onClick={handleLogoutAll}
                                        disabled={isLoading}
                                        className="text-sm font-medium text-red-600 hover:text-red-700 px-3 py-1.5 hover:bg-red-50 rounded-lg transition-colors"
                                    >
                                        Log out all devices
                                    </button>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-left">
                                        <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                                            <tr>
                                                <th className="px-6 py-3 font-medium">Device</th>
                                                <th className="px-6 py-3 font-medium">Location / IP</th>
                                                <th className="px-6 py-3 font-medium">Last Active</th>
                                                <th className="px-6 py-3 font-medium">Status</th>
                                                <th className="px-6 py-3 font-medium text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {loginHistory.map((session) => {
                                                const { device, isMobile } = getDeviceInfo(session);
                                                return (
                                                    <tr key={session.id} className="text-slate-700 hover:bg-slate-50 transition-colors">
                                                        <td className="px-6 py-4 font-medium">
                                                            <div className="flex items-center gap-2">
                                                                {isMobile ? <Smartphone size={16} className="text-slate-400" /> : <Globe size={16} className="text-slate-400" />}
                                                                {device}
                                                                {session.id === currentSessionId && (
                                                                    <span className="bg-indigo-50 text-indigo-700 text-[10px] px-1.5 py-0.5 rounded ml-2 font-normal border border-indigo-100">This Device</span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 text-slate-500">{session.ip || 'Unknown'}</td>
                                                        <td className="px-6 py-4 text-slate-500">
                                                            {session.last_active?.seconds ? new Date(session.last_active.seconds * 1000).toLocaleString() : 'Just now'}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${session.status === 'Active' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                                                                {session.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-right">
                                                            <button
                                                                onClick={() => handleRevokeSession(session.id)}
                                                                className="text-slate-400 hover:text-red-600 transition-colors"
                                                                title={session.id === currentSessionId ? "Log Out (Current Device)" : "Revoke Session"}
                                                            >
                                                                <X size={18} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {loginHistory.length === 0 && (
                                                <tr>
                                                    <td colSpan="5" className="px-6 py-8 text-center text-slate-400 italic">
                                                        No active sessions found.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'signature' && (
                        <div className="space-y-6">
                            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                        <Edit3 className="text-slate-900" size={20} />
                                        Your Digital Signature
                                    </h2>
                                </div>
                                <div className="p-6">
                                    <p className="text-sm text-slate-500 mb-6">Create a legally-binding digital signature to quickly sign contracts. Once saved, you can use this securely bound signature to execute agreements in one click.</p>

                                    {signature && (
                                        <div className="mb-8 p-4 bg-slate-50 rounded-lg border border-slate-200">
                                            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Saved Signature</h3>
                                            <img src={signature} alt="Your Signature" className="h-24 mix-blend-multiply" />
                                            <button onClick={() => setSignature(null)} className="mt-4 text-xs font-medium text-red-600 hover:text-red-700 flex items-center gap-1">
                                                <Trash2 size={14} /> Remove and Draw New
                                            </button>
                                        </div>
                                    )}

                                    {!signature && (
                                        <div className="space-y-4">
                                            <div className="border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 relative overflow-hidden">
                                                <div className="absolute top-4 left-4 text-xs font-medium text-slate-400 pointer-events-none">
                                                    Draw your signature below:
                                                </div>
                                                <canvas
                                                    ref={canvasRef}
                                                    width={800}
                                                    height={220}
                                                    style={{ width: '100%', height: '220px', display: 'block', cursor: 'crosshair', touchAction: 'none' }}
                                                    onMouseDown={startDrawing}
                                                    onMouseMove={draw}
                                                    onMouseUp={stopDrawing}
                                                    onMouseLeave={stopDrawing}
                                                    onTouchStart={startDrawing}
                                                    onTouchMove={draw}
                                                    onTouchEnd={stopDrawing}
                                                />
                                            </div>
                                            <div className="flex gap-3 pt-2 flex-wrap items-center">
                                                <button
                                                    onClick={handleClearCanvas}
                                                    className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
                                                >
                                                    Clear Pad
                                                </button>
                                                <button
                                                    onClick={handleSaveSignature}
                                                    disabled={isSavingSig}
                                                    className="px-6 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 shadow-md shadow-slate-900/10 transition-colors disabled:opacity-70 flex items-center gap-2"
                                                >
                                                    {isSavingSig ? <><span className="animate-spin border-2 border-white border-t-transparent rounded-full w-4 h-4 inline-block"></span> Saving...</> : <><Save size={16} /> Save Signature</>}
                                                </button>
                                                {sigMessage.text && (
                                                    <p className={`text-sm font-medium ${sigMessage.type === 'success' ? 'text-emerald-600' : 'text-red-600'}`}>
                                                        {sigMessage.text}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SettingsPage;
