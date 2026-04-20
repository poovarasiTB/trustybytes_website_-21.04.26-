export function serializeLexical(content: any): string {
    if (!content) return '';

    // Native Payload Lexical format: { root: { children: [...] } }
    if (content.root?.children) {
        return serializeNodes(content.root.children);
    }

    // Raw array produced by convertHTMLToLexical in fix-complete-content.ts
    if (Array.isArray(content)) {
        return serializeNodes(content);
    }

    return '';
}

function serializeNodes(nodes: any[]): string {
    if (!Array.isArray(nodes)) return '';
    return nodes
        .map((node) => {
            if (node.type === 'paragraph') {
                return `<p>${serializeNodes(node.children)}</p>`;
            }
            if (node.type === 'heading') {
                const Tag = node.tag || 'h2';
                return `<${Tag}>${serializeNodes(node.children)}</${Tag}>`;
            }
            // Native Lexical list format
            if (node.type === 'list') {
                const Tag = node.listType === 'bullet' ? 'ul' : 'ol';
                return `<${Tag}>${serializeNodes(node.children)}</${Tag}>`;
            }
            // Import script list format (type: 'ul' | 'ol')
            if (node.type === 'ul') {
                return `<ul>${serializeNodes(node.children)}</ul>`;
            }
            if (node.type === 'ol') {
                return `<ol>${serializeNodes(node.children)}</ol>`;
            }
            if (node.type === 'listitem') {
                return `<li>${serializeNodes(node.children)}</li>`;
            }
            if (node.type === 'text') {
                let text = node.text ?? '';
                if (node.format & 1) text = `<strong>${text}</strong>`;
                if (node.format & 2) text = `<em>${text}</em>`;
                return text;
            }
            if (node.type === 'link') {
                const url = node.fields?.url ?? node.url ?? '#';
                return `<a href="${url}">${serializeNodes(node.children)}</a>`;
            }
            return '';
        })
        .join('');
}
