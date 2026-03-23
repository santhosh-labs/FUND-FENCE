import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendEmailVerification,
    signOut,
    GoogleAuthProvider,
    signInWithPopup,
    sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, getDoc, collection, query, where, getDocs, limit, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../services/firebase';
import { loginStart, loginSuccess, loginFailure } from '../../authentication/authSlice';
import { countries, validateEmail, validatePasswordStrength, validatePhone, isOver18 } from '../../utils/validation';
import { Eye, EyeOff, AlertCircle, CheckCircle, Mail, Lock, User, Calendar, Phone, Globe, ArrowLeft } from 'lucide-react';

const AuthPage = () => {
    const [isLogin, setIsLogin] = useState(true);
    const [isForgotPassword, setIsForgotPassword] = useState(false);
    const [resetEmail, setResetEmail] = useState('');

    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { loading } = useSelector((state) => state.auth);

    // Form State
    const [formData, setFormData] = useState({
        fullName: '',
        dob: '',
        gender: '',
        phone: '',
        country: '',
        email: '',
        password: '',
        confirmPassword: '',
        agreeToTerms: false
    });

    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState({});
    const [authError, setAuthError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
        if (errors[name]) setErrors(prev => ({ ...prev, [name]: null }));
    };

    const validateForm = () => {
        const newErrors = {};
        if (!validateEmail(formData.email)) newErrors.email = "Invalid email";

        if (!isLogin) {
            if (!formData.fullName.trim()) newErrors.fullName = "Name required";
            if (!formData.dob) newErrors.dob = "DOB required";
            else if (!isOver18(formData.dob)) newErrors.dob = "Must be 18+";
            if (!formData.gender) newErrors.gender = "Gender required";
            if (!formData.phone) newErrors.phone = "Phone required";
            else if (!validatePhone(formData.phone)) newErrors.phone = "Invalid format";
            if (!formData.country) newErrors.country = "Country required";

            const pwdStrength = validatePasswordStrength(formData.password);
            if (pwdStrength) newErrors.password = pwdStrength;

            if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = "Passwords mismatch";
            if (!formData.agreeToTerms) newErrors.agreeToTerms = "Required";
        } else {
            if (!formData.password) newErrors.password = "Password required";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleAuth = async (e) => {
        e.preventDefault();
        console.log("handleAuth started", { isLogin });
        setAuthError('');
        setSuccessMessage('');
        if (!validateForm()) {
            console.log("Validation failed", errors);
            return;
        }
        dispatch(loginStart());

        try {
            if (isLogin) {
                console.log("Attempting signInWithEmailAndPassword...");
                const userCredential = await signInWithEmailAndPassword(auth, formData.email, formData.password);
                const user = userCredential.user;
                console.log("Sign in successful", user.uid, "Email Verified:", user.emailVerified);

                if (!user.emailVerified) {
                    console.log("Email not verified. Signing out.");
                    await signOut(auth);
                    setAuthError(<span>Email not verified. <button type="button" onClick={() => sendEmailVerification(user)} className="underline hover:text-blue-700 font-medium">Resend?</button></span>);
                    dispatch(loginFailure("Email not verified"));
                    return;
                }

                console.log("Fetching user doc...");
                const docRef = doc(db, "users", user.uid);
                const docSnap = await getDoc(docRef);
                const userData = docSnap.exists() ? docSnap.data() : {};
                const role = userData.role_type || 'universal_user';
                const displayName = userData.full_name || user.displayName || "User";

                console.log("Dispatching loginSuccess...");
                dispatch(loginSuccess({
                    user: {
                        uid: user.uid,
                        email: user.email,
                        role,
                        displayName
                    },
                    token: await user.getIdToken()
                }));
                const isSupport = user.email.toLowerCase() === 'santhosh.pdkvcet@gmail.com' || role === 'support';
                navigate(isSupport ? '/disputes' : '/dashboard');
            } else {
                // ... existing signup logic ...
                const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
                const user = userCredential.user;
                await setDoc(doc(db, "users", user.uid), {
                    full_name: formData.fullName,
                    email: formData.email,
                    phone_number: formData.phone,
                    date_of_birth: formData.dob,
                    gender: formData.gender,
                    country: formData.country,
                    role_type: "universal_user",
                    kyc_status: "pending",
                    bank_status: "pending",
                    digital_sign_status: false,
                    auth_provider: "email",
                    created_at: serverTimestamp()
                });
                await sendEmailVerification(user);
                setSuccessMessage("Account created! Check email.");
                setIsLogin(true);
                setFormData(prev => ({ ...prev, password: '', confirmPassword: '' }));
                dispatch(loginFailure(null));
            }
        } catch (err) {
            console.error("Login Error Catch:", err);
            let msg = err.message || "Authentication failed.";
            if (err.code === 'auth/email-already-in-use') msg = "Email taken.";
            if (err.code === 'auth/invalid-credential') msg = "Invalid login.";
            setAuthError(msg);
            dispatch(loginFailure(msg));
        }
    };

    const handleGoogleLogin = async () => {
        setAuthError('');
        dispatch(loginStart());
        try {
            const provider = new GoogleAuthProvider();
            const result = await signInWithPopup(auth, provider);
            const user = result.user;
            const docRef = doc(db, "users", user.uid);
            const docSnap = await getDoc(docRef);

            let role = "universal_user";
            let displayName = user.displayName || "Google User";

            if (!docSnap.exists()) {
                await setDoc(docRef, {
                    full_name: displayName,
                    email: user.email,
                    phone_number: user.phoneNumber || "",
                    role_type: role,
                    kyc_status: "pending",
                    created_at: serverTimestamp()
                });
            } else {
                const data = docSnap.data();
                role = data.role_type || "universal_user";
                displayName = data.full_name || displayName;
            }

            dispatch(loginSuccess({
                user: {
                    uid: user.uid,
                    email: user.email,
                    role,
                    displayName
                },
                token: await user.getIdToken()
            }));
            const isSupport = user.email.toLowerCase() === 'santhosh.pdkvcet@gmail.com' || role === 'support';
            navigate(isSupport ? '/disputes' : '/dashboard');
        } catch (error) {
            if (error.code === 'auth/popup-closed-by-user') {
                dispatch(loginFailure(null));
                return;
            }
            setAuthError(error.message);
            dispatch(loginFailure(error.message));
        }
    }

    const handleForgotPassword = async (e) => {
        e.preventDefault();
        console.log("Initiating password reset for:", resetEmail);
        setAuthError('');
        setSuccessMessage('');

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(resetEmail)) {
            setAuthError("Please enter a valid email address.");
            return;
        }

        dispatch(loginStart());
        try {
            // Check if user exists in Firestore first
            // We wrap this in a try-catch so if rules block it, we still try the Auth method
            let userExists = true;
            try {
                console.log("Checking Firestore for user existence...");
                const usersRef = collection(db, "users");
                const q = query(usersRef, where("email", "==", resetEmail), limit(1));
                const querySnapshot = await getDocs(q);

                if (querySnapshot.empty) {
                    console.log("User not found in Firestore.");
                    setAuthError("No account found with this email address.");
                    dispatch(loginFailure("User not found"));
                    return; // Stop here if we KNOW they don't exist
                }
            } catch (queryError) {
                console.warn("Firestore check skipped (likely permission denied):", queryError.message);
                // Continue to standard auth method if checking is blocked
            }

            console.log("Attempting to send reset email...");
            await sendPasswordResetEmail(auth, resetEmail);
            console.log("Email sent successfully.");
            setSuccessMessage("Password reset email sent! Please check your inbox.");
            setResetEmail('');
            dispatch(loginFailure(null));
        } catch (error) {
            console.error("Reset Password Error Details:", error);
            if (error.code === 'auth/user-not-found') {
                setAuthError("No account found with this email address.");
            } else if (error.code === 'auth/invalid-email') {
                setAuthError("Invalid email address format.");
            } else {
                setAuthError(error.message);
            }
            dispatch(loginFailure(error.message));
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4 font-inter bg-slate-50">
            {/* Centered Card Container */}
            <div className="w-full max-w-[440px] bg-white rounded-2xl shadow-xl shadow-slate-200/50 p-8 border border-slate-100 flex flex-col justify-center animate-fade-in-up">

                {/* Brand / Logo */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-full max-w-[200px] h-16 mb-6 bg-transparent p-1">
                        <img
                            src="/fund-fence%20logo.png"
                            alt="Fund Fence Logo"
                            className="w-full h-full object-contain"
                            onError={(e) => { e.target.onerror = null; e.target.src = '/logo.svg'; }}
                        />
                    </div>

                    {!isForgotPassword ? (
                        <>
                            <h1 className="text-2xl font-bold text-slate-900 mb-2 tracking-tight">
                                {isLogin ? "Welcome Back" : "Create Account"}
                            </h1>
                            <p className="text-slate-500 text-sm px-4 leading-relaxed">
                                {isLogin ? "Please enter your details to sign in." : "Start your secure transaction journey."}
                            </p>
                        </>
                    ) : (
                        <>
                            <h1 className="text-2xl font-bold text-slate-900 mb-2 tracking-tight">
                                Reset Password
                            </h1>
                            <p className="text-slate-500 text-sm px-4 leading-relaxed">
                                Enter your email to receive a password reset link.
                            </p>
                        </>
                    )}
                </div>

                {/* Feedback Messages */}
                {authError && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl flex gap-3 text-red-600 text-xs items-start shadow-sm">
                        <AlertCircle size={16} className="mt-0.5 shrink-0" />
                        <div className="font-medium">{authError}</div>
                    </div>
                )}
                {successMessage && (
                    <div className="mb-6 p-4 bg-green-50 border border-green-100 rounded-xl flex gap-3 text-green-700 text-xs items-start shadow-sm">
                        <CheckCircle size={16} className="mt-0.5 shrink-0" />
                        <div className="font-medium">{successMessage}</div>
                    </div>
                )}

                {isForgotPassword ? (
                    // Forgot Password Form
                    <form onSubmit={handleForgotPassword} className="space-y-4">
                        <div className="relative group">
                            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                <Mail size={16} />
                            </div>
                            <input
                                type="email"
                                value={resetEmail}
                                onChange={(e) => setResetEmail(e.target.value)}
                                placeholder="Enter your email"
                                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-md text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all shadow-sm"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className={`w-full py-2.5 rounded-md text-sm font-semibold text-white shadow-sm transition-all transform hover:-translate-y-0.5 active:translate-y-0 mt-4
                                ${loading ? 'bg-slate-700 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800'}
                            `}
                        >
                            {loading ? "Sending..." : "Send Reset Link"}
                        </button>

                        <button
                            type="button"
                            onClick={() => { setIsForgotPassword(false); setAuthError(''); setSuccessMessage(''); }}
                            className="w-full flex items-center justify-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-700 mt-4 transition-colors"
                        >
                            <ArrowLeft size={16} />
                            Back to Login
                        </button>
                    </form>
                ) : (
                    // Login / Register Form
                    <>
                        <form onSubmit={handleAuth} className="space-y-4">
                            {!isLogin && (
                                <div className="space-y-4 animate-fade-in">
                                    <FormInput
                                        name="fullName"
                                        value={formData.fullName}
                                        onChange={handleChange}
                                        placeholder="Full Name"
                                        icon={<User size={16} />}
                                        error={errors.fullName}
                                    />
                                    <div className="grid grid-cols-2 gap-3">
                                        <FormInput
                                            name="dob"
                                            type="date"
                                            value={formData.dob}
                                            onChange={handleChange}
                                            icon={<Calendar size={16} />}
                                            error={errors.dob}
                                        />
                                        <FormSelect
                                            name="gender"
                                            value={formData.gender}
                                            onChange={handleChange}
                                            options={["Male", "Female", "Other"]}
                                            placeholder="Gender"
                                            error={errors.gender}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <FormInput
                                            name="phone"
                                            value={formData.phone}
                                            onChange={handleChange}
                                            placeholder="Mobile Number"
                                            icon={<Phone size={16} />}
                                            error={errors.phone}
                                        />
                                        <FormSelect
                                            name="country"
                                            value={formData.country}
                                            onChange={handleChange}
                                            options={countries}
                                            placeholder="Country"
                                            icon={<Globe size={16} />}
                                            error={errors.country}
                                        />
                                    </div>
                                </div>
                            )}

                            <FormInput
                                name="email"
                                type="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="Email Address"
                                icon={<Mail size={16} />}
                                error={errors.email}
                            />

                            <div className="relative group">
                                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                    <Lock size={16} />
                                </div>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    placeholder="Password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    className={`w-full pl-10 pr-10 py-2.5 bg-white border ${errors.password ? 'border-red-500' : 'border-slate-300'} rounded-md text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all shadow-sm`}
                                />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                            {errors.password && <p className="text-[10px] text-red-500 font-medium ml-1 mt-0.5">{errors.password}</p>}

                            {!isLogin && (
                                <div className="relative group">
                                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                        <Lock size={16} />
                                    </div>
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        name="confirmPassword"
                                        placeholder="Confirm Password"
                                        value={formData.confirmPassword}
                                        onChange={handleChange}
                                        className={`w-full pl-10 pr-10 py-2.5 bg-white border ${errors.confirmPassword ? 'border-red-500' : 'border-slate-300'} rounded-md text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all shadow-sm`}
                                    />
                                </div>
                            )}

                            {/* Actions Row - Reduced spacing */}
                            {!isLogin && (
                                <label className="flex items-start gap-2 cursor-pointer group mt-2">
                                    <input type="checkbox" name="agreeToTerms" checked={formData.agreeToTerms} onChange={handleChange}
                                        className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer"
                                    />
                                    <span className={`text-xs ${errors.agreeToTerms ? 'text-red-500' : 'text-slate-500 group-hover:text-slate-700'}`}>
                                        I agree to terms & policy
                                    </span>
                                </label>
                            )}

                            {isLogin && (
                                <div className="flex items-center justify-between text-xs font-medium mt-2 px-1">
                                    <label className="flex items-center gap-2 cursor-pointer group">
                                        <input type="checkbox" className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer" />
                                        <span className="text-slate-500 group-hover:text-slate-700">Remember me</span>
                                    </label>
                                    <button type="button" onClick={() => { setIsForgotPassword(true); setAuthError(''); setSuccessMessage(''); }} className="text-blue-600 hover:text-blue-700">Forgot Password?</button>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={loading}
                                className={`w-full py-2.5 rounded-md text-sm font-semibold text-white shadow-sm transition-all transform hover:-translate-y-0.5 active:translate-y-0 mt-4
                                ${loading ? 'bg-slate-700 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800'}
                            `}
                            >
                                {loading ? "Processing..." : (isLogin ? "Login to Account" : "Create Account")}
                            </button>
                        </form>

                        <div className="relative my-8">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-slate-200"></div>
                            </div>
                            <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-wider text-slate-400">
                                <span className="bg-slate-50 px-3">Or continue with</span>
                            </div>
                        </div>

                        <button onClick={handleGoogleLogin} className="w-full flex items-center justify-center py-2.5 border border-slate-300 rounded-md hover:bg-slate-50 transition-all bg-white shadow-sm group">
                            <div className="flex items-center gap-3">
                                <svg className="w-5 h-5" viewBox="0 0 24 24">
                                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.84z" fill="#FBBC05" />
                                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                </svg>
                                <span className="text-sm font-semibold text-slate-700">Google</span>
                            </div>
                        </button>

                        <div className="mt-8 text-center text-xs font-medium text-slate-500">
                            {isLogin ? (
                                <>
                                    Don't have an account?
                                    <button onClick={() => setIsLogin(false)} className="ml-1 text-blue-600 hover:text-blue-700 hover:underline font-semibold">
                                        Sign Up
                                    </button>
                                </>
                            ) : (
                                <>
                                    Already have an account?
                                    <button onClick={() => setIsLogin(true)} className="ml-1 text-blue-600 hover:text-blue-700 hover:underline font-semibold">
                                        Login
                                    </button>
                                </>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

// Reusable Components
// Reusable Components
// Reusable Components
const FormInput = ({ name, type = "text", value, onChange, placeholder, icon, error, onFocus, onBlur }) => {
    // Determine text color: lighter if date input is empty (to match placeholders), otherwise standard
    const textColor = type === 'date' && !value ? 'text-slate-400' : 'text-slate-900';

    return (
        <div className="relative group">
            {icon && (
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors pointer-events-none">
                    {icon}
                </div>
            )}
            <input
                type={type}
                name={name}
                value={value}
                onChange={onChange}
                onFocus={onFocus}
                onBlur={onBlur}
                placeholder={placeholder}
                className={`w-full ${icon ? 'pl-10' : 'pl-4'} pr-4 py-2.5 bg-white border ${error ? 'border-red-500' : 'border-slate-300'} rounded-md text-sm font-normal ${textColor} placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all shadow-sm ${type === 'date' ? 'uppercase' : ''}`}
            />
            {error && <p className="text-[10px] text-red-500 font-medium ml-1 mt-0.5">{error}</p>}
        </div>
    );
};

const FormSelect = ({ name, value, onChange, options, icon, error, placeholder }) => (
    <div className="relative group h-full">
        {icon && (
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors pointer-events-none">
                {icon}
            </div>
        )}
        <select
            name={name}
            value={value}
            onChange={onChange}
            className={`w-full h-full ${icon ? 'pl-10' : 'pl-4'} pr-8 py-2.5 bg-white border ${error ? 'border-red-500' : 'border-slate-300'} rounded-md text-sm font-normal focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all appearance-none shadow-sm cursor-pointer ${value === "" ? 'text-slate-400' : 'text-slate-900'}`}
        >
            <option value="" disabled hidden>{placeholder || "Select"}</option>
            {options.map((opt) => (
                <option key={opt} value={opt} className="text-slate-900 py-1">{opt}</option>
            ))}
        </select>
        {/* Dropdown Arrow */}
        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 group-hover:text-slate-600 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
        </div>
        {error && <p className="text-[10px] text-red-500 font-medium ml-1 mt-0.5 absolute -bottom-4 left-1 bg-white px-1 z-10 shadow-sm border border-red-100 rounded-md">{error}</p>}
    </div>
);

export default AuthPage;
