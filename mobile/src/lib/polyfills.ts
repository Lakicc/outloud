import * as ExpoCrypto from "expo-crypto";

type RandomSource = {
  getRandomValues?: typeof ExpoCrypto.getRandomValues;
  randomUUID?: () => string;
};

const scope = globalThis as unknown as { crypto?: RandomSource };
scope.crypto ??= {};
scope.crypto.getRandomValues ??= ExpoCrypto.getRandomValues;
scope.crypto.randomUUID ??= ExpoCrypto.randomUUID;
