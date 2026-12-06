import { useEffect } from "react";
import { useTranslation } from "react-i18next";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "PRE", "CODE"]);
const textOriginals = new WeakMap();

function isInSkippedSubtree(node) {
  const el =
    node instanceof HTMLElement
      ? node
      : node?.parentElement instanceof HTMLElement
      ? node.parentElement
      : null;
  return !!el?.closest('[data-i18n-skip="true"]');
}

function normalizeLanguage(lng) {
  return String(lng || "en").split("-")[0].toLowerCase();
}

function splitWhitespace(value) {
  const text = String(value ?? "");
  const leading = text.match(/^\s*/)?.[0] ?? "";
  const trailing = text.match(/\s*$/)?.[0] ?? "";
  const core = text.slice(leading.length, text.length - trailing.length);
  return { leading, core, trailing };
}

function translateCore(core, langMap, replacements, baseLng) {
  if (!core) return core;
  if (Object.prototype.hasOwnProperty.call(langMap, core)) return langMap[core];
  if (baseLng === "en") return core;

  let out = core;
  for (const [from, to] of replacements) {
    if (!from || !to || from === to) continue;
    if (!out.includes(from)) continue;
    out = out.split(from).join(to);
  }
  return out;
}

function buildTranslatedValue(originalValue, langMap, replacements, baseLng) {
  const { leading, core, trailing } = splitWhitespace(originalValue);
  const translated = translateCore(core, langMap, replacements, baseLng);
  return `${leading}${translated}${trailing}`;
}

function resolveSourceValue(currentValue, existingOriginal, langMap, replacements, baseLng) {
  if (!existingOriginal) return currentValue;
  const translatedExisting = buildTranslatedValue(existingOriginal, langMap, replacements, baseLng);

  if (currentValue !== existingOriginal && currentValue !== translatedExisting) {
    return currentValue;
  }

  return existingOriginal;
}

function translateNodeText(node, langMap, replacements, baseLng) {
  if (!(node instanceof Text)) return;
  if (isInSkippedSubtree(node)) return;
  const parentTag = node.parentElement?.tagName;
  if (parentTag && SKIP_TAGS.has(parentTag)) return;
  
  const trimmed = (node.nodeValue || "").trim();
  
  // NEW: Skip empty strings, pure numbers, and numbers with currency/percentage symbols
  // This prevents the MutationObserver from caching and reverting dynamic data.
  if (!trimmed || /^[\p{Sc}\d.,%\s]+$/u.test(trimmed)) return;

  const currentValue = node.nodeValue || "";
  const existingOriginal = textOriginals.get(node) || "";
  const original = resolveSourceValue(currentValue, existingOriginal, langMap, replacements, baseLng);
  textOriginals.set(node, original);

  const next = buildTranslatedValue(original, langMap, replacements, baseLng);
  if (node.nodeValue !== next) node.nodeValue = next;
}

function translateElementAttributes(el, langMap, replacements, baseLng) {
  if (!(el instanceof HTMLElement)) return;
  if (isInSkippedSubtree(el)) return;
  const attrs = ["placeholder", "title", "aria-label", "alt", "value"];
  attrs.forEach((attr) => {
    const current = el.getAttribute(attr);
    if (!current) return;

    // Skip translating attributes that are just numbers/currency
    const trimmed = current.trim();
    if (/^[\p{Sc}\d.,%\s]+$/u.test(trimmed)) return;

    const key = `i18nOrig${attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase())}`;
    const existingOriginal = el.dataset[key];
    const original = resolveSourceValue(current, existingOriginal || "", langMap, replacements, baseLng);
    el.dataset[key] = original;

    const next = buildTranslatedValue(original, langMap, replacements, baseLng);
    if (current !== next) el.setAttribute(attr, next);
  });
}

function translateTree(root, langMap, replacements, baseLng) {
  if (!root) return;
  if (root.nodeType === Node.TEXT_NODE) {
    translateNodeText(root, langMap, replacements, baseLng);
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE) return;
  if (isInSkippedSubtree(root)) return;
  translateElementAttributes(root, langMap, replacements, baseLng);

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n.nodeType === Node.TEXT_NODE) translateNodeText(n, langMap, replacements, baseLng);
    if (n.nodeType === Node.ELEMENT_NODE) translateElementAttributes(n, langMap, replacements, baseLng);
  }
}

export default function GlobalI18nDomTranslator() {
  const { i18n } = useTranslation();

  useEffect(() => {
    const baseLng = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
    const langMap = i18n.getResourceBundle(baseLng, "translation") || {};
    const replacements = Object.entries(langMap)
      .filter(([k, v]) => typeof k === "string" && typeof v === "string" && k.trim().length > 2 && k !== v)
      .sort((a, b) => b[0].length - a[0].length);

    // Initial pass for current route.
    translateTree(document.body, langMap, replacements, baseLng);

    // Keep translating content rendered later by route transitions or async UI.
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        if (record.type === "characterData" && record.target) {
          translateTree(record.target, langMap, replacements, baseLng);
          return;
        }

        record.addedNodes.forEach((n) => translateTree(n, langMap, replacements, baseLng));
        if (record.type === "attributes" && record.target) {
          translateTree(record.target, langMap, replacements, baseLng);
        }
      });
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "aria-label", "alt", "value"],
    });

    return () => observer.disconnect();
  }, [i18n, i18n.language, i18n.resolvedLanguage]);

  return null;
}
