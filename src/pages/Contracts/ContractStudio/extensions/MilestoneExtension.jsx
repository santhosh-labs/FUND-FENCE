
import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import MilestoneComponent from './MilestoneComponent';

export default Node.create({
    name: 'milestoneTable',

    group: 'block',

    atom: true,

    addAttributes() {
        return {
            rows: {
                default: [
                    {
                        id: '1',
                        title: 'Initial Deposit',
                        description: 'Payment upon signing',
                        amount: 0,
                        dueDate: '',
                    },
                ],
            },
            currency: {
                default: 'USD',
            },
            totalAmount: {
                default: 0,
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'milestone-table',
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return ['milestone-table', mergeAttributes(HTMLAttributes)];
    },

    addNodeView() {
        return ReactNodeViewRenderer(MilestoneComponent);
    },
});
