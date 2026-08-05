import { describe, expect, it } from "vitest";

import { validateEnv } from "./env";

describe("validateEnv", () => {
  it("accepts a valid public application URL", () => {
    const env = validateEnv({
      NEXT_PUBLIC_APP_URL: "https://guard.example.test",
    });

    expect(env.NEXT_PUBLIC_APP_URL).toBe("https://guard.example.test");
  });

  it("uses the local development URL when none is provided", () => {
    const env = validateEnv({});

    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
  });

  it("rejects a malformed application URL", () => {
    expect(() => validateEnv({ NEXT_PUBLIC_APP_URL: "not-a-url" })).toThrow(
      "Configuration d’environnement invalide",
    );
  });
});
