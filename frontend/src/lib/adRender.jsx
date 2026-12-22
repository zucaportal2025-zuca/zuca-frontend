// frontend/src/lib/adRender.js

const HTML_TAG_RE = /<\/?[a-z][\s\S]*>/i;

export function isHtmlContent(value) {
  if (!value) return false;
  return HTML_TAG_RE.test(value);
}

// Renders HTML safely in preview + dashboard later
export function renderAdDescription(value) {
  if (!value) return null;
  if (isHtmlContent(value)) {
    return (
      <div
        className="ad-html-content"
        dangerouslySetInnerHTML={{ __html: value }}
      />
    );
  }
  return <p className="ad-plain-content">{value}</p>;
}