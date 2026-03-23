import React from 'react';
import { Bell, Search, Menu, HelpCircle, ChevronDown } from 'lucide-react';
import { useSelector } from 'react-redux';

const Header = ({ toggleSidebar }) => {
    const { user } = useSelector(state => state.auth);

    return (
        <header className="sticky top-0 z-40 bg-white border-b border-slate-200 h-16 flex items-center justify-between px-6 md:px-8 shadow-sm">
            <div className="flex items-center gap-4">
                <button
                    onClick={toggleSidebar}
                    className="md:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                    <Menu size={24} />
                </button>

                {/* Search Bar */}
                <div className="relative hidden md:block">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                        type="text"
                        placeholder="Search by contract, user, or ID..."
                        className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-slate-200 outline-none w-80 transition-all"
                    />
                </div>
            </div>

            <div className="flex items-center gap-6">
                <div className="flex items-center gap-4">
                    <button className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors" title="Help & Support">
                        <HelpCircle size={20} />
                    </button>
                    <button className="relative p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors">
                        <Bell size={20} />
                        <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
                    </button>
                </div>

                <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>

                <div className="flex items-center gap-3 cursor-pointer hover:bg-slate-50 p-2 rounded-lg transition-colors border border-transparent hover:border-slate-100">
                    <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-semibold shadow-sm">
                        {user?.displayName?.[0].toUpperCase() || user?.email?.[0].toUpperCase() || 'U'}
                    </div>
                    <div className="hidden sm:block text-left">
                        <p className="text-sm font-semibold text-slate-900 leading-none">{user?.displayName || 'User'}</p>
                        <p className="text-xs text-slate-500 mt-1 capitalize">{user?.role || 'Verified Member'}</p>
                    </div>
                    <ChevronDown size={14} className="text-slate-400 hidden sm:block" />
                </div>
            </div>
        </header>
    );
};

export default Header;
