// frontend/src/lib/adRender.jsx
import DOMPurify from "dompurify";

const HTML_TAG_RE = /<\/?[a-z][\s\S]*>/i;

export function isHtmlContent(value) {
  if (!value) return false;
  return HTML_TAG_RE.test(String(value));
}

function cleanAdValue(value) {
  return String(value)
    .replace(/```html/gi, "")
    .replace(/```/g, "")
    .replace(/\\</g, "<")
    .replace(/\\>/g, ">")
    .replace(/\\:/g, ":")
    .replace(/\\@/g, "@")
    .trim();
}

function formatAdText(text) {
  if (!text) return "";
  const trimmed = String(text).trim();
  if (trimmed.includes("\n")) return trimmed;
  const sentences = trimmed.split(/(?<=[.!?])\s+(?=[A-Z"“])/);
  const out = [];
  for (let i = 0; i < sentences.length; i += 2) {
    out.push(sentences.slice(i, i + 2).join(" "));
  }
  return out.join("\n\n");
}

/**
 * Renders an ad description for BOTH admin preview and member dashboard.
 * - Strips fences/escapes
 * - Detects HTML vs plain text
 * - Sanitizes with DOMPurify
 * - Applies the shared `.ad-html-content` / `.ad-plain-content` classes
 */
export function renderAdDescription(value) {
  if (!value) return null;

  const cleaned = cleanAdValue(value);

  if (isHtmlContent(cleaned)) {
    return (
      <div
        className="ad-html-content zd-ad-description"
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(cleaned) }}
      />
    );
  }

  return (
    <div className="ad-plain-content zd-ad-description">
      <p>{formatAdText(cleaned)}</p>
    </div>
  );
}