import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, ".tmp-tests");

fs.rmSync(outDir, { recursive: true, force: true });

try {
  execFileSync(
    process.execPath,
    [
      path.join(root, "node_modules", "typescript", "bin", "tsc"),
      "--outDir",
      outDir,
      "--module",
      "commonjs",
      "--moduleResolution",
      "node",
      "--target",
      "ES2022",
      "--esModuleInterop",
      "--skipLibCheck",
      "--strict",
      path.join(root, "tests", "meta-tracking.test.ts"),
    ],
    { stdio: "inherit" }
  );

  execFileSync(
    process.execPath,
    ["--test", path.join(outDir, "tests", "meta-tracking.test.js")],
    { stdio: "inherit" }
  );
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
