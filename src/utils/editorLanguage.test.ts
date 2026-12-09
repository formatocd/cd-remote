import { describe, expect, it } from "vitest";
import { detectEditorLanguage } from "./editorLanguage";

describe("detectEditorLanguage", () => {
  it("detects common web, config, and code extensions", () => {
    expect(detectEditorLanguage("/etc/app/config.json").id).toBe("json");
    expect(detectEditorLanguage("docker-compose.yml").id).toBe("yaml");
    expect(detectEditorLanguage("index.tsx").id).toBe("tsx");
    expect(detectEditorLanguage("script.py").id).toBe("python");
    expect(detectEditorLanguage("main.rs").id).toBe("rust");
    expect(detectEditorLanguage("schema.sql").id).toBe("sql");
    expect(detectEditorLanguage("README.MD").id).toBe("markdown");
    expect(detectEditorLanguage("sitemanager.xml").id).toBe("xml");
  });

  it("falls back to plain text for unknown extensions or dotfiles", () => {
    const plain = detectEditorLanguage("/etc/nginx/nginx.conf");
    expect(plain.id).toBe("text");
    expect(plain.extension).toBeNull();
    expect(detectEditorLanguage(".env").id).toBe("text");
  });
});
