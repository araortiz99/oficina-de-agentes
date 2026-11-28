
/**
 * Integration client for an authenticated Workbench deployment.
 * The public Pages demo never imports this module.
 */
export function createAuthenticatedOfficeClient(fetcher = globalThis.fetch) {
  async function request(path, method, payload, signal) {
    const response = await fetcher("/api/office/v1/sessions" + path, {
      method, signal, credentials: "same-origin", redirect: "error",
      headers: payload ? { "Content-Type": "application/json" } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!response.ok) throw new Error("Office service returned HTTP " + response.status);
    return response.json();
  }
  const route = id => "/" + encodeURIComponent(id);
  return {
    start(brief, profiles, requestId, signal) {
      return request("", "POST", { brief, profiles, requestId }, signal);
    },
    get(sessionId, signal) {
      return request(route(sessionId), "GET", undefined, signal);
    },
    continue(sessionId, { action, profile, message, expectedRevision, requestId }, signal) {
      return request(route(sessionId) + "/turns", "POST", {
        action, profile, message, expectedRevision, requestId,
      }, signal);
    },
    closeRound(sessionId, expectedRevision, requestId, signal) {
      return request(route(sessionId) + "/rounds/close", "POST", { expectedRevision, requestId }, signal);
    },
  };
}
