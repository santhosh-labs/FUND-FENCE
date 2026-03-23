
import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import SignatureComponent from './SignatureComponent';

export default Node.create({
    name: 'signatureBlock',

    group: 'inline',
    inline: true,

    atom: true,

    draggable: true,

    addAttributes() {
        return {
            party: {
                default: 'Party A',
            },
            status: {
                default: 'pending',
            },
            signatoryName: {
                default: '',
            },
            signatureUrl: {
                default: null,
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'signature-block',
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return ['signature-block', mergeAttributes(HTMLAttributes)];
    },

    addNodeView() {
        return ReactNodeViewRenderer(SignatureComponent);
    },
});
