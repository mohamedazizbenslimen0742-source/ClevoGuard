import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";

/**
 * Chiffrement des valeurs d'origine des correspondances d'anonymisation.
 *
 * Deux dérivations distinctes sont tirées du même secret :
 *   - une clé HMAC, qui produit l'empreinte de recherche déterministe ;
 *   - une clé AES, qui protège la valeur en clair au repos.
 *
 * Séparer les deux évite qu'une même clé serve à la fois à l'indexation et au
 * chiffrement.
 */
const HMAC_INFO = "clevoguard-anonymization-lookup-v1";
const CIPHER_INFO = "clevoguard-anonymization-cipher-v1";
const IV_LENGTH = 12;

function deriveKey(secret: string, info: string): Buffer {
  return createHmac("sha256", secret).update(info).digest();
}

/**
 * Empreinte déterministe : la même valeur produit toujours la même empreinte,
 * ce qui permet de retrouver une correspondance sans jamais stocker ni
 * interroger la valeur en clair.
 */
export function lookupDigest(secret: string, value: string): string {
  return createHmac("sha256", deriveKey(secret, HMAC_INFO))
    .update(value.normalize("NFKC").toLowerCase())
    .digest("hex");
}

export interface SealedValue {
  cipher: string;
  iv: string;
  tag: string;
}

export function seal(secret: string, value: string): SealedValue {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(
    "aes-256-gcm",
    deriveKey(secret, CIPHER_INFO),
    iv,
  );

  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);

  return {
    cipher: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
}

/**
 * Déchiffre une valeur scellée. Renvoie `null` si l'authentification échoue :
 * une correspondance altérée ne doit jamais être présentée comme valide.
 */
export function open(secret: string, sealed: SealedValue): string | null {
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      deriveKey(secret, CIPHER_INFO),
      Buffer.from(sealed.iv, "base64"),
    );

    decipher.setAuthTag(Buffer.from(sealed.tag, "base64"));

    return Buffer.concat([
      decipher.update(Buffer.from(sealed.cipher, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}
