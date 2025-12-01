// Data models for Sessions & Memory system

// A single prompt version with optional feedback
export interface PromptVersion {
  version: number;
  prompt: string;
  timestamp: number;
  feedback?: string;  // User feedback like "too slow", "good", etc.
  notes?: string;     // Additional notes about this version
}

// Session data for a specific tab/topic
export interface Session {
  sessionId: string;        // Unique ID: tabId_timestamp
  tabId: number;            // Chrome tab ID
  topic: string;            // Original topic/script
  createdAt: number;        // Timestamp when session was created
  updatedAt: number;        // Timestamp of last update
  promptVersions: PromptVersion[];  // All prompt versions (V1, V2, V3...)
}

// User preferences (persistent across all sessions)
export interface UserPreferences {
  videoDuration?: string;      // e.g., "30s", "60s", "2min"
  preferredStyle?: string;     // e.g., "fast-paced vlog", "cinematic with subtitles"
  language?: string;           // e.g., "en", "es", "fr"
  colorGrading?: string;       // e.g., "warm", "cool", "vibrant"
  pacing?: string;             // e.g., "fast", "medium", "slow"
  includeSubtitles?: boolean;
  styleNotes?: string;         // Free-form style notes
}

// ============================================================================
// CONVERSATION & MEMORY SYSTEM
// ============================================================================

// A single message in a conversation
export interface Message {
  id: string;              // Unique message ID
  role: 'user' | 'assistant';  // Who sent the message
  content: string;         // Message content
  timestamp: number;       // When the message was sent
}

// Conversation object
export interface Conversation {
  id: string;              // Unique conversation ID
  title: string;           // Conversation title (auto-generated or user-set)
  createdAt: number;       // When conversation was created
  updatedAt: number;       // Last update timestamp
  messages: Message[];     // All messages in the conversation
  summary?: string;       // Short summary of the conversation
  keyPoints?: string[];   // Important points from this conversation
}

// Conversation summary (for quick context)
export interface ConversationSummary {
  conversationId: string;
  summary: string;        // Short summary (1-2 sentences)
  keyPoints: string[];    // Important points or facts
  lastUpdated: number;    // When summary was last updated
}

// User-level memory (persistent facts across all conversations)
export interface UserMemory {
  facts: UserFact[];      // Stable facts about the user
  preferences: Record<string, any>;  // User preferences extracted from conversations
  lastUpdated: number;     // When memory was last updated
}

// A single fact about the user
export interface UserFact {
  id: string;             // Unique fact ID
  fact: string;           // The fact itself (e.g., "User prefers fast-paced videos")
  source: string;        // Which conversation this came from
  confidence: number;     // Confidence level (0-1)
  createdAt: number;      // When this fact was extracted
  lastReferenced: number; // When this fact was last used
}

