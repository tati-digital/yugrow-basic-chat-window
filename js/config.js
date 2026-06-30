/**
 * YuGrow AI Coach Chat — configuration
 *
 * Dev backend: https://ai-coach-dev.yugrow.co
 * Override:    ?api=http://localhost:8116
 */
const CoachConfig = {
  baseUrl: "https://ai-coach-dev.yugrow.co",
  authSessionKey: "yugrow_auth_session",

  get apiPrefix() {
    const base = this.baseUrl.replace(/\/$/, "");
    if (!/^https?:\/\//.test(base)) return "";
    return `${base}/api/v1.0`;
  },

  get yugrowPrefix() {
    return `${this.apiPrefix}/yugrow`;
  },
};

(function applyRuntimeOverrides() {
  const api = new URLSearchParams(window.location.search).get("api");
  if (api) {
    CoachConfig.baseUrl = api.replace(/\/$/, "");
  }
})();
