import sanitizeHtml from 'sanitize-html';

export function sanitizeEmailBody(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'span', 'ol', 'ul', 'li', 'blockquote'],
    allowedAttributes: { p: ['style'], span: ['style'], ol: ['start'] },
    allowedStyles: {
      p: {
        'text-align': [/^(left|center|right|justify)$/],
        'margin-left': [/^(24|48|72|96|120|144)px$/],
      },
      span: { 'font-size': [/^(11|13|16|20|24|32)px$/] },
    },
    nestingLimit: 30,
  });
}

export function escapeEmailHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
