import type { Extension } from "@codemirror/state";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { sql } from "@codemirror/lang-sql";
import { xml } from "@codemirror/lang-xml";
import { yaml } from "@codemirror/lang-yaml";

export interface DetectedLanguage {
  id: string;
  label: string;
  extension: Extension | null;
}

export function detectEditorLanguage(filename: string): DetectedLanguage {
  const base = filename.split(/[\\/]/).pop()?.toLowerCase() ?? "";
  const dotIdx = base.lastIndexOf(".");
  const ext = dotIdx >= 0 ? base.slice(dotIdx + 1) : "";

  switch (ext) {
    case "json":
    case "jsonc":
      return { id: "json", label: "JSON", extension: json() };
    case "js":
    case "mjs":
    case "cjs":
      return { id: "javascript", label: "JavaScript", extension: javascript() };
    case "jsx":
      return { id: "jsx", label: "JSX", extension: javascript({ jsx: true }) };
    case "ts":
    case "mts":
    case "cts":
      return {
        id: "typescript",
        label: "TypeScript",
        extension: javascript({ typescript: true }),
      };
    case "tsx":
      return {
        id: "tsx",
        label: "TSX",
        extension: javascript({ jsx: true, typescript: true }),
      };
    case "html":
    case "htm":
      return { id: "html", label: "HTML", extension: html() };
    case "css":
    case "scss":
    case "less":
      return { id: "css", label: "CSS", extension: css() };
    case "xml":
    case "svg":
    case "plist":
    case "xaml":
      return { id: "xml", label: "XML", extension: xml() };
    case "yml":
    case "yaml":
      return { id: "yaml", label: "YAML", extension: yaml() };
    case "md":
    case "markdown":
      return { id: "markdown", label: "Markdown", extension: markdown() };
    case "sql":
      return { id: "sql", label: "SQL", extension: sql() };
    case "py":
    case "pyw":
      return { id: "python", label: "Python", extension: python() };
    case "rs":
      return { id: "rust", label: "Rust", extension: rust() };
    default:
      return { id: "text", label: "Plain Text", extension: null };
  }
}
