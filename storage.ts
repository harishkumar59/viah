// Storage layer for Sessions & Memory using Chrome storage API

import { Session, UserPreferences, PromptVersion } from './types.js';

// Storage keys
const STORAGE_KEYS = {
  SESSIONS: 'viah_sessions',           // Map of sessionId -> Session
  TAB_TO_SESSION: 'viah_tab_sessions', // Map of tabId -> sessionId
  PREFERENCES: 'viah_user_preferences', // UserPreferences object
} as const;

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

/**
 * Create a new session for a tab, or get existing session if one exists
 */
export async function createOrGetSession(tabId: number, topic: string): Promise<Session> {
  // Check if there's already an active session for this tab
  const existingSession = await getSessionByTabId(tabId);
  
  if (existingSession) {
    // If topic matches, return existing session
    if (existingSession.topic.toLowerCase().trim() === topic.toLowerCase().trim()) {
      return existingSession;
    }
    // If topic is different, create a new session for this tab
  }
  
  // Create new session
  const sessionId = `${tabId}_${Date.now()}`;
  const now = Date.now();
  
  const newSession: Session = {
    sessionId,
    tabId,
    topic: topic.trim(),
    createdAt: now,
    updatedAt: now,
    promptVersions: [],
  };
  
  // Save session
  await saveSession(newSession);
  
  // Update tab-to-session mapping
  const tabSessions = await getTabSessions();
  tabSessions[tabId] = sessionId;
  await chrome.storage.local.set({ [STORAGE_KEYS.TAB_TO_SESSION]: tabSessions });
  
  return newSession;
}

/**
 * Get session by session ID
 */
export async function getSession(sessionId: string): Promise<Session | null> {
  const sessions = await getAllSessions();
  return sessions[sessionId] || null;
}

/**
 * Get the active session for a specific tab
 */
export async function getSessionByTabId(tabId: number): Promise<Session | null> {
  const tabSessions = await getTabSessions();
  const sessionId = tabSessions[tabId];
  
  if (!sessionId) {
    return null;
  }
  
  return getSession(sessionId);
}

/**
 * Get current session for active tab
 */
export async function getCurrentSession(tabId: number): Promise<Session | null> {
  return getSessionByTabId(tabId);
}

/**
 * Append a new prompt version to a session
 */
export async function appendPromptVersion(
  sessionId: string,
  prompt: string,
  feedback?: string,
  notes?: string
): Promise<Session> {
  const session = await getSession(sessionId);
  
  if (!session) {
    throw new Error(`Session ${sessionId} not found`);
  }
  
  const nextVersion = session.promptVersions.length + 1;
  const newVersion: PromptVersion = {
    version: nextVersion,
    prompt: prompt.trim(),
    timestamp: Date.now(),
    feedback,
    notes,
  };
  
  session.promptVersions.push(newVersion);
  session.updatedAt = Date.now();
  
  await saveSession(session);
  
  return session;
}

/**
 * Get full prompt history for a session
 */
export async function getSessionHistory(sessionId: string): Promise<PromptVersion[]> {
  const session = await getSession(sessionId);
  return session?.promptVersions || [];
}

/**
 * Get the latest prompt version for a session
 */
export async function getLatestPrompt(sessionId: string): Promise<PromptVersion | null> {
  const history = await getSessionHistory(sessionId);
  return history.length > 0 ? history[history.length - 1] : null;
}

/**
 * Update feedback/notes for a specific prompt version
 */
export async function updatePromptVersion(
  sessionId: string,
  version: number,
  feedback?: string,
  notes?: string
): Promise<Session> {
  const session = await getSession(sessionId);
  
  if (!session) {
    throw new Error(`Session ${sessionId} not found`);
  }
  
  const versionIndex = session.promptVersions.findIndex(v => v.version === version);
  
  if (versionIndex === -1) {
    throw new Error(`Version ${version} not found in session ${sessionId}`);
  }
  
  if (feedback !== undefined) {
    session.promptVersions[versionIndex].feedback = feedback;
  }
  if (notes !== undefined) {
    session.promptVersions[versionIndex].notes = notes;
  }
  
  session.updatedAt = Date.now();
  await saveSession(session);
  
  return session;
}

/**
 * Delete a session
 */
export async function deleteSession(sessionId: string): Promise<void> {
  const sessions = await getAllSessions();
  const session = sessions[sessionId];
  
  if (session) {
    // Remove from tab mapping
    const tabSessions = await getTabSessions();
    if (tabSessions[session.tabId] === sessionId) {
      delete tabSessions[session.tabId];
      await chrome.storage.local.set({ [STORAGE_KEYS.TAB_TO_SESSION]: tabSessions });
    }
    
    // Remove session
    delete sessions[sessionId];
    await chrome.storage.local.set({ [STORAGE_KEYS.SESSIONS]: sessions });
  }
}

// ============================================================================
// USER PREFERENCES MANAGEMENT
// ============================================================================

/**
 * Get user preferences
 */
export async function getPreferences(): Promise<UserPreferences> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.PREFERENCES);
  return result[STORAGE_KEYS.PREFERENCES] || {};
}

/**
 * Update user preferences (merges with existing)
 */
export async function updatePreferences(updates: Partial<UserPreferences>): Promise<UserPreferences> {
  const current = await getPreferences();
  const updated = { ...current, ...updates };
  
  await chrome.storage.local.set({ [STORAGE_KEYS.PREFERENCES]: updated });
  
  return updated;
}

/**
 * Clear all user preferences
 */
export async function clearPreferences(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS.PREFERENCES);
}

// ============================================================================
// INTERNAL HELPERS
// ============================================================================

/**
 * Get all sessions
 */
async function getAllSessions(): Promise<Record<string, Session>> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.SESSIONS);
  return result[STORAGE_KEYS.SESSIONS] || {};
}

/**
 * Save a session
 */
async function saveSession(session: Session): Promise<void> {
  const sessions = await getAllSessions();
  sessions[session.sessionId] = session;
  await chrome.storage.local.set({ [STORAGE_KEYS.SESSIONS]: sessions });
}

/**
 * Get tab-to-session mapping
 */
async function getTabSessions(): Promise<Record<number, string>> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.TAB_TO_SESSION);
  return result[STORAGE_KEYS.TAB_TO_SESSION] || {};
}

/**
 * Clean up old sessions (optional utility)
 * Removes sessions older than specified days
 */
export async function cleanupOldSessions(daysOld: number = 30): Promise<number> {
  const sessions = await getAllSessions();
  const cutoffTime = Date.now() - (daysOld * 24 * 60 * 60 * 1000);
  let deleted = 0;
  
  for (const [sessionId, session] of Object.entries(sessions)) {
    if (session.updatedAt < cutoffTime) {
      await deleteSession(sessionId);
      deleted++;
    }
  }
  
  return deleted;
}

