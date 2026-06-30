/**
 * YuGrow AI Coach — main application (login, sidebar, chat).
 */
(function initApp() {
  const dom = {
    loginScreen: document.getElementById("loginScreen"),
    loginForm: document.getElementById("loginForm"),
    loginEmail: document.getElementById("loginEmail"),
    loginPassword: document.getElementById("loginPassword"),
    loginError: document.getElementById("loginError"),
    loginSubmit: document.getElementById("loginSubmit"),
    app: document.getElementById("app"),
    sidebar: document.getElementById("sidebar"),
    sidebarToggle: document.getElementById("sidebarToggle"),
    conversationList: document.getElementById("conversationList"),
    chatMain: document.getElementById("chatMain"),
    newChatButton: document.getElementById("newChatButton"),
    logoutButton: document.getElementById("logoutButton"),
    userEmail: document.getElementById("userEmail"),
    chatWelcome: document.getElementById("chatWelcome"),
    chatSuggestions: document.getElementById("chatSuggestions"),
    chatForm: document.getElementById("chatForm"),
    messageInput: document.getElementById("messageInput"),
    sendButton: document.getElementById("sendButton"),
    messageList: document.getElementById("messageList"),
    typingIndicator: document.getElementById("typingIndicator"),
    errorBanner: document.getElementById("errorBanner"),
    errorBannerText: document.getElementById("errorBannerText"),
    errorDismiss: document.getElementById("errorDismiss"),
  };

  let isSending = false;
  let activeConversationId = null;
  let lastLoadedConversationId = null;
  let conversationLoadSeq = 0;
  let conversations = [];
  const renderedIds = new Set();

  function formatTime(isoString) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(isoString));
    } catch {
      return "";
    }
  }

  function showLogin(message) {
    dom.app.hidden = true;
    dom.loginScreen.hidden = false;
    if (message) {
      dom.loginError.textContent = message;
      dom.loginError.hidden = false;
    }
  }

  function showApp() {
    dom.loginScreen.hidden = true;
    dom.app.hidden = false;
    const user = CoachAuth.getUser();
    dom.userEmail.textContent = user?.email ?? "";
  }

  function setLoginError(message) {
    if (!message) {
      dom.loginError.hidden = true;
      dom.loginError.textContent = "";
      return;
    }
    dom.loginError.textContent = message;
    dom.loginError.hidden = false;
  }

  function showError(message) {
    const text = String(message || "").trim();
    if (!text) {
      hideError();
      return;
    }
    dom.errorBannerText.textContent = text;
    dom.errorBanner.hidden = false;
    dom.errorBanner.style.display = "flex";
  }

  function hideError() {
    dom.errorBanner.hidden = true;
    dom.errorBanner.style.display = "none";
    dom.errorBannerText.textContent = "";
  }

  function updateWelcomeVisibility() {
    const hasMessages = dom.messageList.children.length > 0;
    dom.chatWelcome.classList.toggle("is-hidden", hasMessages);
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      dom.chatMain.scrollTop = dom.chatMain.scrollHeight;
    });
  }

  function clearMessages() {
    dom.messageList.innerHTML = "";
    renderedIds.clear();
    updateWelcomeVisibility();
  }

  function setMessages(messages) {
    clearMessages();
    messages.forEach((msg) => appendMessage(msg, { skipDuplicate: false }));
  }

  function createMessageElement(message) {
    const isUser = message.role === "user";
    const li = document.createElement("li");
    li.className = `message message--${isUser ? "user" : "coach"}`;
    li.dataset.messageId = message.id;

    const avatar = document.createElement("span");
    avatar.className = "message__avatar";
    avatar.textContent = isUser ? "You" : "Yuno";
    avatar.setAttribute("aria-hidden", "true");

    const content = document.createElement("div");
    content.className = "message__content";

    const bubble = document.createElement("div");
    bubble.className = "message__bubble";
    if (message.isError) bubble.classList.add("message__bubble--error");
    bubble.textContent = message.content;

    content.appendChild(bubble);

    if (!isUser && !message.isError && message.id && !message.id.startsWith("optimistic-")) {
      const feedback = document.createElement("div");
      feedback.className = "message__feedback";
      feedback.setAttribute("aria-label", "Rate AI response");

      const up = document.createElement("button");
      up.type = "button";
      up.className = "feedback-button";
      up.setAttribute("aria-label", "Good response");
      up.title = "Good response";
      up.dataset.feedback = "up";
      up.dataset.messageId = message.id;
      up.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

      const down = document.createElement("button");
      down.type = "button";
      down.className = "feedback-button";
      down.setAttribute("aria-label", "Bad response");
      down.title = "Bad response";
      down.dataset.feedback = "down";
      down.dataset.messageId = message.id;
      down.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M17 14V2M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

      feedback.appendChild(up);
      feedback.appendChild(down);
      content.appendChild(feedback);
    }

    const meta = document.createElement("time");
    meta.className = "message__meta";
    meta.dateTime = message.createdAt;
    meta.textContent = formatTime(message.createdAt);
    content.appendChild(meta);

    li.appendChild(avatar);
    li.appendChild(content);
    return li;
  }

  function appendMessage(message, { skipDuplicate = true } = {}) {
    if (skipDuplicate && renderedIds.has(message.id)) return;
    renderedIds.add(message.id);
    dom.messageList.appendChild(createMessageElement(message));
    updateWelcomeVisibility();
    scrollToBottom();
  }

  function setTyping(visible) {
    dom.typingIndicator.hidden = !visible;
    dom.typingIndicator.style.display = visible ? "flex" : "none";
    dom.typingIndicator.setAttribute("aria-hidden", String(!visible));
    if (visible) scrollToBottom();
  }

  function setInputEnabled(enabled) {
    dom.messageInput.disabled = !enabled;
    dom.sendButton.disabled = !enabled || !dom.messageInput.value.trim();
    dom.chatSuggestions.querySelectorAll(".suggestion-chip").forEach((btn) => {
      btn.disabled = !enabled;
    });
  }

  function autoResizeInput() {
    dom.messageInput.style.height = "auto";
    dom.messageInput.style.height = `${Math.min(dom.messageInput.scrollHeight, 120)}px`;
    dom.sendButton.disabled = isSending || !dom.messageInput.value.trim();
  }

  function renderConversationList() {
    dom.conversationList.innerHTML = "";

    conversations.forEach((conv) => {
      const id = CoachAPI.conversationIdOf(conv);
      if (!id) return;

      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "conversation-item";
      btn.dataset.conversationId = id;
      btn.textContent = CoachAPI.conversationTitle(conv);
      if (id === activeConversationId) btn.classList.add("is-active");

      btn.addEventListener("click", () => {
        selectConversation(id).catch((err) => showError(err.message));
      });

      li.appendChild(btn);
      dom.conversationList.appendChild(li);
    });
  }

  async function loadConversations() {
    const data = await CoachAPI.listConversations();
    conversations = CoachAPI.unwrapList(data);
    renderConversationList();
  }

  async function selectConversation(conversationId) {
    if (isSending) return;
    if (conversationId === lastLoadedConversationId && dom.messageList.children.length > 0) {
      return;
    }

    const loadSeq = ++conversationLoadSeq;
    const previousLoadedId = lastLoadedConversationId;

    activeConversationId = conversationId;
    hideError();
    setTyping(false);
    renderConversationList();

    try {
      const data = await CoachAPI.getConversation(conversationId);
      if (loadSeq !== conversationLoadSeq) return;

      const messages = (Array.isArray(data.messages) ? data.messages : [])
        .map(CoachAPI.normalizeMessage);

      setMessages(messages);
      lastLoadedConversationId = conversationId;
      scrollToBottom();
      dom.messageInput.focus();
    } catch (err) {
      if (loadSeq !== conversationLoadSeq) return;

      activeConversationId = previousLoadedId;
      renderConversationList();
      showError(err.message);
    }
  }

  function startNewChat() {
    if (isSending) return;
    conversationLoadSeq += 1;
    activeConversationId = null;
    lastLoadedConversationId = null;
    hideError();
    clearMessages();
    setTyping(false);
    renderConversationList();
    dom.messageInput.focus();
  }

  async function sendMessage(text) {
    const content = text.trim();
    if (!content || isSending) return;

    if (!CoachAuth.isAuthenticated()) {
      showLogin("Your session expired. Please sign in again.");
      return;
    }

    isSending = true;
    hideError();
    setInputEnabled(false);

    const optimisticUser = {
      id: `optimistic-${Date.now()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };

    appendMessage(optimisticUser, { skipDuplicate: false });
    dom.messageInput.value = "";
    autoResizeInput();

    try {
      setTyping(true);

      let data;
      if (!activeConversationId) {
        data = await CoachAPI.newConversation(content);
        activeConversationId = data.conversation_id;
        lastLoadedConversationId = data.conversation_id;
        await loadConversations();
        renderConversationList();
      } else {
        data = await CoachAPI.sendMessage(activeConversationId, content);
      }

      const parsed = CoachAPI.parseSlimResponse(data);
      if (parsed.content) {
        appendMessage({
          id: parsed.aiMessageId ?? `ai-${Date.now()}`,
          role: "coach",
          content: parsed.content,
          createdAt: new Date().toISOString(),
        });
        if (activeConversationId) {
          await syncLastAiMessageId(activeConversationId);
        }
        lastLoadedConversationId = activeConversationId;
      } else if (activeConversationId) {
        await selectConversation(activeConversationId);
      }
    } catch (err) {
      if (err.status === 401) {
        showLogin("Your session expired. Please sign in again.");
        return;
      }

      showError(err.message);
      appendMessage({
        id: `error-${Date.now()}`,
        role: "coach",
        content: "I'm having trouble connecting right now. Please try again in a moment.",
        createdAt: new Date().toISOString(),
        isError: true,
      }, { skipDuplicate: false });
    } finally {
      isSending = false;
      setTyping(false);
      setInputEnabled(true);
      dom.messageInput.focus();
    }
  }

  async function syncLastAiMessageId(conversationId) {
    try {
      const data = await CoachAPI.getConversation(conversationId);
      const messages = (Array.isArray(data.messages) ? data.messages : [])
        .map(CoachAPI.normalizeMessage);
      const lastAi = [...messages].reverse().find((m) => m.role === "coach");
      if (!lastAi?.id) return;

      const coachEls = dom.messageList.querySelectorAll(".message--coach");
      const lastEl = coachEls[coachEls.length - 1];
      if (!lastEl) return;

      lastEl.dataset.messageId = lastAi.id;
      lastEl.querySelectorAll(".feedback-button").forEach((btn) => {
        btn.dataset.messageId = lastAi.id;
      });
    } catch {
      // Non-fatal — feedback may still work with slim response id.
    }
  }

  async function resolveFeedbackMessageId(messageEl) {
    const currentId = messageEl?.dataset?.messageId;
    if (!activeConversationId || !messageEl) return currentId;

    const bubbleText = messageEl.querySelector(".message__bubble")?.textContent?.trim();
    const data = await CoachAPI.getConversation(activeConversationId);
    const coachMessages = (Array.isArray(data.messages) ? data.messages : [])
      .map(CoachAPI.normalizeMessage)
      .filter((message) => message.role === "coach");

    const match = coachMessages.find((message) => message.id === currentId)
      ?? (bubbleText
        ? coachMessages.find((message) => message.content.trim() === bubbleText)
        : null)
      ?? coachMessages[coachMessages.length - 1];

    return match?.id ?? currentId;
  }

  async function submitFeedback(button) {
    const messageEl = button.closest(".message");
    const thumbs = button.dataset.feedback === "up";

    button.parentElement.querySelectorAll(".feedback-button").forEach((btn) => {
      btn.disabled = true;
      btn.classList.remove("is-selected");
    });
    button.classList.add("is-selected");

    try {
      const messageId = await resolveFeedbackMessageId(messageEl);
      if (!messageId) {
        throw new Error("Could not find this AI message on the server.");
      }

      if (messageEl) {
        messageEl.dataset.messageId = messageId;
        messageEl.querySelectorAll(".feedback-button").forEach((btn) => {
          btn.dataset.messageId = messageId;
        });
      }

      await CoachAPI.submitFeedback(messageId, thumbs);
      hideError();
    } catch (err) {
      button.parentElement.querySelectorAll(".feedback-button").forEach((btn) => {
        btn.disabled = false;
        btn.classList.remove("is-selected");
      });
      if (err.status === 401) {
        showLogin("Your session expired. Please sign in again.");
        return;
      }
      hideError();
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError("");
    dom.loginSubmit.disabled = true;
    dom.loginSubmit.textContent = "Signing in…";

    try {
      const data = await CoachAPI.login(
        dom.loginEmail.value.trim(),
        dom.loginPassword.value,
      );

      CoachAuth.save(data);

      if (!CoachAuth.hasPremiumAccess()) {
        CoachAuth.clear();
        setLoginError(
          "This account does not have PREMIUM_USER access. "
          + "Sign in with a premium user account to use the chat.",
        );
        return;
      }

      await bootChat();
    } catch (err) {
      setLoginError(err.message);
    } finally {
      dom.loginSubmit.disabled = false;
      dom.loginSubmit.textContent = "Sign in";
    }
  }

  function handleLogout() {
    CoachAuth.clear();
    activeConversationId = null;
    lastLoadedConversationId = null;
    conversationLoadSeq += 1;
    conversations = [];
    clearMessages();
    dom.loginPassword.value = "";
    setLoginError("");
    showLogin();
  }

  async function bootChat() {
    showApp();
    hideError();
    setTyping(false);
    setInputEnabled(true);
    autoResizeInput();

    await loadConversations();
    startNewChat();
    dom.messageInput.focus();
  }

  dom.loginForm.addEventListener("submit", handleLogin);
  dom.logoutButton.addEventListener("click", handleLogout);
  dom.newChatButton.addEventListener("click", startNewChat);

  dom.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage(dom.messageInput.value);
  });

  dom.messageInput.addEventListener("input", autoResizeInput);

  dom.messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!dom.sendButton.disabled) dom.chatForm.requestSubmit();
    }
  });

  dom.chatSuggestions.addEventListener("click", (e) => {
    const chip = e.target.closest(".suggestion-chip");
    if (!chip || chip.disabled) return;
    const prompt = chip.dataset.prompt;
    if (prompt) {
      dom.messageInput.value = prompt;
      autoResizeInput();
      dom.messageInput.focus();
    }
  });

  dom.messageList.addEventListener("click", (e) => {
    const button = e.target.closest(".feedback-button");
    if (button && !button.disabled) submitFeedback(button);
  });

  dom.errorDismiss.addEventListener("click", hideError);

  dom.sidebarToggle.addEventListener("click", () => {
    dom.sidebar.classList.toggle("is-open");
  });

  if (CoachAuth.isAuthenticated()) {
    if (!CoachAuth.hasPremiumAccess()) {
      CoachAuth.clear();
      showLogin("This account does not have PREMIUM_USER access.");
    } else {
      bootChat().catch((err) => {
        if (err.status === 401) {
          showLogin("Your session expired. Please sign in again.");
        } else {
          showApp();
          showError(err.message);
        }
      });
    }
  } else {
    showLogin();
  }
})();
