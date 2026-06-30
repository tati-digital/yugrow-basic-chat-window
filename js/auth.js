/**
 * Firebase auth session — stored in sessionStorage (cleared when tab closes).
 */
const CoachAuth = {
  _session: null,

  load() {
    if (this._session) return this._session;

    const raw = sessionStorage.getItem(CoachConfig.authSessionKey);
    if (!raw) return null;

    try {
      const session = JSON.parse(raw);
      if (!session?.token) return null;
      this._session = session;
      return session;
    } catch {
      sessionStorage.removeItem(CoachConfig.authSessionKey);
      return null;
    }
  },

  save(data) {
    const expiresIn = Number(data.expiresIn) || 3600;
    const session = {
      token: data.token,
      refreshToken: data.refreshToken ?? "",
      uid: data.uid ?? "",
      email: data.email ?? "",
      roles: Array.isArray(data.roles) ? data.roles : [],
      user: data.user ?? null,
      expiresAt: Date.now() + expiresIn * 1000,
    };

    this._session = session;
    sessionStorage.setItem(CoachConfig.authSessionKey, JSON.stringify(session));
    return session;
  },

  clear() {
    this._session = null;
    sessionStorage.removeItem(CoachConfig.authSessionKey);
  },

  isAuthenticated() {
    const session = this.load();
    if (!session?.token) return false;
    if (session.expiresAt && Date.now() >= session.expiresAt) {
      this.clear();
      return false;
    }
    return true;
  },

  getToken() {
    const session = this.load();
    if (!session?.token) return null;
    if (session.expiresAt && Date.now() >= session.expiresAt) {
      this.clear();
      return null;
    }
    return session.token;
  },

  getUser() {
    const session = this.load();
    return session
      ? { uid: session.uid, email: session.email, roles: session.roles, user: session.user }
      : null;
  },

  getTokenRoles() {
    const token = this.getToken();
    if (!token) return this.getUser()?.roles ?? [];

    try {
      const payload = JSON.parse(
        atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      );
      const jwtRoles = payload?.roles;
      if (Array.isArray(jwtRoles) && jwtRoles.length) return jwtRoles;
    } catch {
      // Fall back to roles saved at login.
    }

    return this.getUser()?.roles ?? [];
  },

  hasPremiumAccess() {
    return this.getTokenRoles().includes("PREMIUM_USER");
  },
};
