import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRightFromBracket } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "./AuthContext";
import { getLiveAccessToken } from "./authToken";

const API_URL = (import.meta.env.VITE_API_URL || '').trim();

function normalizeMessages(messages) {
  if (Array.isArray(messages)) return messages;
  if (typeof messages === "string") {
    try {
      const parsed = JSON.parse(messages);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function buildSnippet(chat) {
  if (chat?.snippet) return chat.snippet;
  const messages = normalizeMessages(chat?.messages);
  const firstUserMessage = messages.find((message) => message?.role === "user" && message?.content);
  return firstUserMessage?.content || "No preview available.";
}

function SavedChat() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [savedChats, setSavedChats] = useState([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedChat, setSelectedChat] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [error, setError] = useState("");

  const getAccessToken = async () => {
    const token = await getLiveAccessToken();
    if (!token) {
      navigate("/login", { replace: true });
      throw new Error("Missing authentication token");
    }
    return token;
  };

  const loadCsrfToken = async () => {
    const response = await fetch(`${API_URL}/api/csrf-token`, {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch CSRF token (${response.status})`);
    }

    const data = await response.json();
    const nextToken = data?.csrfToken || "";
    setCsrfToken(nextToken);
    return nextToken;
  };

  const fetchSavedChats = async () => {
    try {
      setLoading(true);
      setError("");
      const token = await getAccessToken();
      const response = await fetch(`${API_URL}/api/chat/saved`, {
        credentials: "include",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(`Failed to load saved chats (${response.status})`);
      }

      const data = await response.json();
      setSavedChats(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load saved chats:", err);
      setError(err.message || "Failed to load saved chats.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    let active = true;

    const load = async () => {
      try {
        await loadCsrfToken();
        if (active) {
          await fetchSavedChats();
        }
      } catch (err) {
        console.error("Saved chats init failed:", err);
        if (active) {
          setError(err.message || "Unable to initialize saved chats.");
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [authLoading, user, navigate]);

  const handleDeleteChat = async (chatId) => {
    try {
      setDeletingId(chatId);
      setError("");

      const token = await getAccessToken();
      const nextCsrfToken = csrfToken || (await loadCsrfToken());

      const response = await fetch(`${API_URL}/api/chat/delete`, {
        method: "DELETE",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": nextCsrfToken,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ chatId }),
      });

      if (response.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || `Delete failed (${response.status})`);
      }

      setSavedChats((current) => current.filter((chat) => chat.id !== chatId));
      if (selectedChat?.id === chatId) {
        setSelectedChat(null);
      }
    } catch (err) {
      console.error("Delete error:", err);
      setError(err.message || "Failed to delete saved chat.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleRestoreChat = (chat) => {
    navigate("/chat", {
      state: {
        restoredChat: {
          id: chat.id,
          messages: normalizeMessages(chat.messages),
          title: chat.title,
        },
      },
    });
  };

  if (loading || authLoading) {
    return (
      <div className="saved-chats-shell">
        <div className="saved-chats-loading">Loading chats...</div>
        <style>{styles}</style>
      </div>
    );
  }

  return (
    <div className="saved-chats-shell">
      <div className="saved-chats-panel">
        <div className="saved-chats-header">
          <div>
            <h1 className="saved-chats-title">Saved Chats</h1>
            <div className="saved-chats-subtitle">{user?.email || "Your saved conversations"}</div>
          </div>

          <div className="saved-chats-actions">
            <button
              type="button"
              className="saved-chats-text-button"
              onClick={() => setIsEditMode((current) => !current)}
            >
              {isEditMode ? "Done" : "Edit"}
            </button>

            <button
              type="button"
              className="saved-chats-icon-button"
              onClick={() => navigate("/chat")}
              aria-label="Back to chat"
            >
              <FontAwesomeIcon icon={faArrowRightFromBracket} />
            </button>
          </div>
        </div>

        {error ? <div className="saved-chats-error">{error}</div> : null}

        <div className="saved-chats-list">
          {savedChats.length === 0 ? (
            <div className="saved-chats-empty">
              No saved chats yet. Start a conversation in the chat section.
            </div>
          ) : (
            savedChats.map((chat) => (
              <div
                key={chat.id}
                className="saved-chat-item"
                onClick={() => setSelectedChat(chat)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedChat(chat);
                  }
                }}
              >
                <div className="chat-icon">Chat</div>

                <div className="saved-chat-content">
                  <div className="saved-chat-title">{chat.title || "Untitled chat"}</div>
                  <div className="saved-chat-snippet">{buildSnippet(chat)}</div>
                  <div className="saved-chat-time">
                    {chat.updated_at ? new Date(chat.updated_at).toLocaleString() : "Unknown update time"}
                  </div>
                </div>

                {isEditMode ? (
                  <div className="saved-chat-buttons" onClick={(event) => event.stopPropagation()}>
                    <button
                      type="button"
                      className="saved-chat-button saved-chat-button-restore"
                      onClick={() => handleRestoreChat(chat)}
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      className="saved-chat-button saved-chat-button-delete"
                      onClick={() => handleDeleteChat(chat.id)}
                      disabled={deletingId === chat.id}
                    >
                      {deletingId === chat.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </div>

      {selectedChat ? (
        <div className="saved-chat-modal" onClick={() => setSelectedChat(null)}>
          <div className="saved-chat-modal-card" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="saved-chat-modal-close"
              onClick={() => setSelectedChat(null)}
            >
              X
            </button>

            <h2 className="saved-chat-modal-title">{selectedChat.title || "Untitled chat"}</h2>

            <div className="saved-chat-modal-messages">
              {normalizeMessages(selectedChat.messages).length === 0 ? (
                <div className="saved-chat-empty">No messages saved for this chat.</div>
              ) : (
                normalizeMessages(selectedChat.messages).map((message, index) => (
                  <div
                    key={`${selectedChat.id}-${index}`}
                    className={`saved-chat-message saved-chat-message-${message?.role === "user" ? "user" : "assistant"}`}
                  >
                    <div>{message?.content || ""}</div>
                    {message?.fileUrl ? (
                      <div className="saved-chat-attachment">
                        {/\.(jpg|jpeg|png|gif|webp)$/i.test(message.fileUrl) ? (
                          <img
                            src={message.fileUrl}
                            alt="Uploaded content"
                            className="saved-chat-image"
                          />
                        ) : (
                          <a href={message.fileUrl} target="_blank" rel="noreferrer">
                            View file
                          </a>
                        )}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      <style>{styles}</style>
    </div>
  );
}

const styles = `
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #0b1220;
  }

  .saved-chats-shell {
    position: fixed;
    inset: 0;
    width: 100%;
    min-height: 100vh;
    min-height: 100dvh;
    background:
      radial-gradient(circle at top, rgba(37, 99, 235, 0.26), transparent 36%),
      linear-gradient(180deg, #0b1220 0%, #121a2b 100%);
    color: white;
    padding: 0;
    overflow: hidden;
    overflow-x: hidden;
    z-index: 1;
  }

  .saved-chats-panel {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    border-radius: 0;
    border: none;
    background: rgba(15, 23, 42, 0.82);
    backdrop-filter: blur(18px);
    box-shadow: none;
    overflow: hidden;
  }

  .saved-chats-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 24px 28px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.16);
    position: sticky;
    top: 0;
    z-index: 2;
    background: rgba(15, 23, 42, 0.94);
    backdrop-filter: blur(18px);
  }

  .saved-chats-title {
    margin: 0;
    font-size: clamp(1.8rem, 3vw, 2.3rem);
  }

  .saved-chats-subtitle {
    margin-top: 6px;
    color: #9fb0cc;
    font-size: 0.95rem;
  }

  .saved-chats-actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .saved-chats-text-button,
  .saved-chats-icon-button,
  .saved-chat-button {
    border: none;
    border-radius: 999px;
    cursor: pointer;
    font: inherit;
    font-weight: 700;
    transition: transform 160ms ease, opacity 160ms ease, background 160ms ease;
  }

  .saved-chats-text-button,
  .saved-chats-icon-button {
    padding: 10px 14px;
    color: white;
    background: rgba(30, 41, 59, 0.88);
  }

  .saved-chats-icon-button {
    width: 42px;
    height: 42px;
    display: grid;
    place-items: center;
  }

  .saved-chats-text-button:hover,
  .saved-chats-icon-button:hover,
  .saved-chat-button:hover {
    transform: translateY(-1px);
  }

  .saved-chats-loading,
  .saved-chats-empty {
    width: 100%;
    padding: 48px 24px;
    text-align: center;
    background: rgba(15, 23, 42, 0.76);
    color: #cbd5e1;
  }

  .saved-chats-loading {
    min-height: 100vh;
    min-height: 100dvh;
    display: grid;
    place-items: center;
  }

  .saved-chats-error {
    margin: 20px 28px 0;
    padding: 14px 16px;
    border-radius: 16px;
    border: 1px solid rgba(248, 113, 113, 0.25);
    background: rgba(127, 29, 29, 0.24);
    color: #fecaca;
  }

  .saved-chats-list {
    padding: 20px 24px 24px;
    display: grid;
    gap: 14px;
    flex: 1 1 auto;
    overflow: auto;
    align-content: start;
  }

  .saved-chat-item {
    width: 100%;
    text-align: left;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 18px;
    border: 1px solid rgba(148, 163, 184, 0.16);
    border-radius: 22px;
    background: rgba(30, 41, 59, 0.82);
    color: white;
    cursor: pointer;
  }

  .saved-chat-item:hover {
    background: rgba(37, 99, 235, 0.18);
  }

  .chat-icon {
    flex: 0 0 54px;
    width: 54px;
    height: 54px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: linear-gradient(135deg, #2563eb, #38bdf8);
    font-weight: 800;
  }

  .saved-chat-content {
    flex: 1 1 auto;
    min-width: 0;
  }

  .saved-chat-title {
    font-size: 1.05rem;
    font-weight: 700;
  }

  .saved-chat-snippet,
  .saved-chat-time {
    margin-top: 6px;
    color: #a5b4cf;
  }

  .saved-chat-snippet {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .saved-chat-time {
    font-size: 0.85rem;
  }

  .saved-chat-buttons {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }

  .saved-chat-button {
    padding: 10px 14px;
    color: white;
  }

  .saved-chat-button-restore {
    background: #2563eb;
  }

  .saved-chat-button-delete {
    background: #dc2626;
  }

  .saved-chat-button:disabled {
    cursor: wait;
    opacity: 0.75;
  }

  .saved-chat-modal {
    position: fixed;
    inset: 0;
    z-index: 1200;
    display: grid;
    place-items: center;
    padding: 24px;
    background: rgba(2, 6, 23, 0.7);
  }

  .saved-chat-modal-card {
    position: relative;
    width: min(760px, 100%);
    max-height: 80vh;
    overflow: auto;
    border-radius: 24px;
    background: #0f172a;
    border: 1px solid rgba(148, 163, 184, 0.2);
    padding: 24px;
    box-shadow: 0 22px 56px rgba(2, 6, 23, 0.55);
  }

  .saved-chat-modal-close {
    position: absolute;
    top: 18px;
    right: 18px;
    border: none;
    border-radius: 999px;
    width: 34px;
    height: 34px;
    background: rgba(30, 41, 59, 0.9);
    color: white;
    cursor: pointer;
  }

  .saved-chat-modal-title {
    margin: 0 42px 22px 0;
    font-size: 1.4rem;
  }

  .saved-chat-modal-messages {
    display: grid;
    gap: 12px;
  }

  .saved-chat-message {
    max-width: 82%;
    padding: 14px;
    border-radius: 18px;
    line-height: 1.5;
  }

  .saved-chat-message-user {
    justify-self: end;
    background: #2563eb;
  }

  .saved-chat-message-assistant {
    justify-self: start;
    background: #1e293b;
  }

  .saved-chat-attachment {
    margin-top: 10px;
  }

  .saved-chat-image {
    max-width: min(280px, 100%);
    border-radius: 14px;
    display: block;
  }

  .saved-chat-empty {
    color: #cbd5e1;
    min-height: 240px;
    display: grid;
    place-items: center;
  }

  @media (max-width: 720px) {
    .saved-chats-header {
      padding: 20px;
      flex-direction: column;
      align-items: stretch;
    }

    .saved-chats-actions {
      justify-content: space-between;
    }

    .saved-chats-list {
      padding: 16px;
    }

    .saved-chat-item {
      flex-wrap: wrap;
    }

    .saved-chat-buttons {
      width: 100%;
      margin-left: 0;
    }

    .saved-chat-button {
      flex: 1 1 0;
    }

    .saved-chat-message {
      max-width: 100%;
    }
  }
`;

export default SavedChat;
