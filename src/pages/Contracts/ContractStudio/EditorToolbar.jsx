
import React, { useState, useEffect } from 'react';
import {
    Bold, Italic, Underline as UnderlineIcon, Strikethrough, AlignLeft, AlignCenter,
    AlignRight, AlignJustify, Type, Palette, List, ListOrdered, Heading1, Heading2,
    Heading3, Monitor, RemoveFormatting, Minus, Plus
} from 'lucide-react';

const ToolbarButton = ({ onClick, isActive, icon, title, disabled }) => (
    <button
        type="button"
        onMouseDown={(e) => e.preventDefault()} // Prevent button from stealing focus
        onClick={onClick}
        disabled={disabled}
        title={title}
        className={`p-1.5 rounded-md transition-all flex items-center justify-center
            ${disabled ? 'opacity-50 cursor-not-allowed text-slate-300' : ''}
            ${isActive ? 'bg-indigo-50 text-indigo-600 shadow-sm' : 'text-slate-600 hover:bg-slate-100'}
        `}
    >
        {icon}
    </button>
);

const ToolbarDivider = () => <div className="w-px h-6 bg-slate-200 mx-1 self-center" />;

const EditorToolbar = ({ editor }) => {
    // Force re-render on editor updates
    const [, forceUpdate] = React.useReducer(x => x + 1, 0);

    useEffect(() => {
        if (!editor) return;

        const handleUpdate = () => {
            forceUpdate();
        };

        editor.on('transaction', handleUpdate);
        editor.on('selectionUpdate', handleUpdate);

        return () => {
            editor.off('transaction', handleUpdate);
            editor.off('selectionUpdate', handleUpdate);
        };
    }, [editor]);

    if (!editor) return null;

    const currentColor = editor.getAttributes('textStyle')?.color || '#000000';
    const currentFont = editor.getAttributes('textStyle')?.fontFamily || 'Inter';
    const currentSize = editor.getAttributes('textStyle')?.fontSize || '16px';

    return (
        <div className="w-full bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-1 flex-wrap shadow-sm z-30 sticky top-0">

            {/* Font Family */}
            <div className="flex items-center gap-1">
                <select
                    className="h-8 text-sm border-slate-200 rounded-md text-slate-600 focus:ring-2 focus:ring-indigo-500 focus:border-transparent mr-1 cursor-pointer w-32"
                    onChange={(e) => {
                        editor.chain().focus().setFontFamily(e.target.value).run();
                    }}
                    value={currentFont}
                    style={{ fontFamily: currentFont }}
                >
                    <option value="Inter">Inter</option>
                    <option value="Arial">Arial</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Times New Roman">Times New Roman</option>
                    <option value="Courier New">Courier New</option>
                    <option value="Verdana">Verdana</option>
                    <option value="Comic Sans MS">Comic Sans MS</option>
                </select>

                {/* Font Size */}
                <select
                    className="h-8 text-sm border-slate-200 rounded-md text-slate-600 focus:ring-2 focus:ring-indigo-500 focus:border-transparent mr-1 cursor-pointer w-20"
                    onChange={(e) => {
                        editor.chain().focus().setFontSize(e.target.value).run();
                    }}
                    value={currentSize}
                >
                    <option value="12px">12px</option>
                    <option value="14px">14px</option>
                    <option value="16px">16px</option>
                    <option value="18px">18px</option>
                    <option value="20px">20px</option>
                    <option value="24px">24px</option>
                    <option value="30px">30px</option>
                    <option value="32px">32px</option>
                    <option value="36px">36px</option>
                    <option value="48px">48px</option>
                    <option value="60px">60px</option>
                    <option value="72px">72px</option>
                </select>

                {/* Color Picker */}
                <div className="relative group flex items-center justify-center cursor-pointer hover:bg-slate-100 p-1 rounded-md" title="Text Color">
                    <div className="flex flex-col items-center pointer-events-none">
                        <Palette size={16} className="text-slate-600" />
                        <div className="h-1 w-4 rounded-full mt-0.5 border border-slate-200" style={{ backgroundColor: currentColor }}></div>
                    </div>
                    <input
                        type="color"
                        onInput={event => editor.chain().focus().setColor(event.target.value).run()}
                        value={currentColor}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                </div>
            </div>

            <ToolbarDivider />

            {/* Formatting */}
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleBold().run()}
                isActive={editor.isActive('bold')}
                icon={<Bold size={16} />}
                title="Bold (Ctrl+B)"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleItalic().run()}
                isActive={editor.isActive('italic')}
                icon={<Italic size={16} />}
                title="Italic (Ctrl+I)"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                isActive={editor.isActive('underline')}
                icon={<UnderlineIcon size={16} />}
                title="Underline (Ctrl+U)"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleStrike().run()}
                isActive={editor.isActive('strike')}
                icon={<Strikethrough size={16} />}
                title="Strikethrough"
            />

            {/* Clear Formatting */}
            <ToolbarButton
                onClick={() => editor.chain().focus().unsetAllMarks().run()}
                icon={<RemoveFormatting size={16} />}
                title="Clear Formatting"
            />

            <ToolbarDivider />

            {/* Alignment */}
            <ToolbarButton
                onClick={() => editor.chain().focus().setTextAlign('left').run()}
                isActive={editor.isActive({ textAlign: 'left' })}
                icon={<AlignLeft size={16} />}
                title="Align Left"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().setTextAlign('center').run()}
                isActive={editor.isActive({ textAlign: 'center' })}
                icon={<AlignCenter size={16} />}
                title="Align Center"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().setTextAlign('right').run()}
                isActive={editor.isActive({ textAlign: 'right' })}
                icon={<AlignRight size={16} />}
                title="Align Right"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().setTextAlign('justify').run()}
                isActive={editor.isActive({ textAlign: 'justify' })}
                icon={<AlignJustify size={16} />}
                title="Justify"
            />

            <ToolbarDivider />

            {/* Headings */}
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                isActive={editor.isActive('heading', { level: 1 })}
                icon={<Heading1 size={16} />}
                title="Heading 1"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                isActive={editor.isActive('heading', { level: 2 })}
                icon={<Heading2 size={16} />}
                title="Heading 2"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                isActive={editor.isActive('heading', { level: 3 })}
                icon={<Heading3 size={16} />}
                title="Heading 3"
            />

            <ToolbarDivider />

            {/* Lists */}
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                isActive={editor.isActive('bulletList')}
                icon={<List size={16} />}
                title="Bullet List"
            />
            <ToolbarButton
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                isActive={editor.isActive('orderedList')}
                icon={<ListOrdered size={16} />}
                title="Ordered List"
            />

        </div>
    );
};

export default EditorToolbar;
