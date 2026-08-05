import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

/**
 * `promisify` sélectionne la surcharge de `scrypt` sans options ; la promesse
 * est donc construite explicitement pour pouvoir transmettre `maxmem`.
 */
function scrypt(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keylen, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

/**
 * Paramètres scrypt conformes aux recommandations OWASP (N = 2^16, r = 8,
 * p = 1). scrypt est fourni par `node:crypto` : aucune dépendance native n'est
 * requise, ce qui évite les échecs de compilation observés avec bcrypt ou
 * argon2 sur Windows.
 *
 * `maxmem` doit être relevé explicitement car le coût mémoire de scrypt vaut
 * environ 128 × N × r octets, soit ~67 Mio ici, au-delà du plafond par défaut.
 */
const COST = 2 ** 16;
const BLOCK_SIZE = 8;
const PARALLELISM = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const MAX_MEMORY = 160 * 1024 * 1024;

const PREFIX = "scrypt";

async function derive(
  password: string,
  salt: Buffer,
  cost: number,
  blockSize: number,
  parallelism: number,
): Promise<Buffer> {
  return scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, {
    N: cost,
    r: blockSize,
    p: parallelism,
    maxmem: MAX_MEMORY,
  });
}

/**
 * Produit une empreinte autodescriptive : `scrypt$N$r$p$sel$empreinte`.
 * Le format embarque ses paramètres afin qu'un durcissement ultérieur reste
 * compatible avec les empreintes déjà stockées.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = await derive(password, salt, COST, BLOCK_SIZE, PARALLELISM);

  return [
    PREFIX,
    COST,
    BLOCK_SIZE,
    PARALLELISM,
    salt.toString("base64"),
    derived.toString("base64"),
  ].join("$");
}

/**
 * Vérifie un mot de passe en temps constant. Toute empreinte malformée renvoie
 * `false` sans lever d'exception, afin de ne pas distinguer un enregistrement
 * corrompu d'un mot de passe erroné.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split("$");

  if (parts.length !== 6) return false;

  const [prefix, rawCost, rawBlockSize, rawParallelism, rawSalt, rawHash] =
    parts as [string, string, string, string, string, string];

  if (prefix !== PREFIX) return false;

  const cost = Number.parseInt(rawCost, 10);
  const blockSize = Number.parseInt(rawBlockSize, 10);
  const parallelism = Number.parseInt(rawParallelism, 10);

  if (
    !Number.isSafeInteger(cost) ||
    !Number.isSafeInteger(blockSize) ||
    !Number.isSafeInteger(parallelism) ||
    cost <= 1 ||
    blockSize <= 0 ||
    parallelism <= 0
  ) {
    return false;
  }

  let expected: Buffer;
  let derived: Buffer;

  try {
    expected = Buffer.from(rawHash, "base64");
    derived = await derive(
      password,
      Buffer.from(rawSalt, "base64"),
      cost,
      blockSize,
      parallelism,
    );
  } catch {
    return false;
  }

  if (expected.length !== derived.length) return false;

  return timingSafeEqual(expected, derived);
}

/**
 * Empreinte factice utilisée lorsqu'aucun compte ne correspond à l'adresse
 * saisie. La vérifier consomme un temps comparable à une vérification réelle et
 * empêche de déduire l'existence d'un compte par mesure de latence.
 */
let dummyHashPromise: Promise<string> | undefined;

export async function consumeDummyVerification(
  password: string,
): Promise<void> {
  dummyHashPromise ??= hashPassword("clevoguard-dummy-verification-target");
  await verifyPassword(password, await dummyHashPromise);
}
