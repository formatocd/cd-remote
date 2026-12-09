import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  defaultHighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { oneDark } from "@codemirror/theme-one-dark";
import {
  FileCode2,
  Save,
  ExternalLink,
  Maximize2,
  Minimize2,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { api } from "../services/tauri";
import {
  EDITOR_LANGUAGE_OPTIONS,
  detectEditorLanguage,
  getEditorLanguageById,
} from "../utils/editorLanguage";
import { extractErrorMessage, type FileEntry } from "../types";

interface RemoteEditorModalProps {
  tabId: string;
  entry: FileEntry;
  onSaved?: () => void;
  onOpenExternal?: (entry: FileEntry) => void;
  onClose: () => void;
}

export function RemoteEditorModal({
  tabId,
  entry,
  onSaved,
  onOpenExternal,
  onClose,
}: RemoteEditorModalProps) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [selectedLangId, setSelectedLangId] = useState<string>(
    () => detectEditorLanguage(entry.name).id
  );

  const editorHostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const languageCompartmentRef = useRef<Compartment>(new Compartment());
  const savedContentRef = useRef<string>("");
  const saveRef = useRef<() => Promise<boolean>>(async () => false);

  const activeLang = useMemo(
    () => getEditorLanguageById(selectedLangId),
    [selectedLangId]
  );
  const isDark = document.documentElement.classList.contains("dark");

  const handleSave = useCallback(async (): Promise<boolean> => {
    const view = viewRef.current;
    if (!view || saving) return false;
    const content = view.state.doc.toString();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      await api.remoteWriteTextFile(tabId, entry.path, content);
      savedContentRef.current = content;
      setDirty(false);
      setSavedNotice(true);
      onSaved?.();
      window.setTimeout(() => setSavedNotice(false), 2000);
      return true;
    } catch (err) {
      setError(extractErrorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  }, [tabId, entry.path, saving, onSaved]);

  useEffect(() => {
    saveRef.current = handleSave;
  }, [handleSave]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .remoteReadTextFile(tabId, entry.path)
      .then((content) => {
        if (cancelled) return;
        savedContentRef.current = content;
        setDirty(false);
        setLoading(false);

        requestAnimationFrame(() => {
          const host = editorHostRef.current;
          if (!host || cancelled) return;

          viewRef.current?.destroy();

          const extensions: Extension[] = [
            lineNumbers(),
            highlightActiveLineGutter(),
            highlightActiveLine(),
            drawSelection(),
            history(),
            indentOnInput(),
            bracketMatching(),
            highlightSelectionMatches(),
            keymap.of([
              {
                key: "Mod-s",
                preventDefault: true,
                run: () => {
                  void saveRef.current();
                  return true;
                },
              },
              indentWithTab,
              ...defaultKeymap,
              ...historyKeymap,
              ...searchKeymap,
            ]),
            EditorView.updateListener.of((update) => {
              if (update.docChanged) {
                const current = update.state.doc.toString();
                setDirty(current !== savedContentRef.current);
              }
            }),
            EditorView.theme({
              "&": {
                height: "100%",
                fontSize: "13px",
                fontFamily: "Cascadia Code, Consolas, ui-monospace, monospace",
              },
              ".cm-scroller": {
                overflow: "auto",
              },
            }),
          ];

          if (isDark) {
            extensions.push(oneDark);
          } else {
            extensions.push(syntaxHighlighting(defaultHighlightStyle, { fallback: true }));
          }

          const initialLang = detectEditorLanguage(entry.name);
          setSelectedLangId(initialLang.id);
          extensions.push(
            languageCompartmentRef.current.of(
              initialLang.extension ? [initialLang.extension] : []
            )
          );

          const state = EditorState.create({
            doc: content,
            extensions,
          });
          const view = new EditorView({ state, parent: host });
          viewRef.current = view;
          view.focus();
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(extractErrorMessage(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
      viewRef.current?.destroy();
      viewRef.current = null;
    };
  }, [tabId, entry.path, entry.name, isDark]);

  // Dynamically reconfigure syntax highlighting when the user switches language
  const handleLanguageChange = (nextId: string) => {
    setSelectedLangId(nextId);
    const view = viewRef.current;
    if (!view) return;
    const nextLang = getEditorLanguageById(nextId);
    view.dispatch({
      effects: languageCompartmentRef.current.reconfigure(
        nextLang.extension ? [nextLang.extension] : []
      ),
    });
  };

  const requestClose = () => {
    if (dirty) {
      setConfirmDiscard(true);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !confirmDiscard) {
          e.stopPropagation();
        }
      }}
    >
      <div
        className={`bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all ${
          maximized ? "w-[96vw] h-[94vh]" : "w-full max-w-5xl h-[82vh]"
        }`}
      >
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {entry.name}
                </span>
                {dirty && (
                  <span
                    title={t("editor.unsaved_changes")}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 shrink-0"
                  >
                    • {t("editor.unsaved_changes")}
                  </span>
                )}
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t("editor.saved")}
                  </span>
                )}
              </div>
              <div className="text-[11px] font-mono text-zinc-500 truncate">
                {entry.path}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={selectedLangId}
              onChange={(e) => handleLanguageChange(e.target.value)}
              title={t("editor.syntax_language")}
              className="px-2 py-1 text-[11px] font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              {EDITOR_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            {onOpenExternal && (
              <button
                type="button"
                onClick={() => onOpenExternal(entry)}
                title={t("editor.open_external")}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t("editor.open_external")}</span>
              </button>
            )}

            <button
              type="button"
              disabled={loading || saving || !dirty}
              onClick={() => void handleSave()}
              title={`${t("app.save")} (Ctrl+S)`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {t("app.save")}
            </button>

            <button
              type="button"
              onClick={() => setMaximized((v) => !v)}
              title={maximized ? t("editor.restore") : t("editor.maximize")}
              className="p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            >
              {maximized ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={requestClose}
              title={t("app.close")}
              className="p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unsaved Changes Confirmation Banner */}
        {confirmDiscard && (
          <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-amber-900 dark:text-amber-200 font-medium">
              {t("editor.confirm_discard")}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="px-2.5 py-1 text-[11px] rounded-md border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer"
              >
                {t("app.cancel")}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                {t("editor.discard")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await handleSave();
                  if (ok) onClose();
                }}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {t("editor.save_and_close")}
              </button>
            </div>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="px-4 py-2.5 bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900 flex items-center gap-2 text-xs text-red-700 dark:text-red-300 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {/* Editor Body */}
        <div className="flex-1 min-h-0 relative bg-white dark:bg-[#282c34]">
          {loading ? (
            <div className="h-full flex items-center justify-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t("app.loading")}</span>
            </div>
          ) : error && !viewRef.current ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-xs text-zinc-500 max-w-md">{error}</p>
              {onOpenExternal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenExternal(entry);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {t("editor.open_external")}
                </button>
              )}
            </div>
          ) : (
            <div ref={editorHostRef} className="h-full w-full" />
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-1.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 flex items-center justify-between text-[11px] text-zinc-500 shrink-0 select-none">
          <span>UTF-8 • Ctrl+S {t("app.save")} • Ctrl+F {t("app.search")}</span>
          <span>{activeLang.label}</span>
        </div>
      </div>
    </div>
  );
}
