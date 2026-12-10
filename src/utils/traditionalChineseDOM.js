import OpenCC from "opencc-js";

/**
 * Visual-only Traditional Chinese layer: converts rendered Chinese text while
 * leaving JSON, card IDs, image paths, search inputs and source files untouched.
 * Original Japanese fields have selectors excluded from this conversion.
 * Search compatibility is handled separately by localeSearch.js.
 */
const convertToHK = OpenCC.Converter({ from: "cn", to: "hk" });
const cache = new Map();
const MAX_CACHE = 5000;

const SKIP = [
  "script", "style", "noscript", "textarea", "pre", "code",
  "[contenteditable]", "[lang='ja']", "[lang='jp']", "[lang='en']",
  ".ua-card-jp-name", ".ua-modal-name-jp", ".ua-modal-kana",
  ".hp-modal-original-name", ".official-title-line",
  ".vg-modal-subtitle", ".vg-card-number", ".op-card-meta",
  "[data-no-translate]"
].join(",");

function toTraditional(input) {
  if (!/[\u3400-\u9fff]/u.test(input)) return input;
  const prior = cache.get(input);
  if (prior !== undefined) return prior;
  // Protect mixed Chinese/Japanese display fields (e.g. 國家/ドラゴンエンパイア).
  // Kana segments and Japanese-original sections remain untouched.
  const convertSegment = (segment) => /[\u3040-\u30ff]/u.test(segment) ? segment : convertToHK(segment);
  const result = /[\u3040-\u30ff]/u.test(input)
    ? (/[\/／]/u.test(input) ? input.split(/([\/／])/u).map(convertSegment).join("") : input)
    : convertToHK(input);
  if (cache.size >= MAX_CACHE) cache.clear();
  cache.set(input, result);
  return result;
}

function eligible(element) {
  return !!(
    element &&
    element.closest(".app-shell, .vg-modal") &&
    !element.closest(SKIP)
  );
}

function convertTextNode(node) {
  if (!node || node.nodeType !== Node.TEXT_NODE || !eligible(node.parentElement)) return;
  const next = toTraditional(node.nodeValue || "");
  if (next !== node.nodeValue) node.nodeValue = next;
}

function scan(node) {
  if (!node) return;
  if (node.nodeType === Node.TEXT_NODE) { convertTextNode(node); return; }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  if (node.matches?.(SKIP)) return;
  if (eligible(node)) {
    for (const attribute of ["placeholder", "aria-label", "title"]) {
      const original = node.getAttribute?.(attribute);
      if (original) {
        const translated = toTraditional(original);
        if (translated !== original) node.setAttribute(attribute, translated);
      }
    }
  }
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let current;
  while ((current = walker.nextNode())) convertTextNode(current);
  const elements = node.querySelectorAll?.("[placeholder],[aria-label],[title]") || [];
  for (const child of elements) {
    if (!eligible(child)) continue;
    for (const name of ["placeholder", "aria-label", "title"]) {
      const old = child.getAttribute(name);
      if (old) {
        const next = toTraditional(old);
        if (next !== old) child.setAttribute(name, next);
      }
    }
  }
}

let scheduled = false;
const changed = new Set();

function flush() {
  scheduled = false;
  for (const node of changed) scan(node);
  changed.clear();
}

if (typeof document !== "undefined") {
  // Vite/React client-side app. The root already exists in index.html.
  const root = document.body;
  if (root) {
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "characterData") changed.add(record.target);
        else if (record.type === "childList") {
          for (const node of record.addedNodes) changed.add(node);
        }
      }
      if (changed.size && !scheduled) {
        scheduled = true;
        queueMicrotask(flush);
      }
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true });
    scan(root);
  }
}
