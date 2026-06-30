/**
 * REST API client — Firebase Bearer auth (Postman groups 00–02).
 */
const CoachAPI = {
  buildUrl(path, { prefix = "yugrow" } = {}) {
    const base = CoachConfig.baseUrl.replace(/\/$/, "");
    if (!/^https?:\/\//.test(base)) {
      throw new Error(
        "API base URL must be absolute (e.g. https://ai-coach-dev.yugrow.co). "
        + `Port ${window.location.port || "80"} only serves static files.`,
      );
    }

    const root = prefix === "none"
      ? base
      : prefix === "admin"
        ? `${CoachConfig.apiPrefix}/admin`
        : CoachConfig.yugrowPrefix;

    const endpoint = path.startsWith("/") ? path : `/${path}`;
    return `${root}${endpoint}`;
  },

  getHeaders({ auth = true } = {}) {
    const headers = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };

    if (auth) {
      const token = CoachAuth.getToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    return headers;
  },

  formatNetworkError(err) {
    if (err instanceof TypeError) {
      return new Error(
        `Cannot reach the API at ${CoachConfig.baseUrl}. `
        + "Check that the backend is running and CORS allows this origin.",
      );
    }
    return err;
  },

  async request(path, options = {}) {
    const { prefix = "yugrow", auth = true, ...fetchOptions } = options;
    const url = this.buildUrl(path, { prefix });
    let response;

    try {
      response = await fetch(url, {
        ...fetchOptions,
        headers: {
          ...this.getHeaders({ auth }),
          ...fetchOptions.headers,
        },
      });
    } catch (err) {
      throw this.formatNetworkError(err);
    }

    const rawBody = await response.text();
    let data = null;

    if (rawBody) {
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        try {
          data = JSON.parse(rawBody);
        } catch {
          data = rawBody;
        }
      } else {
        data = rawBody;
      }
    }

    if (!response.ok) {
      if (response.status === 401) {
        CoachAuth.clear();
      }
      const message = this.extractErrorMessage(data, response.status);
      const error = new Error(message);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  },

  extractErrorMessage(data, status) {
    if (!data) return `Request failed (${status})`;
    if (typeof data === "string") return data;
    if (data.detail) {
      return typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
    }
    if (data.error) return data.error;
    if (data.message) return data.message;
    if (data.non_field_errors?.length) return data.non_field_errors.join(" ");
    const fieldErrors = Object.entries(data)
      .filter(([key]) => key !== "detail")
      .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.join(", ") : val}`);
    if (fieldErrors.length) return fieldErrors.join("; ");
    return `Request failed (${status})`;
  },

  /** 00 Infrastructure */
  async checkHealth() {
    const data = await this.request("/health/", { prefix: "none", auth: false, method: "GET" });
    return data?.status === "ok";
  },

  /** 01 Auth */
  async login(email, password) {
    return this.request("/login/", {
      prefix: "admin",
      auth: false,
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  /** 02 Conversations (runtime — PREMIUM_USER) */
  async newConversation(content) {
    return this.request("/conversations/new/", {
      method: "POST",
      body: JSON.stringify({ content: content.trim(), stream: false }),
    });
  },

  async sendMessage(conversationId, content) {
    return this.request(`/conversations/${conversationId}/send/`, {
      method: "POST",
      body: JSON.stringify({ content: content.trim(), stream: false }),
    });
  },

  async listConversations({ page = 1, pageSize = 50 } = {}) {
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    return this.request(`/conversations/?${params}`, { method: "GET" });
  },

  async getConversation(conversationId) {
    return this.request(`/conversations/${conversationId}/`, { method: "GET" });
  },

  async submitFeedback(messageId, thumbs) {
    if (!messageId) {
      throw new Error("No message id for feedback.");
    }

    return this.request(`/conversations/messages/${messageId}/feedback/`, {
      method: "POST",
      body: JSON.stringify({ thumbs: Boolean(thumbs) }),
    });
  },

  parseSlimResponse(data) {
    return {
      conversationId: data?.conversation_id ?? data?.conversationId ?? null,
      aiMessageId: data?.message_id
        ?? data?.ai_message_id
        ?? data?.ai_message?.unique_id
        ?? data?.ai_message?.id
        ?? null,
      content: data?.content
        ?? data?.ai_message?.content
        ?? data?.text
        ?? "",
    };
  },

  normalizeMessage(raw) {
    const role = raw.role
      ?? (raw.is_user || raw.sender === "user" ? "user" : "ai");

    const id = raw.unique_id ?? raw.id ?? raw.message_id ?? `msg-${Date.now()}`;

    return {
      id,
      role: role === "user" || role === "human" ? "user" : "coach",
      content: raw.content ?? raw.text ?? raw.message ?? "",
      createdAt: raw.created_at ?? raw.timestamp ?? raw.created ?? new Date().toISOString(),
      canFeedback: role !== "user" && role !== "human" && Boolean(id),
    };
  },

  unwrapList(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  },

  conversationIdOf(item) {
    return item?.unique_id ?? item?.conversation_id ?? item?.id ?? "";
  },

  conversationTitle(item) {
    const title = (item?.title ?? "").trim();
    if (title) return title;
    const preview = (item?.last_message_preview ?? item?.preview ?? "").trim();
    if (preview) return preview;
    return "New conversation";
  },
};
