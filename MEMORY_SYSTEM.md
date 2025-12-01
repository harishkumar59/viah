# VIAH Sessions & Memory System

## Overview

The VIAH extension now includes a comprehensive Sessions & Memory system that tracks prompt history and user preferences to create context-aware, improved prompts over time.

## Architecture

### Data Models

**Session** (per tab/topic):
- `sessionId`: Unique identifier (`tabId_timestamp`)
- `tabId`: Chrome tab ID
- `topic`: Original topic/script entered by user
- `createdAt` / `updatedAt`: Timestamps
- `promptVersions`: Array of all generated prompts (V1, V2, V3...)

**PromptVersion**:
- `version`: Version number (1, 2, 3...)
- `prompt`: The generated prompt text
- `timestamp`: When it was created
- `feedback`: Optional user feedback (e.g., "too slow", "good")
- `notes`: Optional additional notes

**UserPreferences** (persistent across sessions):
- `videoDuration`: Preferred duration (e.g., "30s", "60s")
- `preferredStyle`: Style preference (e.g., "fast-paced vlog")
- `pacing`: "fast", "medium", or "slow"
- `colorGrading`: "warm", "cool", "vibrant", etc.
- `includeSubtitles`: Boolean
- `styleNotes`: Free-form style notes

### Storage Layer

Uses Chrome's `chrome.storage.local` API for persistent storage:
- Sessions stored in `viah_sessions` (map of sessionId → Session)
- Tab-to-session mapping in `viah_tab_sessions` (map of tabId → sessionId)
- User preferences in `viah_user_preferences` (UserPreferences object)

## API Functions

### Session Management

```typescript
// Create or get existing session for a tab
createOrGetSession(tabId: number, topic: string): Promise<Session>

// Get session by ID
getSession(sessionId: string): Promise<Session | null>

// Get active session for a tab
getCurrentSession(tabId: number): Promise<Session | null>
getSessionByTabId(tabId: number): Promise<Session | null>

// Append new prompt version
appendPromptVersion(
  sessionId: string,
  prompt: string,
  feedback?: string,
  notes?: string
): Promise<Session>

// Get prompt history
getSessionHistory(sessionId: string): Promise<PromptVersion[]>

// Get latest prompt
getLatestPrompt(sessionId: string): Promise<PromptVersion | null>

// Update feedback/notes for a version
updatePromptVersion(
  sessionId: string,
  version: number,
  feedback?: string,
  notes?: string
): Promise<Session>

// Delete a session
deleteSession(sessionId: string): Promise<void>
```

### User Preferences

```typescript
// Get preferences
getPreferences(): Promise<UserPreferences>

// Update preferences (merges with existing)
updatePreferences(updates: Partial<UserPreferences>): Promise<UserPreferences>

// Clear all preferences
clearPreferences(): Promise<void>
```

## Integration Flow

### When User Generates a Prompt

1. **Load Context**:
   - Get/create session for current tab
   - Load user preferences
   - Get previous prompt versions from session

2. **Generate Prompt**:
   - Pass topic, session history, and preferences to `generatePrompt()`
   - LLM receives context including:
     - Previous prompt versions
     - User feedback on previous versions
     - User preferences (duration, style, etc.)
   - LLM generates improved prompt

3. **Save Result**:
   - Save new prompt as next version in session
   - Update version display in UI

### Context Building

The system builds rich context for the LLM:

```
Previous prompt version (V1):
[Previous prompt text]

User feedback on previous version: too slow

User preferences:
Duration: 30s
Style: fast-paced vlog
Pacing: fast
Include subtitles: Yes

This is version 2. Please create an improved version...
```

## UI Features

### Version Display
- Shows current prompt version (e.g., "Version 3")
- Appears at top of popup when session is active
- Updates automatically after each generation

### Preferences Panel
- Collapsible panel (click "⚙️ Preferences" to toggle)
- Fields for:
  - Video Duration (dropdown)
  - Preferred Style (text input)
  - Pacing (dropdown)
  - Color Grading (dropdown)
  - Include Subtitles (checkbox)
  - Style Notes (textarea)
- "Save Preferences" button to persist settings

## Usage Examples

### Basic Usage
1. User enters topic: "Coffee tutorial"
2. Clicks "Generate Prompt & Apply"
3. System creates session, generates V1, saves it
4. User generates again → System loads V1, generates improved V2
5. Each version builds on previous ones

### With Preferences
1. User opens Preferences panel
2. Sets: Duration=30s, Style="fast-paced vlog", Pacing=fast
3. Saves preferences
4. All future prompts incorporate these preferences

### Session Management
- Each browser tab gets its own session
- If user changes topic in same tab, new session is created
- Sessions persist across browser restarts
- Old sessions can be cleaned up (30+ days by default)

## Future Enhancements

Potential additions:
- Add feedback UI for each prompt version
- Show full prompt history in a panel
- Export/import sessions
- Session analytics (which versions worked best)
- A/B testing different prompt styles
- Learning from user corrections

## Technical Notes

- Uses ES6 modules (requires `type="module"` in script tag)
- All storage is local to the extension
- No data is sent to external servers (except Gemini API for prompt generation)
- Sessions are keyed by tab ID for easy lookup
- Preferences are global across all tabs

