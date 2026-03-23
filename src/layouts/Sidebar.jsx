import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Scale, DollarSign, ScrollText, ShieldCheck, Briefcase, ChevronRight, LogOut, Settings } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../authentication/authSlice';

const Sidebar = ({ isMobileOpen, setIsMobileOpen }) => {
    const dispatch = useDispatch();

    const { user, isAuthenticated } = useSelector((state) => state.auth);

    // Wait until user object is resolved — prevents 1-second nav flash
    const isSupport = isAuthenticated && (user?.email?.toLowerCase() === 'santhosh.pdkvcet@gmail.com' || user?.role === 'support');
    const isUserLoaded = !!user;

    const allMenuItems = [
        { title: 'Dashboard', path: '/dashboard', icon: <Home size={18} /> },
        { title: 'Contracts', path: '/contracts', icon: <ScrollText size={18} /> },
        { title: 'Funds', path: '/funds', icon: <DollarSign size={18} /> },
        { title: 'Milestones', path: '/milestones', icon: <Briefcase size={18} /> },
        { title: 'Disputes', path: '/disputes', icon: <Scale size={18} /> },
        { title: 'Compliance', path: '/compliance', icon: <ShieldCheck size={18} /> },
    ];

    const supportMenuItems = [
        { title: 'Disputes', path: '/disputes', icon: <Scale size={18} /> },
    ];

    // Don't decide menu until user is loaded, so sidebar doesn't flash
    const menuItems = !isUserLoaded ? [] : (isSupport ? supportMenuItems : allMenuItems);

    return (
        <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-300 ease-in-out ${isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
            {/* Brand */}
            <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100">
                <div className="flex items-center">
                    <div className="w-8 h-8 mr-3">
                        <img
                            src="/fund-fence%20logo.png"
                            alt="Logo"
                            className="w-full h-full object-contain"
                            onError={(e) => { e.target.onerror = null; e.target.src = '/logo.svg'; }}
                        />
                    </div>
                    <span className="text-lg font-bold text-slate-900 tracking-tight">Fund Fence</span>
                </div>
                {/* Mobile Close Button */}
                <button
                    onClick={() => setIsMobileOpen(false)}
                    className="md:hidden p-1 text-slate-400 hover:text-slate-600 rounded-md"
                >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                </button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
                <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Main Menu</p>

                {menuItems.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={() => setIsMobileOpen(false)} // Close sidebar on click (mobile)
                        className={({ isActive }) =>
                            `group flex items-center justify-between px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${isActive
                                ? 'bg-slate-50 text-slate-900 shadow-sm border border-slate-100'
                                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                            }`
                        }
                    >
                        <div className="flex items-center gap-3">
                            <span className={`transition-colors ${window.location.pathname === item.path ? 'text-slate-900' : 'text-slate-400 group-hover:text-slate-600'}`}>
                                {item.icon}
                            </span>
                            <span>{item.title}</span>
                        </div>
                        {window.location.pathname === item.path && <ChevronRight size={14} className="text-slate-400" />}
                    </NavLink>
                ))}
            </nav>

            {/* User / Footer */}
            <div className="p-4 border-t border-slate-100 space-y-2">
                <NavLink
                    to="/settings"
                    className={({ isActive }) =>
                        `flex items-center gap-3 w-full px-4 py-2 text-sm font-medium rounded-lg transition-colors ${isActive
                            ? 'bg-slate-50 text-slate-900 border border-slate-100'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                        }`
                    }
                >
                    <Settings size={18} />
                    <span>Settings</span>
                </NavLink>
                <button
                    onClick={() => dispatch(logout())}
                    className="flex items-center gap-3 w-full px-4 py-2 text-sm font-medium text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                >
                    <LogOut size={18} />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
