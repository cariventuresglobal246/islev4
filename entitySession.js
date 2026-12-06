const ENTITY_SESSION_KEY = "entity_session";

export function setEntitySession(entity) {
  localStorage.setItem(ENTITY_SESSION_KEY, JSON.stringify(entity));
}

export function getEntitySession() {
  try {
    const raw = localStorage.getItem(ENTITY_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearEntitySession() {
  localStorage.removeItem(ENTITY_SESSION_KEY);
}
