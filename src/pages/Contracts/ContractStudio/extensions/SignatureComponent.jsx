
import React from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { PenTool, User } from 'lucide-react';

const SignatureComponent = (props) => {
    const { node, updateAttributes, editor } = props;
    const { party, status, signatoryName, signatureUrl } = node.attrs;
    const isEditable = editor.isEditable;

    return (
        <NodeViewWrapper
            className="signature-component my-4 relative inline-flex"
            style={{ width: '45%', minWidth: '280px', marginRight: '5%', boxSizing: 'border-box' }}
            data-drag-handle="true"
            draggable="true"
        >
            <div className={`w-full transition-all relative group
        ${status === 'signed' ? 'pt-8 pb-2' : 'border-2 border-dashed rounded-xl p-4 border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50'}
      `}>
                {/* Placeholder Label */}
                {status !== 'signed' && (
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-1.5 rounded-lg bg-slate-200 text-slate-500">
                            <PenTool size={16} />
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-900 text-sm uppercase tracking-wide">Signature</h4>
                            <p className="text-xs text-slate-500">{party} Placeholder</p>
                        </div>
                    </div>
                )}

                {/* Signature Image and Line */}
                <div className={`w-full relative mb-2 ${status === 'signed' ? 'mt-10' : 'mt-6'}`}>
                    {status === 'signed' && signatureUrl && (
                        <div className="absolute bottom-1 left-0 w-full flex justify-start pointer-events-none">
                            <img src={signatureUrl} alt={`${party} Signature`} className="h-16 object-contain mix-blend-multiply opacity-90" onError={e => e.target.style.display = 'none'} />
                            <div className="absolute top-0 right-0 pt-2 px-2">
                                <span className="text-[10px] text-emerald-600 font-bold border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 rounded uppercase tracking-wider">✓ SIGNED</span>
                            </div>
                        </div>
                    )}
                    <div className="w-full h-px bg-slate-400"></div>
                </div>

                {/* Signatory Details (Always underneath) */}
                <div className="flex justify-between items-start mt-3">
                    <div className="w-full">
                        {isEditable && status !== 'signed' ? (
                            <input
                                type="text"
                                value={signatoryName}
                                onChange={(e) => updateAttributes({ signatoryName: e.target.value })}
                                className="w-full bg-transparent border-none p-0 text-sm font-semibold text-slate-900 placeholder-slate-400 focus:ring-0"
                                placeholder="Signatory Name (Optional)"
                            />
                        ) : (
                            <div className="text-sm font-bold text-slate-900 min-h-[20px] uppercase tracking-wide">{signatoryName || 'Authorized Signatory'}</div>
                        )}
                        <p className="text-xs text-slate-500 mt-0.5">{party} Representative</p>
                    </div>
                </div>

                {/* Tooltip for Editor */}
                {isEditable && (
                    <div className="absolute -top-3 right-4 bg-white px-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest border border-slate-200 rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        Drag to Move
                    </div>
                )}
            </div>
        </NodeViewWrapper>
    );
};

export default SignatureComponent;
