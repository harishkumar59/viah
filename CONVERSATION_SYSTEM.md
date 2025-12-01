# VIAH Conversation & Memory System

## Overview

VIAH now includes a comprehensive conversation and memory system that provides persistent chat history, automatic summarization, and long-term user memory - all stored locally without requiring any login or external services.

## Features

### 1. Persistent Conversations
- **Multiple Conversations**: Create and manage multiple conversation threads
- **Auto-Save**: All conversations are automatically saved locally
- **Restore on Open**: Last active conversation is restored when you reopen the extension
- **Conversation List**: Sidebar shows all conversations sorted by most recent
- **Delete Conversations**: Remove conversations you no longer need

### 2. Conversation Memory
- **Auto-Summarization**: Each conversation is automatically summarized as it grows
- **Key Points Extraction**: Important points from conversations are extracted
- **Context Awareness**: Agent uses conversation history when generating responses

### 3. User-Level Memory
- **Persistent Facts**: Stable facts about you are extracted and remembered
- **Preferences Learning**: Your preferences are learned from conversations
- **Cross-Conversation**: Memory persists across all conversations
- **Smart Retrieval**: Most relevant memories are used as context

## Data Models

### Conversation
```typescript
{
  id: string;              // Unique ID
  title: string;           // Auto-generated from first message
  createdAt: number;       // Timestamp
  updatedAt: number;       // Last update
  messages: Message[];      // All messages
  summary?: string;        // Auto-generated summary
  keyPoints?: string[];    // Important points
}
```

### Message
```typescript
{
  id: string;              // Unique message ID
  role: 'user' | 'assistant';
  content: string;         // Message text
  timestamp: number;       // When sent
}
```

### UserMemory
```typescript
{
  facts: UserFact[];       // Stable facts about user
  preferences: Record<string, any>;  // Learned preferences
  lastUpdated: number;
}
```

## Storage

All data is stored locally using Chrome's `chrome.storage.local` API:
- **Conversations**: `viah_conversations` (map of conversationId → Conversation)
- **Active Conversation**: `viah_active_conversation` (conversationId)
- **Summaries**: `viah_conv_summaries` (map of conversationId → Summary)
- **User Memory**: `viah_user_memory` (UserMemory object)

## How It Works

### When You Send a Message

1. **Message Saved**: Your message is added to the current conversation
2. **Context Built**: System loads:
   - Conversation history (last 5 messages)
   - Conversation summary
   - Key points
   - Relevant user facts (top 5)
   - User preferences
3. **Prompt Generated**: LLM generates response using all context
4. **Response Saved**: Assistant's response is added to conversation
5. **Memory Updated** (async):
   - Conversation summary is refreshed
   - User facts are extracted
   - Preferences are updated

### Memory Extraction

The system uses Gemini AI to:
- **Summarize Conversations**: Creates 1-2 sentence summaries
- **Extract Key Points**: Identifies 3-5 important points per conversation
- **Extract User Facts**: Identifies stable facts about you (preferences, interests, etc.)
- **Learn Preferences**: Updates your preferences based on what you say

### Context Building

When generating a prompt, the system builds context in this order:
1. Conversation summary and key points
2. Recent conversation history (last 5 messages)
3. Relevant user facts (top 5 by confidence and recency)
4. User preferences
5. Session history (if applicable)

## UI Components

### Conversations Sidebar
- **New Chat Button**: Creates a new conversation
- **Conversation List**: Shows all conversations with:
  - Title (auto-generated)
  - Last updated time
  - Delete button (on hover)
- **Active Indicator**: Highlights the current conversation

### Chat Area
- **Header**: Shows conversation title and memory indicator (🧠)
- **Messages**: Displays all messages with timestamps
- **Input**: Text area for typing messages
- **Generate Button**: Sends message and generates prompt

## API Functions

### Conversation Management
```typescript
createConversation(firstMessage?: string): Promise<Conversation>
getConversation(id: string): Promise<Conversation | null>
getActiveConversation(): Promise<Conversation | null>
setActiveConversation(id: string): Promise<void>
addMessage(conversationId, role, content): Promise<Conversation>
deleteConversation(id: string): Promise<void>
getConversationsSorted(): Promise<Conversation[]>
```

### Memory Management
```typescript
extractConversationSummary(conversation): Promise<string>
extractUserMemory(conversation): Promise<void>
buildMemoryContext(conversation): Promise<string>
getUserMemory(): Promise<UserMemory>
addUserFact(fact, source, confidence): Promise<UserMemory>
getRelevantUserFacts(limit): Promise<UserFact[]>
```

## Integration Points

### Before Generating Prompt
```typescript
// Load conversation
const conversation = await getActiveConversation();

// Build memory context
const memoryContext = await buildMemoryContext(conversation);

// Generate with context
const prompt = await generatePrompt(topic, conversation, ...);
```

### After Generating Prompt
```typescript
// Add messages to conversation
await addMessage(conversationId, 'user', userMessage);
await addMessage(conversationId, 'assistant', assistantResponse);

// Update memory (async)
extractConversationSummary(conversation).catch(console.error);
extractUserMemory(conversation).catch(console.error);
```

## Usage Examples

### Starting a New Conversation
1. Click "+ New Chat" button
2. Enter your message
3. Click "Generate Prompt & Apply"
4. Conversation is automatically created and saved

### Continuing a Conversation
1. Click on a conversation in the sidebar
2. Previous messages are displayed
3. Agent remembers the context
4. Continue chatting naturally

### Agent Remembers
- **Within Conversation**: Agent remembers everything you've said in the current conversation
- **Across Conversations**: Agent remembers your preferences and facts from all conversations
- **Long-term**: Memory persists even after closing and reopening the extension

## Technical Notes

- **Offline-First**: Everything works offline (except AI API calls)
- **No Authentication**: All data is stored locally, no accounts needed
- **Privacy**: Your conversations never leave your device (except for AI processing)
- **Performance**: Summaries and memory extraction happen asynchronously
- **Storage Limits**: Chrome storage has limits, but should handle hundreds of conversations

## Future Enhancements

Potential additions:
- Export/import conversations
- Search conversations
- Edit conversation titles
- Conversation tags/categories
- Memory confidence scores
- Manual memory editing
- Conversation analytics

