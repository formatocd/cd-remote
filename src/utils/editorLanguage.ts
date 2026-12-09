import type { Extension } from "@codemirror/state";
import { StreamLanguage } from "@codemirror/language";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { php } from "@codemirror/lang-php";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { sql } from "@codemirror/lang-sql";
import { xml } from "@codemirror/lang-xml";
import { yaml } from "@codemirror/lang-yaml";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { nginx } from "@codemirror/legacy-modes/mode/nginx";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { diff } from "@codemirror/legacy-modes/mode/diff";
import { go } from "@codemirror/legacy-modes/mode/go";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { c, cpp, java, csharp } from "@codemirror/legacy-modes/mode/clike";

export interface EditorLanguageOption {
  id: string;
  label: string;
  createExtension: () => Extension | null;
}

export const EDITOR_LANGUAGE_OPTIONS: EditorLanguageOption[] = [
  { id: "text", label: "Plain Text", createExtension: () => null },
  { id: "shell", label: "Shell / Bash", createExtension: () => StreamLanguage.define(shell) },
  { id: "ini", label: "INI / Conf / Env", createExtension: () => StreamLanguage.define(properties) },
  { id: "nginx", label: "Nginx", createExtension: () => StreamLanguage.define(nginx) },
  { id: "toml", label: "TOML", createExtension: () => StreamLanguage.define(toml) },
  { id: "dockerfile", label: "Dockerfile", createExtension: () => StreamLanguage.define(dockerFile) },
  { id: "powershell", label: "PowerShell", createExtension: () => StreamLanguage.define(powerShell) },
  { id: "json", label: "JSON", createExtension: () => json() },
  { id: "yaml", label: "YAML", createExtension: () => yaml() },
  { id: "xml", label: "XML", createExtension: () => xml() },
  { id: "html", label: "HTML", createExtension: () => html() },
  { id: "css", label: "CSS", createExtension: () => css() },
  { id: "javascript", label: "JavaScript", createExtension: () => javascript() },
  { id: "jsx", label: "JSX", createExtension: () => javascript({ jsx: true }) },
  { id: "typescript", label: "TypeScript", createExtension: () => javascript({ typescript: true }) },
  { id: "tsx", label: "TSX", createExtension: () => javascript({ jsx: true, typescript: true }) },
  { id: "php", label: "PHP", createExtension: () => php() },
  { id: "python", label: "Python", createExtension: () => python() },
  { id: "rust", label: "Rust", createExtension: () => rust() },
  { id: "go", label: "Go", createExtension: () => StreamLanguage.define(go) },
  { id: "sql", label: "SQL", createExtension: () => sql() },
  { id: "markdown", label: "Markdown", createExtension: () => markdown() },
  { id: "c", label: "C", createExtension: () => StreamLanguage.define(c) },
  { id: "cpp", label: "C++", createExtension: () => StreamLanguage.define(cpp) },
  { id: "java", label: "Java", createExtension: () => StreamLanguage.define(java) },
  { id: "csharp", label: "C#", createExtension: () => StreamLanguage.define(csharp) },
  { id: "ruby", label: "Ruby", createExtension: () => StreamLanguage.define(ruby) },
  { id: "lua", label: "Lua", createExtension: () => StreamLanguage.define(lua) },
  { id: "diff", label: "Diff / Patch", createExtension: () => StreamLanguage.define(diff) },
];

export interface DetectedLanguage {
  id: string;
  label: string;
  extension: Extension | null;
}

export function getEditorLanguageById(id: string): DetectedLanguage {
  const found =
    EDITOR_LANGUAGE_OPTIONS.find((opt) => opt.id === id) ??
    EDITOR_LANGUAGE_OPTIONS[0];
  return {
    id: found.id,
    label: found.label,
    extension: found.createExtension(),
  };
}

export function detectEditorLanguage(filename: string): DetectedLanguage {
  const base = filename.split(/[\\/]/).pop()?.toLowerCase() ?? "";

  // Special filenames without standard extensions
  if (base === "dockerfile" || base.startsWith("dockerfile.")) {
    return getEditorLanguageById("dockerfile");
  }
  if (base === "nginx.conf" || base.endsWith(".nginx")) {
    return getEditorLanguageById("nginx");
  }
  if (
    base === ".bashrc" ||
    base === ".zshrc" ||
    base === ".profile" ||
    base === ".bash_profile" ||
    base === ".bash_aliases"
  ) {
    return getEditorLanguageById("shell");
  }
  if (
    base === ".env" ||
    base.startsWith(".env.") ||
    base === ".htaccess" ||
    base === ".gitignore" ||
    base === ".dockerignore" ||
    base === "sshd_config" ||
    base === "ssh_config" ||
    base === "config"
  ) {
    return getEditorLanguageById("ini");
  }

  const dotIdx = base.lastIndexOf(".");
  const ext = dotIdx >= 0 ? base.slice(dotIdx + 1) : "";

  switch (ext) {
    case "sh":
    case "bash":
    case "zsh":
    case "ksh":
      return getEditorLanguageById("shell");
    case "ini":
    case "cfg":
    case "conf":
    case "cnf":
    case "properties":
    case "env":
    case "service":
    case "socket":
    case "timer":
    case "target":
    case "mount":
      return getEditorLanguageById("ini");
    case "toml":
      return getEditorLanguageById("toml");
    case "dockerfile":
      return getEditorLanguageById("dockerfile");
    case "ps1":
    case "psm1":
    case "psd1":
      return getEditorLanguageById("powershell");
    case "json":
    case "jsonc":
      return getEditorLanguageById("json");
    case "js":
    case "mjs":
    case "cjs":
      return getEditorLanguageById("javascript");
    case "jsx":
      return getEditorLanguageById("jsx");
    case "ts":
    case "mts":
    case "cts":
      return getEditorLanguageById("typescript");
    case "tsx":
      return getEditorLanguageById("tsx");
    case "html":
    case "htm":
      return getEditorLanguageById("html");
    case "css":
    case "scss":
    case "less":
      return getEditorLanguageById("css");
    case "xml":
    case "svg":
    case "plist":
    case "xaml":
    case "csproj":
      return getEditorLanguageById("xml");
    case "yml":
    case "yaml":
      return getEditorLanguageById("yaml");
    case "md":
    case "markdown":
      return getEditorLanguageById("markdown");
    case "php":
    case "phtml":
      return getEditorLanguageById("php");
    case "sql":
      return getEditorLanguageById("sql");
    case "py":
    case "pyw":
      return getEditorLanguageById("python");
    case "rs":
      return getEditorLanguageById("rust");
    case "go":
      return getEditorLanguageById("go");
    case "c":
    case "h":
      return getEditorLanguageById("c");
    case "cpp":
    case "cc":
    case "cxx":
    case "hpp":
      return getEditorLanguageById("cpp");
    case "java":
      return getEditorLanguageById("java");
    case "cs":
      return getEditorLanguageById("csharp");
    case "rb":
      return getEditorLanguageById("ruby");
    case "lua":
      return getEditorLanguageById("lua");
    case "diff":
    case "patch":
      return getEditorLanguageById("diff");
    default:
      return getEditorLanguageById("text");
  }
}
