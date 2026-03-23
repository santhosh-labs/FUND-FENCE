import React, { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';

// Local Extensions
import { TextStyle } from './extensions/TextStyle';
import { Color } from './extensions/Color';
import { FontFamily } from './extensions/FontFamily';
import { FontSize } from './extensions/FontSize';
import SignatureExtension from './extensions/SignatureExtension';

// Styles
import './Editor.css';

const Editor = ({ content, onChange, onEditorReady, title }) => {

    const editor = useEditor({
        extensions: [
            StarterKit,
            Placeholder.configure({
                placeholder: 'Start typing your contract here...',
            }),
            TaskList,
            TaskItem.configure({
                nested: true,
            }),
            Underline,
            TextAlign.configure({
                types: ['heading', 'paragraph'],
            }),
            TextStyle,
            Color,
            FontFamily,
            FontSize,
            SignatureExtension,
        ],
        content: content,
        onUpdate: ({ editor }) => {
            onChange(editor.getJSON());
            // Fire a custom event to trigger pagination logic
            window.dispatchEvent(new Event('editor-update'));
        },
    });

    const [totalPages, setTotalPages] = useState(1);
    const [isExporting, setIsExporting] = useState(false);

    useEffect(() => {
        const handleExportStart = () => { setIsExporting(true); };
        const handleExportEnd = () => { setIsExporting(false); };
        window.addEventListener('export-pdf-start', handleExportStart);
        window.addEventListener('export-pdf-end', handleExportEnd);
        return () => {
            window.removeEventListener('export-pdf-start', handleExportStart);
            window.removeEventListener('export-pdf-end', handleExportEnd);
        };
    }, []);

    useEffect(() => {
        if (!editor) return;

        const paginate = () => {
            let styleEl = document.getElementById('pagination-styles');
            if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = 'pagination-styles';
                document.head.appendChild(styleEl);
            }
            styleEl.innerHTML = '';

            const editorNode = document.querySelector('.ProseMirror');
            if (!editorNode) return;

            const children = Array.from(editorNode.children);
            const PAGE_HEIGHT = 1056;
            const PAGE_GAP = isExporting ? 0 : 32;
            const HEADER_HEIGHT = 210; // Start of text area
            const FOOTER_HEIGHT = 200; // Space reserved at bottom of page

            let accumulatedMargin = 0;
            let currentPg = 0; // 0-indexed mapping
            let styles = '';

            for (let i = 0; i < children.length; i++) {
                let child = children[i];
                let naturalOffsetTop = child.offsetTop;
                let absoluteTop = naturalOffsetTop + accumulatedMargin + HEADER_HEIGHT;
                let absoluteBottom = absoluteTop + child.offsetHeight;

                let pageBottomBoundary = (currentPg * (PAGE_HEIGHT + PAGE_GAP)) + PAGE_HEIGHT - FOOTER_HEIGHT;

                if (absoluteBottom > pageBottomBoundary) {
                    currentPg++;
                    let nextPageTopBoundary = (currentPg * (PAGE_HEIGHT + PAGE_GAP)) + HEADER_HEIGHT;
                    let pushAmount = nextPageTopBoundary - absoluteTop;

                    if (pushAmount > 0) {
                        styles += `#contract-paper-wrapper .ProseMirror > *:nth-child(${i + 1}) { margin-top: ${pushAmount}px !important; }\n`;
                        accumulatedMargin += pushAmount;
                        absoluteTop += pushAmount;
                        absoluteBottom += pushAmount;
                    }
                }
            }
            styleEl.innerHTML = styles;

            const newTotalPages = Math.max(1, currentPg + 1);
            if (newTotalPages !== totalPages) {
                setTotalPages(newTotalPages);
            }
        };

        // Run immediately after render
        setTimeout(paginate, 100);

        // Listen for standard updates from Tiptap and window resize
        const handleUpdate = () => paginate();
        window.addEventListener('editor-update', handleUpdate);
        window.addEventListener('resize', handleUpdate);

        return () => {
            window.removeEventListener('editor-update', handleUpdate);
            window.removeEventListener('resize', handleUpdate);
            document.getElementById('pagination-styles')?.remove();
        };
    }, [editor, totalPages, isExporting]);

    useEffect(() => {
        if (editor && onEditorReady) {
            onEditorReady(editor);
        }
    }, [editor, onEditorReady]);

    if (!editor) {
        return <div>Loading editor...</div>;
    }

    const getTextStyle = () => editor.getAttributes('textStyle') || {};
    const currentColor = getTextStyle().color || '#000000';
    const currentFont = getTextStyle().fontFamily || 'Inter';
    const currentSize = getTextStyle().fontSize || '16px';

    return (
        <div className="flex flex-col w-full items-center bg-slate-100 pb-16 min-h-screen">
            {/* Virtual Paginated Paper */}
            <div
                id="contract-paper-wrapper"
                className={`w-[816px] relative mx-auto ${isExporting ? 'mt-0' : 'mt-8 shadow-2xl'}`}
                style={{ height: `${totalPages * 1056 + (totalPages - 1) * (isExporting ? 0 : 32)}px` }}
            >
                {/* Pages Backgrounds & Headers */}
                {Array.from({ length: totalPages }).map((_, index) => (
                    <div
                        key={index}
                        className={`absolute left-0 right-0 bg-white border-slate-200 pointer-events-none ${isExporting ? '' : 'border'}`}
                        style={{
                            top: `${index * (1056 + (isExporting ? 0 : 32))}px`,
                            height: '1056px',
                            backgroundImage: 'url("/FUND FENCE PDF DESIGN BG.jpg")',
                            backgroundSize: '100% 100%',
                            backgroundRepeat: 'no-repeat',
                        }}
                    >
                    </div>
                ))}

                {/* Editor Content Area */}
                <div
                    className="absolute inset-0 z-10 px-[60px]"
                    style={{
                        paddingTop: '210px',
                    }}
                >
                    <EditorContent editor={editor} />
                </div>
            </div>
        </div>
    );
};

export default Editor;
