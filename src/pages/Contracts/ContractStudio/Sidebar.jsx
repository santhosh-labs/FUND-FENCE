import React from 'react';
import {
    Bold, Italic, Underline as UnderlineIcon, Strikethrough, AlignLeft, AlignCenter,
    AlignRight, AlignJustify, List, ListOrdered, Heading1, Heading2,
    RemoveFormatting, Palette, User, PenTool
} from 'lucide-react';

const FormatButton = ({ onClick, isActive, icon, title, label }) => (
    <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        title={title}
        className={`w-full flex items-center justify-between p-2 rounded-lg transition-all ${isActive ? 'bg-indigo-500/10 text-indigo-400 font-medium' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
    >
        <span className="flex items-center gap-3 text-sm">
            {icon} {label}
        </span>
    </button>
);

const ToolbarDivider = () => <div className="w-full h-px bg-slate-800 my-2" />;

const Sidebar = ({ editor }) => {
    if (!editor) return <div className="p-4 text-slate-400">Loading editor...</div>;

    const getTextStyle = () => editor.getAttributes('textStyle') || {};
    const currentColor = getTextStyle().color || '#000000';
    const currentFont = getTextStyle().fontFamily || 'Inter';
    const currentSize = getTextStyle().fontSize || '16px';

    const insertSignature = (party) => {
        let hasParty = false;
        editor.state.doc.descendants((node) => {
            if (node.type.name === 'signatureBlock' && node.attrs.party === party) {
                hasParty = true;
            }
        });

        if (hasParty) {
            alert(`${party} signature block already exists in the document.`);
            return;
        }

        editor.chain().focus().insertContent({ type: 'signatureBlock', attrs: { party } }).run();
    };

    return (
        <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-full z-10 shrink-0 select-none">
            <div className="p-4 border-b border-slate-800">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Typography</h3>

                <div className="flex flex-col gap-2 mb-4">
                    <select
                        className="w-full h-9 px-3 text-sm border border-slate-700 rounded-md text-slate-300 bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                        onChange={(e) => editor.chain().focus().setFontFamily(e.target.value).run()}
                        value={currentFont}
                    >
                        <option value="Inter">Inter</option>
                        <option value="Arial">Arial</option>
                        <option value="Georgia">Georgia</option>
                        <option value="Times New Roman">Times New Roman</option>
                        <option value="Verdana">Verdana</option>
                    </select>

                    <div className="flex gap-2">
                        <select
                            className="flex-1 h-9 px-3 text-sm border border-slate-700 rounded-md text-slate-300 bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                            onChange={(e) => editor.chain().focus().setFontSize(e.target.value).run()}
                            value={currentSize}
                        >
                            <option value="12px">12</option>
                            <option value="14px">14</option>
                            <option value="16px">16</option>
                            <option value="18px">18</option>
                            <option value="20px">20</option>
                            <option value="24px">24</option>
                        </select>

                        <label className="relative flex items-center justify-center w-12 h-9 border border-slate-700 rounded-md bg-slate-800 hover:bg-slate-700 cursor-pointer overflow-hidden transition-colors">
                            <Palette size={16} className="text-slate-400 z-10 pointer-events-none" />
                            <input
                                type="color"
                                onInput={event => editor.chain().focus().setColor(event.target.value).run()}
                                value={currentColor}
                                className="absolute inset-[-10px] w-[200%] h-[200%] opacity-0 cursor-pointer"
                            />
                        </label>
                    </div>
                </div>

                <ToolbarDivider />

                <div className="grid grid-cols-2 gap-1 mb-2">
                    <button onClick={() => editor.chain().focus().toggleBold().run()} className={`p-2 flex justify-center rounded-md ${editor.isActive('bold') ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'}`}><Bold size={16} /></button>
                    <button onClick={() => editor.chain().focus().toggleItalic().run()} className={`p-2 flex justify-center rounded-md ${editor.isActive('italic') ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'}`}><Italic size={16} /></button>
                    <button onClick={() => editor.chain().focus().toggleUnderline().run()} className={`p-2 flex justify-center rounded-md ${editor.isActive('underline') ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'}`}><UnderlineIcon size={16} /></button>
                    <button onClick={() => editor.chain().focus().toggleStrike().run()} className={`p-2 flex justify-center rounded-md ${editor.isActive('strike') ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'}`}><Strikethrough size={16} /></button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div>
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Structure</h3>
                    <div className="space-y-1">
                        <FormatButton onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} isActive={editor.isActive('heading', { level: 1 })} icon={<Heading1 size={16} />} title="H1" label="Heading 1" />
                        <FormatButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} isActive={editor.isActive('heading', { level: 2 })} icon={<Heading2 size={16} />} title="H2" label="Heading 2" />
                        <FormatButton onClick={() => editor.chain().focus().toggleBulletList().run()} isActive={editor.isActive('bulletList')} icon={<List size={16} />} title="Bullet" label="Bullet List" />
                        <FormatButton onClick={() => editor.chain().focus().toggleOrderedList().run()} isActive={editor.isActive('orderedList')} icon={<ListOrdered size={16} />} title="Number" label="Numbered List" />
                    </div>
                </div>

                <ToolbarDivider />

                <div>
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Alignment</h3>
                    <div className="grid grid-cols-4 gap-1">
                        <button onClick={() => editor.chain().focus().setTextAlign('left').run()} className={`p-2 flex justify-center rounded-md ${editor.isActive({ textAlign: 'left' }) ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'}`}><AlignLeft size={16} /></button>
                        <button onClick={() => editor.chain().focus().setTextAlign('center').run()} className={`p-2 flex justify-center rounded-md ${editor.isActive({ textAlign: 'center' }) ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'}`}><AlignCenter size={16} /></button>
                        <button onClick={() => editor.chain().focus().setTextAlign('right').run()} className={`p-2 flex justify-center rounded-md ${editor.isActive({ textAlign: 'right' }) ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'}`}><AlignRight size={16} /></button>
                        <button onClick={() => editor.chain().focus().setTextAlign('justify').run()} className={`p-2 flex justify-center rounded-md ${editor.isActive({ textAlign: 'justify' }) ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'}`}><AlignJustify size={16} /></button>
                    </div>
                </div>

                <div className="pt-2">
                    <button onClick={() => editor.chain().focus().unsetAllMarks().run()} className="w-full flex items-center justify-center gap-2 p-2 text-sm text-red-500 hover:bg-red-500/10 rounded-md transition-colors font-medium">
                        <RemoveFormatting size={16} /> Clear Formatting
                    </button>
                </div>
            </div>

            {/* Electronic Signatures Panel */}
            <div className="mt-auto p-4 bg-slate-900 border-t border-slate-800">
                <h3 className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-widest mb-3">
                    <PenTool size={14} /> Official Signatures
                </h3>
                <div className="space-y-2">
                    <button
                        onClick={() => insertSignature('Party A')}
                        className="w-full flex items-center gap-3 p-3 bg-slate-800 border border-slate-700 shadow-sm rounded-lg hover:border-indigo-500/50 hover:bg-slate-800/80 transition-all group"
                    >
                        <div className="p-1.5 bg-indigo-500/10 text-indigo-400 rounded-md group-hover:scale-110 transition-transform">
                            <User size={16} />
                        </div>
                        <div className="text-left leading-tight">
                            <span className="block text-sm font-bold text-slate-200">Add Initiator Sig</span>
                            <span className="block text-[10px] text-slate-500">Insert Party A</span>
                        </div>
                    </button>
                    <button
                        onClick={() => insertSignature('Party B')}
                        className="w-full flex items-center gap-3 p-3 bg-slate-800 border border-slate-700 shadow-sm rounded-lg hover:border-orange-500/50 hover:bg-slate-800/80 transition-all group"
                    >
                        <div className="p-1.5 bg-orange-500/10 text-orange-400 rounded-md group-hover:scale-110 transition-transform">
                            <User size={16} />
                        </div>
                        <div className="text-left leading-tight">
                            <span className="block text-sm font-bold text-slate-200">Add Client Sig</span>
                            <span className="block text-[10px] text-slate-500">Insert Party B</span>
                        </div>
                    </button>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;
