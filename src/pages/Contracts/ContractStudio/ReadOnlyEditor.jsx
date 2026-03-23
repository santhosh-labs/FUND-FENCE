import React, { useState, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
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

const ReadOnlyEditor = ({ content, title }) => {
    const editor = useEditor({
        editable: false,
        extensions: [
            StarterKit,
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
        editorProps: {
            attributes: {
                class: 'prose prose-slate max-w-none focus:outline-none p-0',
            },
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
            let styleEl = document.getElementById('readonly-pagination-styles');
            if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = 'readonly-pagination-styles';
                document.head.appendChild(styleEl);
            }

            styleEl.innerHTML = '';
            const editorNode = document.querySelector('.ProseMirror');
            if (!editorNode) return;

            const children = Array.from(editorNode.children);
            const PAGE_HEIGHT = 1056;
            const PAGE_GAP = isExporting ? 0 : 32;
            const HEADER_HEIGHT = 210;
            const FOOTER_HEIGHT = 200;

            let accumulatedMargin = 0;
            let currentPg = 0;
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
                        styles += `#contract-content .ProseMirror > *:nth-child(${i + 1}) { margin-top: ${pushAmount}px !important; }\n`;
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

        setTimeout(paginate, 100);
        window.addEventListener('resize', paginate);
        return () => {
            window.removeEventListener('resize', paginate);
            document.getElementById('readonly-pagination-styles')?.remove();
        };
    }, [editor, totalPages, isExporting]);

    if (!editor) {
        return null;
    }

    return (
        <div className="flex flex-col w-full items-center bg-transparent">
            {/* Virtual Paginated Paper */}
            <div
                id="contract-content"
                className={`w-[816px] relative mx-auto ${isExporting ? 'mt-0' : 'mt-4 shadow-2xl'}`}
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

export default ReadOnlyEditor;
