import "dotenv/config";

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Recherche de secrets dans le paquet livré au navigateur.
 *
 * Le contrôle porte sur les **valeurs réelles** issues de l'environnement, et
 * non sur des noms de variables : renommer `LLM_API_KEY` ne suffirait pas à
 * échapper à cette vérification. S'y ajoute un jeu de motifs génériques, qui
 * couvre les clés d'un fournisseur que le projet n'utiliserait pas encore.
 *
 * Une valeur trop courte est ignorée : chercher « 1234 » dans plusieurs
 * mégaoctets de JavaScript ne produirait que du bruit.
 */

const BUNDLE_DIRECTORY = join(process.cwd(), ".next", "static");
const MIN_SECRET_LENGTH = 8;

/** Variables dont la valeur ne doit jamais atteindre le navigateur. */
const SECRET_VARIABLES = [
  "ANONYMIZATION_SECRET",
  "DATABASE_URL",
  "LLM_API_KEY",
  "POSTGRES_PASSWORD",
  "SEED_ADMIN_PASSWORD",
  "SEED_ANALYST_PASSWORD",
  "SEED_VIEWER_PASSWORD",
  "SESSION_SECRET",
];

/** Formes de clés reconnaissables, indépendamment de l'environnement. */
const SECRET_PATTERNS = [
  { label: "clé OpenAI", pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { label: "clé Anthropic", pattern: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/ },
  { label: "jeton Bearer littéral", pattern: /\bBearer\s+[A-Za-z0-9._-]{24,}/ },
  { label: "clé Google", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  {
    label: "URL PostgreSQL",
    pattern: /postgres(?:ql)?:\/\/[^\s"']+:[^\s"']+@/,
  },
  { label: "clé privée PEM", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

async function collectBundleFiles(directory) {
  const files = [];

  async function walk(current) {
    let entries;

    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const path = join(current, entry.name);

      if (entry.isDirectory()) await walk(path);
      else if (/\.(js|mjs|css|map|json)$/.test(entry.name)) files.push(path);
    }
  }

  await walk(directory);

  return files;
}

function secretValues() {
  return SECRET_VARIABLES.flatMap((name) => {
    const value = process.env[name];

    if (typeof value !== "string" || value.length < MIN_SECRET_LENGTH) {
      return [];
    }

    return [{ name, value }];
  });
}

async function main() {
  const files = await collectBundleFiles(BUNDLE_DIRECTORY);

  if (files.length === 0) {
    console.error(
      "Aucun fichier de paquet trouvé dans .next/static. Lancer `bun run build` avant cet audit.",
    );
    process.exit(1);
  }

  const secrets = secretValues();
  const findings = [];

  for (const file of files) {
    const content = await readFile(file, "utf8");

    for (const { name, value } of secrets) {
      if (content.includes(value)) {
        findings.push(`${file} — contient la valeur de ${name}`);
      }
    }

    for (const { label, pattern } of SECRET_PATTERNS) {
      if (pattern.test(content)) {
        findings.push(`${file} — motif de ${label}`);
      }
    }
  }

  console.log(
    `Audit du paquet : ${files.length} fichier(s) analysé(s), ${secrets.length} secret(s) d'environnement recherché(s).`,
  );

  if (findings.length > 0) {
    console.error("\nSECRETS DÉTECTÉS DANS LE PAQUET NAVIGATEUR :");
    for (const finding of findings) console.error(`  ${finding}`);
    process.exit(1);
  }

  console.log("Aucun secret détecté dans le paquet livré au navigateur.");
}

await main();
