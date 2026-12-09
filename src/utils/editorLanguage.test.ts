import { describe, expect, it } from "vitest";
import { detectEditorLanguage } from "./editorLanguage";

describe("detectEditorLanguage", () => {
  it("detects web, server config, and programming extensions", () => {
    expect(detectEditorLanguage("/etc/app/config.json").id).toBe("json");
    expect(detectEditorLanguage("docker-compose.yml").id).toBe("yaml");
    expect(detectEditorLanguage("index.tsx").id).toBe("tsx");
    expect(detectEditorLanguage("script.py").id).toBe("python");
    expect(detectEditorLanguage("main.rs").id).toBe("rust");
    expect(detectEditorLanguage("schema.sql").id).toBe("sql");
    expect(detectEditorLanguage("README.MD").id).toBe("markdown");
    expect(detectEditorLanguage("sitemanager.xml").id).toBe("xml");
    expect(detectEditorLanguage("deploy.sh").id).toBe("shell");
    expect(detectEditorLanguage("index.php").id).toBe("php");
    expect(detectEditorLanguage("Cargo.toml").id).toBe("toml");
    expect(detectEditorLanguage("app.service").id).toBe("ini");
    expect(detectEditorLanguage("/etc/nginx/nginx.conf").id).toBe("nginx");
    expect(detectEditorLanguage("Dockerfile.prod").id).toBe("dockerfile");
    expect(detectEditorLanguage(".env.local").id).toBe("ini");
    expect(detectEditorLanguage(".bashrc").id).toBe("shell");
  });

  it("falls back to plain text for unknown extensions", () => {
    const plain = detectEditorLanguage("/var/log/app.log");
    expect(plain.id).toBe("text");
    expect(plain.extension).toBeNull();
  });
});
