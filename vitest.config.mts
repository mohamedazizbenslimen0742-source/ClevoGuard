import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
      include: [
        "src/components/ui/severity-badge.tsx",
        "src/components/ui/status-badge.tsx",
        "src/components/ui/risk-score.tsx",
        "src/config/env.ts",
        "src/features/navigation/config.ts",
        "src/features/assets/selectors.ts",
        "src/features/scans/selectors.ts",
        "src/features/vulnerabilities/selectors.ts",
        "src/features/comparisons/metrics.ts",
        "src/features/remediation/state.ts",
        // Logique métier de la Phase 3 vérifiable sans base de données.
        "src/lib/format.ts",
        "src/server/auth/password.ts",
        "src/server/auth/rate-limit.ts",
        "src/server/auth/roles.ts",
        "src/server/mappers/enums.ts",
        // Phase 4 : analyse et anonymisation, verifiables sans base de donnees.
        "src/server/anonymization/cipher.ts",
        "src/server/anonymization/detect.ts",
        "src/server/openvas/guards.ts",
        "src/server/openvas/normalize.ts",
        "src/server/openvas/parser.ts",
        "src/lib/security-headers.ts",
        "src/server/comparison/compatibility.ts",
        "src/server/reports/builders/comparison.ts",
        "src/server/reports/builders/executive.ts",
        "src/server/reports/builders/remediation.ts",
        "src/server/reports/builders/shared.ts",
        "src/server/reports/builders/technical.ts",
        "src/server/reports/filename.ts",
        "src/server/reports/labels.ts",
        "src/server/reports/snapshot.ts",
        "src/server/comparison/matcher.ts",
        "src/server/comparison/risk.ts",
        "src/server/llm/prompts.ts",
        "src/server/llm/providers/mock.provider.ts",
        "src/server/llm/redaction.ts",
        "src/server/llm/schema.ts",
        "src/server/openvas/upload.ts",
        "src/server/openvas/warnings.ts",
      ],
    },
  },
});
