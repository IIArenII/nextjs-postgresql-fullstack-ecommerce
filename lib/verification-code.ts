import crypto from "crypto";

// No 0/O, 1/I/L or U, so codes are easy to read. 30^8 is about 6.5e11 values.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CODE_LENGTH = 8;

export function createVerificationCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");
}
