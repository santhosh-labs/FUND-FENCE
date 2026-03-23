
import { Mark, mergeAttributes, getMarkAttributes } from '@tiptap/core';

export const TextStyle = Mark.create({
    name: 'textStyle',

    addOptions() {
        return {
            HTMLAttributes: {},
        };
    },

    parseHTML() {
        return [
            {
                tag: 'span',
                getAttrs: element => {
                    const hasStyles = element.hasAttribute('style');

                    if (!hasStyles) {
                        return false;
                    }

                    return {};
                },
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
    },

    addCommands() {
        return {
            removeEmptyTextStyle: () => ({ state, commands }) => {
                const attributes = getMarkAttributes(state, this.name);
                // const hasStyles = Object.entries(attributes).some(([, value]) => !!value);
                // Simplified check, rely on whether mark exists
                // If we are trying to remove empty, we unset if only textStyle exists with no other styles?
                // Actually, let's keep it simple: just unsets the mark if commands.unsetMark is called.
                // It's mainly used by other extensions to clean up.

                // Proper check:
                const hasStyles = Object.keys(attributes).length > 0;

                if (hasStyles) {
                    return true;
                }

                return commands.unsetMark(this.name);
            },
        };
    },
});
