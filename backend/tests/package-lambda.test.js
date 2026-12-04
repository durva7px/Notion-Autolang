import { describe, it, expect } from "vitest";
import { runtimeFiles, lambdaPackageJson } from "../scripts/package-lambda.js";

describe("runtimeFiles: what goes into the Lambda package", () => {
  const ALL = [
    "app.js",
    "config.js",
    "lambda.js",
    "server.js",
    "package.json",
    "package-lock.json",
    "routes/auth.js",
    "routes/pages.js",
    "services/processor.js",
    "services/dynamo-session-store.js",
    "tests/sync.test.js",
    "tests/helpers.js",
    "scripts/compare-detectors.js",
    "scripts/package-lambda.js",
    "tests.md",
    ".env",
    ".env.example",
    ".gitignore",
    "dist/autolang-backend.zip"
  ];

  it("ships the app's code: top-level modules, routes/ and services/", () => {
    expect(runtimeFiles(ALL)).toEqual([
      "app.js",
      "config.js",
      "lambda.js",
      "server.js",
      "routes/auth.js",
      "routes/pages.js",
      "services/processor.js",
      "services/dynamo-session-store.js"
    ]);
  });

  it("never ships secrets, tests, tooling or earlier builds", () => {
    const shipped = runtimeFiles(ALL);

    for (const file of [".env", ".env.example", "tests/sync.test.js", "scripts/package-lambda.js", "tests.md", "dist/autolang-backend.zip"]) {
      expect(shipped).not.toContain(file);
    }
  });

  it("leaves package.json out, since the build writes its own pinned copy", () => {
    expect(runtimeFiles(ALL)).not.toContain("package.json");
    expect(runtimeFiles(ALL)).not.toContain("package-lock.json");
  });
});

describe("lambdaPackageJson: the package.json that ships", () => {
  const PKG = {
    name: "backend",
    version: "1.0.0",
    type: "module",
    main: "server.js",
    scripts: { start: "node server.js", test: "vitest run" },
    dependencies: { express: "^5.3.0", "@notionhq/client": "^5.31.1" },
    devDependencies: { vitest: "^5.1.1" }
  };
  const installed = { express: "5.3.2", "@notionhq/client": "5.34.0" };

  it("pins each dependency to the exact version installed (and tested) here", () => {
    expect(lambdaPackageJson(PKG, name => installed[name]).dependencies).toEqual({
      express: "5.3.2",
      "@notionhq/client": "5.34.0"
    });
  });

  it("keeps ESM, and drops scripts and dev dependencies", () => {
    const result = lambdaPackageJson(PKG, name => installed[name]);

    expect(result.type).toBe("module");
    expect(result.name).toBe("backend");
    expect(result).not.toHaveProperty("scripts");
    expect(result).not.toHaveProperty("devDependencies");
  });

  it("refuses to build when a dependency isn't installed, naming it", () => {
    expect(() => lambdaPackageJson(PKG, name => (name === "express" ? "5.3.2" : undefined))).toThrow(
      /@notionhq\/client.*npm install/
    );
  });
});
