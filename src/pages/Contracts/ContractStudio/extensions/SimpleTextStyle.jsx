
import { Mark, mergeAttributes } from '@tiptap/core';

export const SimpleTextStyle = Mark.create({
    name: 'textStyle',

    addOptions() {
        return {
            HTMLAttributes: {},
        }
    },

    addAttributes() {
        return {
            color: {
                default: null,
                parseHTML: element => element.style.color?.replace(/['"]+/g, ''),
                renderHTML: attributes => {
                    if (!attributes.color) { return {} }
                    // Store as data attribute temporarily to avoid object merge collisions on 'style' key
                    return { 'data-color': attributes.color }
                },
            },
            fontFamily: {
                default: null,
                parseHTML: element => element.style.fontFamily?.replace(/['"]+/g, ''),
                renderHTML: attributes => {
                    if (!attributes.fontFamily) { return {} }
                    return { 'data-font-family': attributes.fontFamily }
                },
            },
            fontSize: {
                default: null,
                parseHTML: element => element.style.fontSize,
                renderHTML: attributes => {
                    if (!attributes.fontSize) { return {} }
                    return { 'data-font-size': attributes.fontSize }
                },
            },
        }
    },

    parseHTML() {
        return [
            {
                tag: 'span',
                getAttrs: element => {
                    const hasStyles = element.hasAttribute('style');
                    if (!hasStyles) return false;
                    return {};
                },
            },
        ]
    },

    renderHTML({ HTMLAttributes }) {
        // Extract our temporary data attributes
        const {
            'data-color': color,
            'data-font-family': fontFamily,
            'data-font-size': fontSize,
            style, // Capture any existing style
            ...rest
        } = HTMLAttributes;

        const styles = [];
        if (style) styles.push(style);
        if (color) styles.push(`color: ${color}`);
        if (fontFamily) styles.push(`font-family: ${fontFamily}`);
        if (fontSize) styles.push(`font-size: ${fontSize}`);

        const newStyle = styles.join('; ');

        const newAttributes = { ...rest };
        if (newStyle) {
            newAttributes.style = newStyle;
        }

        return ['span', mergeAttributes(this.options.HTMLAttributes, newAttributes), 0]
    },

    addCommands() {
        return {
            setColor: (color) => ({ chain }) => {
                return chain().setMark('textStyle', { color }).run();
            },
            setFontFamily: (fontFamily) => ({ chain }) => {
                return chain().setMark('textStyle', { fontFamily }).run();
            },
            setFontSize: (fontSize) => ({ chain }) => {
                return chain().setMark('textStyle', { fontSize }).run();
            },
            unsetColor: () => ({ chain }) => {
                return chain().setMark('textStyle', { color: null }).run();
            },
        }
    }
});

export default SimpleTextStyle;
