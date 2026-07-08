const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function createRandomQrToken() {
  if (typeof crypto !== "undefined") {
    if (crypto.randomUUID) {
      return crypto.randomUUID();
    }
    if (crypto.getRandomValues) {
      const arr = new Uint8Array(16);
      crypto.getRandomValues(arr);
      return Array.from(arr, (byte) => byte.toString(16).padStart(2, "0")).join("");
    }
  }

  const randomPart = () => Math.random().toString(36).substring(2, 15);
  return `${Date.now()}-${randomPart()}-${randomPart()}`;
}

export function createQrPayload(request) {
  const token = request.qrToken || createRandomQrToken();
  return token;
}

export function payloadMatchesRequest(payloadText, request) {
  try {
    const now = Date.now();
    const isExpired = Number(request.qrExpiresAt || 0) <= now;

    if (isExpired) {
      return false;
    }

    if (!request.qrToken) {
      return false;
    }

    if (typeof payloadText === "string") {
      return payloadText.trim() === request.qrToken;
    }

    return false;
  } catch (error) {
    return false;
  }
}
