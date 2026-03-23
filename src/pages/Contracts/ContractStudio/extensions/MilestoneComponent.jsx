
import React, { useState } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { Plus, Trash2, DollarSign, Calendar } from 'lucide-react';

const MilestoneComponent = (props) => {
    const { node, updateAttributes } = props;
    const { rows = [], currency } = node.attrs;

    const [expandedRow, setExpandedRow] = useState(null);

    // Helper to calculate total
    const calculateTotal = (currentRows) => {
        return currentRows.reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
    };

    const updateRows = (newRows) => {
        // Determine if we really need to update to avoid loops (though calling updateAttributes with same value is usually safe in Tiptap, better be explicit)
        // Actually, we are responding to user input here, so we SHOULD update.
        updateAttributes({
            rows: newRows,
            totalAmount: calculateTotal(newRows)
        });
    };

    const addRow = () => {
        const newRow = {
            id: Date.now().toString(),
            title: '',
            description: '',
            amount: '',
            dueDate: '',
            gracePeriod: '0',
            lateFee: '0',
            penaltyType: 'percentage', // 'flat' or 'percentage'
            autoDeduct: false
        };
        updateRows([...rows, newRow]);
    };

    const removeRow = (id) => {
        if (rows.length > 1) {
            updateRows(rows.filter((row) => row.id !== id));
        }
    };

    const updateRow = (id, field, value) => {
        const newRows = rows.map((row) => (row.id === id ? { ...row, [field]: value } : row));
        updateRows(newRows);
    };

    const toggleExpand = (id) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    return (
        <NodeViewWrapper className="milestone-component my-6">
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm select-none">
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center">
                    <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide">Milestone Schedule & Penalties</h3>
                    <span className="text-xs text-slate-500 font-medium">Total: {currency} {node.attrs.totalAmount?.toFixed(2) || '0.00'}</span>
                </div>
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                        <tr>
                            <th className="px-4 py-3 w-1/4">Milestone</th>
                            <th className="px-4 py-3 w-1/3">Deliverable</th>
                            <th className="px-4 py-3 w-32">Due Date</th>
                            <th className="px-4 py-3 w-32">Amount ({currency})</th>
                            <th className="px-4 py-3 w-16"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {rows.map((row) => (
                            <React.Fragment key={row.id}>
                                <tr className="group hover:bg-slate-50 transition-colors">
                                    <td className="px-4 py-2">
                                        <input
                                            type="text"
                                            value={row.title}
                                            onChange={(e) => updateRow(row.id, 'title', e.target.value)}
                                            placeholder="Milestone Title"
                                            className="w-full bg-transparent border-none focus:ring-0 font-medium text-slate-900 placeholder-slate-400"
                                        />
                                    </td>
                                    <td className="px-4 py-2">
                                        <input
                                            type="text"
                                            value={row.description}
                                            onChange={(e) => updateRow(row.id, 'description', e.target.value)}
                                            placeholder="Description..."
                                            className="w-full bg-transparent border-none focus:ring-0 text-slate-600 placeholder-slate-300"
                                        />
                                    </td>
                                    <td className="px-4 py-2 relative">
                                        <Calendar size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        <input
                                            type="date"
                                            value={row.dueDate}
                                            onChange={(e) => updateRow(row.id, 'dueDate', e.target.value)}
                                            className="w-full bg-transparent border-none focus:ring-0 pl-6 text-slate-600 appearance-none"
                                        />
                                    </td>
                                    <td className="px-4 py-2 relative">
                                        <DollarSign size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        <input
                                            type="number"
                                            value={row.amount}
                                            onChange={(e) => updateRow(row.id, 'amount', e.target.value)}
                                            placeholder="0.00"
                                            className="w-full bg-transparent border-none focus:ring-0 pl-6 font-bold text-slate-900 text-right"
                                        />
                                    </td>
                                    <td className="px-4 py-2 text-right flex items-center justify-end gap-1">
                                        <button
                                            onClick={() => toggleExpand(row.id)}
                                            className={`p-1.5 rounded transition-colors ${expandedRow === row.id ? 'bg-slate-200 text-slate-800' : 'text-slate-300 hover:text-slate-500 hover:bg-slate-100'}`}
                                            title="Penalty Settings"
                                        >
                                            <span className="text-xs font-bold leading-none">⚙</span>
                                        </button>
                                        <button
                                            onClick={() => removeRow(row.id)}
                                            className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                            title="Remove Row"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                                {expandedRow === row.id && (
                                    <tr className="bg-slate-50/50 animate-fade-in">
                                        <td colSpan="5" className="px-4 py-4 border-b border-slate-100">
                                            <div className="grid grid-cols-4 gap-4 text-xs">
                                                <div>
                                                    <label className="block text-slate-400 font-bold uppercase mb-1">Grace Period (Days)</label>
                                                    <input
                                                        type="number"
                                                        value={row.gracePeriod}
                                                        onChange={(e) => updateRow(row.id, 'gracePeriod', e.target.value)}
                                                        className="w-full p-2 bg-white border border-slate-200 rounded focus:border-slate-400 outline-none transition-colors"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-slate-400 font-bold uppercase mb-1">Late Fee Amount</label>
                                                    <input
                                                        type="number"
                                                        value={row.lateFee}
                                                        onChange={(e) => updateRow(row.id, 'lateFee', e.target.value)}
                                                        className="w-full p-2 bg-white border border-slate-200 rounded focus:border-slate-400 outline-none transition-colors"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-slate-400 font-bold uppercase mb-1">Penalty Type</label>
                                                    <div className="relative">
                                                        <select
                                                            value={row.penaltyType}
                                                            onChange={(e) => updateRow(row.id, 'penaltyType', e.target.value)}
                                                            className="w-full p-2 bg-white border border-slate-200 rounded focus:border-slate-400 outline-none transition-colors appearance-none"
                                                        >
                                                            <option value="percentage">% Percentage</option>
                                                            <option value="flat">Flat Amount</option>
                                                        </select>
                                                    </div>
                                                </div>
                                                <div className="flex items-center pt-5">
                                                    <label className="flex items-center gap-2 cursor-pointer select-none">
                                                        <input
                                                            type="checkbox"
                                                            checked={row.autoDeduct}
                                                            onChange={(e) => updateRow(row.id, 'autoDeduct', e.target.checked)}
                                                            className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 bg-white"
                                                        />
                                                        <span className="font-medium text-slate-600">Auto-deduct from Payout</span>
                                                    </label>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </React.Fragment>
                        ))}
                    </tbody>
                </table>
                <div className="p-2 bg-slate-50 border-t border-slate-200">
                    <button
                        onClick={addRow}
                        className="w-full py-2 text-center text-sm font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors flex justify-center items-center gap-2"
                    >
                        <Plus size={16} /> Add Milestone
                    </button>
                </div>
            </div>
        </NodeViewWrapper>
    );
};

export default MilestoneComponent;
