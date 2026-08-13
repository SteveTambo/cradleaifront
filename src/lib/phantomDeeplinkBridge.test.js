import { beforeEach, describe, expect, test } from "vitest";
import nacl from "tweetnacl";
import bs58 from "bs58";
import {
  decryptPayload,
  encryptPayload,
} from "./phantomDeeplinkBridge.js";

describe("phantom deeplink encryption", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  test("encrypt/decrypt round-trip preserves the Phantom payload", () => {
    const dappKeyPair = nacl.box.keyPair();
    const phantomKeyPair = nacl.box.keyPair();

    const sharedSecret = nacl.box.before(
      phantomKeyPair.publicKey,
      dappKeyPair.secretKey,
    );

    const original = {
      session: "phantom-session-test",
      public_key: "11111111111111111111111111111111",
    };

    const encrypted = encryptPayload(original, sharedSecret);
    const decrypted = decryptPayload(
      encrypted.payload,
      encrypted.nonce,
      sharedSecret,
    );

    expect(decrypted).toEqual(original);
    expect(bs58.decode(encrypted.nonce)).toHaveLength(nacl.box.nonceLength);
  });
});
