// Conversation storage layer for persistent chat system

import { Conversation, Message, ConversationSummary, UserMemory, UserFact } from './types.js';

// Storage keys
const STORAGE_KEYS = {
  CONVERSATIONS: 'viah_conversations',           // Map of conversationId -> Conversation
  ACTIVE_CONVERSATION: 'viah_active_conversation', // ID of currently active conversation
  CONVERSATION_SUMMARIES: 'viah_conv_summaries',  // Map of conversationId -> ConversationSummary
  USER_MEMORY: 'viah_user_memory',               // UserMemory object
} as const;

// ============================================================================
// CONVERSATION MANAGEMENT
// ============================================================================

/**
 * Create a new conversation
 */
export async function createConversation(firstMessage?: string): Promise<Conversation> {
  const conversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = Date.now();
  
  const title = firstMessage 
    ? generateTitleFromMessage(firstMessage)
    : 'New Conversation';
  
  const conversation: Conversation = {
    id: conversationId,
    title,
    createdAt: now,
    updatedAt: now,
    messages: [],
    summary: undefined,
    keyPoints: [],
  };
  
  // If there's a first message, add it
  if (firstMessage) {
    const message: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      role: 'user',
      content: firstMessage,
      timestamp: now,
    };
    conversation.messages.push(message);
  }
  
  await saveConversation(conversation);
  await setActiveConversation(conversationId);
  
  return conversation;
}

/**
 * Get a conversation by ID
 */
export async function getConversation(conversationId: string): Promise<Conversation | null> {
  const conversations = await getAllConversations();
  return conversations[conversationId] || null;
}

/**
 * Get all conversations
 */
export async function getAllConversations(): Promise<Record<string, Conversation>> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.CONVERSATIONS);
  return result[STORAGE_KEYS.CONVERSATIONS] || {};
}

/**
 * Get the active conversation
 */
export async function getActiveConversation(): Promise<Conversation | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.ACTIVE_CONVERSATION);
  const activeId = result[STORAGE_KEYS.ACTIVE_CONVERSATION];
  
  if (!activeId) {
    return null;
  }
  
  return getConversation(activeId);
}

/**
 * Set the active conversation
 */
export async function setActiveConversation(conversationId: string): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVE_CONVERSATION]: conversationId });
}

/**
 * Add a message to a conversation
 */
export async function addMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string
): Promise<Conversation> {
  const conversation = await getConversation(conversationId);
  
  if (!conversation) {
    throw new Error(`Conversation ${conversationId} not found`);
  }
  
  const message: Message = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    role,
    content,
    timestamp: Date.now(),
  };
  
  conversation.messages.push(message);
  conversation.updatedAt = Date.now();
  
  // Update title if it's the first user message
  if (conversation.messages.length === 1 && role === 'user') {
    conversation.title = generateTitleFromMessage(content);
  }
  
  await saveConversation(conversation);
  
  return conversation;
}

/**
 * Update conversation title
 */
export async function updateConversationTitle(
  conversationId: string,
  title: string
): Promise<Conversation> {
  const conversation = await getConversation(conversationId);
  
  if (!conversation) {
    throw new Error(`Conversation ${conversationId} not found`);
  }
  
  conversation.title = title.trim();
  conversation.updatedAt = Date.now();
  
  await saveConversation(conversation);
  
  return conversation;
}

/**
 * Delete a conversation
 */
export async function deleteConversation(conversationId: string): Promise<void> {
  const conversations = await getAllConversations();
  delete conversations[conversationId];
  
  await chrome.storage.local.set({ [STORAGE_KEYS.CONVERSATIONS]: conversations });
  
  // Delete summary
  await deleteConversationSummary(conversationId);
  
  // If this was the active conversation, clear it
  const active = await getActiveConversation();
  if (active?.id === conversationId) {
    await chrome.storage.local.remove(STORAGE_KEYS.ACTIVE_CONVERSATION);
  }
}

/**
 * Get conversations sorted by most recent
 */
export async function getConversationsSorted(): Promise<Conversation[]> {
  const conversations = await getAllConversations();
  return Object.values(conversations).sort((a, b) => b.updatedAt - a.updatedAt);
}

// ============================================================================
// CONVERSATION SUMMARIES
// ============================================================================

/**
 * Get conversation summary
 */
export async function getConversationSummary(conversationId: string): Promise<ConversationSummary | null> {
  const summaries = await getAllSummaries();
  return summaries[conversationId] || null;
}

/**
 * Update conversation summary
 */
export async function updateConversationSummary(
  conversationId: string,
  summary: string,
  keyPoints: string[] = []
): Promise<void> {
  const summaries = await getAllSummaries();
  
  summaries[conversationId] = {
    conversationId,
    summary: summary.trim(),
    keyPoints,
    lastUpdated: Date.now(),
  };
  
  await chrome.storage.local.set({ [STORAGE_KEYS.CONVERSATION_SUMMARIES]: summaries });
  
  // Also update the summary in the conversation object
  const conversation = await getConversation(conversationId);
  if (conversation) {
    conversation.summary = summary.trim();
    conversation.keyPoints = keyPoints;
    await saveConversation(conversation);
  }
}

/**
 * Delete conversation summary
 */
async function deleteConversationSummary(conversationId: string): Promise<void> {
  const summaries = await getAllSummaries();
  delete summaries[conversationId];
  await chrome.storage.local.set({ [STORAGE_KEYS.CONVERSATION_SUMMARIES]: summaries });
}

/**
 * Get all summaries
 */
async function getAllSummaries(): Promise<Record<string, ConversationSummary>> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.CONVERSATION_SUMMARIES);
  return result[STORAGE_KEYS.CONVERSATION_SUMMARIES] || {};
}

// ============================================================================
// USER MEMORY
// ============================================================================

/**
 * Get user memory
 */
export async function getUserMemory(): Promise<UserMemory> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.USER_MEMORY);
  return result[STORAGE_KEYS.USER_MEMORY] || {
    facts: [],
    preferences: {},
    lastUpdated: Date.now(),
  };
}

/**
 * Add a fact to user memory
 */
export async function addUserFact(
  fact: string,
  source: string,
  confidence: number = 0.8
): Promise<UserMemory> {
  const memory = await getUserMemory();
  
  const userFact: UserFact = {
    id: `fact_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    fact: fact.trim(),
    source,
    confidence,
    createdAt: Date.now(),
    lastReferenced: Date.now(),
  };
  
  memory.facts.push(userFact);
  memory.lastUpdated = Date.now();
  
  await chrome.storage.local.set({ [STORAGE_KEYS.USER_MEMORY]: memory });
  
  return memory;
}

/**
 * Update user preferences in memory
 */
export async function updateUserMemoryPreferences(
  preferences: Record<string, any>
): Promise<UserMemory> {
  const memory = await getUserMemory();
  
  memory.preferences = { ...memory.preferences, ...preferences };
  memory.lastUpdated = Date.now();
  
  await chrome.storage.local.set({ [STORAGE_KEYS.USER_MEMORY]: memory });
  
  return memory;
}

/**
 * Get relevant user facts (for context)
 */
export async function getRelevantUserFacts(limit: number = 10): Promise<UserFact[]> {
  const memory = await getUserMemory();
  
  // Sort by confidence and recency
  return memory.facts
    .sort((a, b) => {
      // Prioritize high confidence and recently referenced
      const scoreA = a.confidence * 0.7 + (Date.now() - a.lastReferenced) / 1000000 * 0.3;
      const scoreB = b.confidence * 0.7 + (Date.now() - b.lastReferenced) / 1000000 * 0.3;
      return scoreB - scoreA;
    })
    .slice(0, limit);
}

/**
 * Mark fact as referenced
 */
export async function markFactReferenced(factId: string): Promise<void> {
  const memory = await getUserMemory();
  const fact = memory.facts.find(f => f.id === factId);
  
  if (fact) {
    fact.lastReferenced = Date.now();
    await chrome.storage.local.set({ [STORAGE_KEYS.USER_MEMORY]: memory });
  }
}

// ============================================================================
// INTERNAL HELPERS
// ============================================================================

/**
 * Save a conversation
 */
async function saveConversation(conversation: Conversation): Promise<void> {
  const conversations = await getAllConversations();
  conversations[conversation.id] = conversation;
  await chrome.storage.local.set({ [STORAGE_KEYS.CONVERSATIONS]: conversations });
}

/**
 * Generate a title from the first message
 */
function generateTitleFromMessage(message: string): string {
  // Take first 50 characters, clean up, and add ellipsis if needed
  const cleaned = message.trim().replace(/\n/g, ' ').substring(0, 50);
  return cleaned.length < message.length ? cleaned + '...' : cleaned;
}

