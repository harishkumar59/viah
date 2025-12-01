# VIAH — Video AI Helper

A Chrome extension that acts as an intelligent AI assistant for AI video generation tools. VIAH takes your topic or script, generates optimized prompts using Google's Gemini AI, and automatically fills them into your favorite AI video generation tool. It features a comprehensive conversation system with persistent memory, session management, and customizable preferences.

## ✨ Features

### Core Features
- 🎯 **Smart Prompt Generation**: Transforms simple topics into detailed, production-ready video generation prompts using Gemini AI
- 🔄 **Auto-Injection**: Automatically detects and fills input fields on AI video tool pages (supports standard inputs, textareas, and contenteditable divs)
- 🎨 **Modern UI**: Clean, resizable interface with collapsible sidebar and preferences panel
- ⚡ **Fast & Efficient**: Lightweight extension with minimal overhead

### Advanced Features

#### 💬 Conversation System
- **Multiple Conversations**: Create and manage multiple conversation threads
- **Persistent History**: All conversations are automatically saved locally
- **Auto-Restore**: Last active conversation is restored when you reopen the extension
- **Conversation List**: Sidebar shows all conversations sorted by most recent activity
- **Memory Indicator**: Visual indicator (🧠) shows when the agent has memory of a conversation

#### 🧠 Memory & Learning
- **Auto-Summarization**: Each conversation is automatically summarized as it grows
- **Key Points Extraction**: Important points from conversations are extracted and stored
- **User Memory**: Stable facts about you are extracted and remembered across all conversations
- **Context Awareness**: Agent uses conversation history, summaries, and user facts when generating prompts
- **Preference Learning**: Your preferences are learned from conversations automatically

#### 📝 Session Management
- **Version Tracking**: Track multiple versions of prompts (V1, V2, V3...)
- **Session History**: Each browser tab gets its own session tied to a specific topic
- **Prompt Evolution**: Each new prompt builds on previous versions with context
- **Feedback Support**: Add feedback to improve future prompt versions

#### ⚙️ User Preferences
- **Video Duration**: Set preferred duration (15s, 30s, 60s, 2min, 5min)
- **Style Preferences**: Customize preferred style (e.g., "fast-paced vlog", "cinematic")
- **Pacing Control**: Choose fast, medium, or slow pacing
- **Color Grading**: Select warm, cool, vibrant, muted, or natural color grading
- **Subtitles**: Toggle subtitle inclusion
- **Style Notes**: Add free-form style preferences
- **Persistent Settings**: Preferences are saved and applied to all future prompts

#### 🎛️ UI Features
- **Resizable Popup**: Drag to resize from right, bottom, or corner
- **Collapsible Sidebar**: Show/hide conversation history
- **Preferences Panel**: Expandable preferences section with smooth scrolling
- **Status Updates**: Real-time status messages for all operations
- **Version Display**: Shows current prompt version number

## 🚀 Installation

### Development Setup

1. **Clone or download this repository**

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Build the extension:**
   ```bash
   npm run build
   ```

4. **Add extension icons:**
   - Create or download three icon files (16x16, 48x48, 128x128 pixels)
   - Place them in the `icons/` folder as:
     - `icon16.png`
     - `icon48.png`
     - `icon128.png`

5. **Load in Chrome:**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the `dist` folder from this project

For more detailed setup instructions, see [SETUP.md](./SETUP.md).

## 📖 Usage

### Basic Usage

1. Open your favorite AI video generation tool (e.g., Comet, Runway, Pika, etc.) in a Chrome tab
2. Click the VIAH extension icon in your Chrome toolbar
3. Enter your topic or message in the textarea (e.g., "Create a video about coffee making")
4. Click "Send" or press `Ctrl+Enter` (or `Cmd+Enter` on Mac)
5. VIAH will generate an optimized prompt using Gemini AI with context from:
   - Current conversation history
   - Conversation summaries and key points
   - Your user preferences
   - Previous prompt versions in the session
   - Your learned preferences and facts
6. The prompt is automatically injected into the tool's input field

### Managing Conversations

- **New Conversation**: Click the "+ New Chat" button in the sidebar
- **Switch Conversations**: Click on any conversation in the sidebar to switch
- **View History**: Click "☰ History" to toggle the sidebar visibility
- **Delete Conversation**: Hover over a conversation and click the "×" button

### Setting Preferences

1. Click "⚙️ Preferences" to expand the preferences panel
2. Configure your preferences:
   - Video Duration
   - Preferred Style
   - Pacing
   - Color Grading
   - Include Subtitles
   - Style Notes
3. Click "Save Preferences" to persist your settings

### Session & Version Management

- Each browser tab has its own session tied to a specific topic
- Generating a new prompt creates version 1 (V1)
- Generating again creates version 2 (V2), which builds on V1 with context
- The version number is displayed above the input field
- Changing the topic in the same tab creates a new session

## ⚙️ Configuration

### AI API Setup

VIAH uses Google's Gemini AI by default. The API key is currently configured in `popup.ts`.

**⚠️ Security Note**: For production use, consider implementing secure key management. See [SECURITY.md](./SECURITY.md) for details.

To change the AI provider or model:

1. Open `popup.ts`
2. Find the `generatePrompt` function
3. Update the API configuration:
   ```typescript
   const GEMINI_API_KEY = 'your-api-key-here';
   const GEMINI_MODEL = 'gemini-2.5-flash'; // or 'gemini-1.5-pro' for better quality
   ```

### Content Script Customization

If VIAH doesn't detect input fields on a specific website:

1. Open `contentScript.ts`
2. Add custom selectors to the `COMMON_SELECTORS` object
3. Rebuild: `npm run build`
4. Reload the extension

## 🏗️ Architecture

### Core Components

1. **Popup (`popup.ts`)**: Main UI and prompt generation logic
2. **Content Script (`contentScript.ts`)**: Detects and injects prompts into web pages
3. **Background Service Worker (`background.ts`)**: Handles extension lifecycle events
4. **Storage Layer (`storage.ts`)**: Manages sessions and user preferences
5. **Conversation Storage (`conversationStorage.ts`)**: Manages conversations and memory
6. **Memory Extraction (`memoryExtraction.ts`)**: Extracts summaries and user facts using AI

### Data Storage

All data is stored locally using Chrome's `chrome.storage.local` API:

- **Sessions**: `viah_sessions` (map of sessionId → Session)
- **Tab Sessions**: `viah_tab_sessions` (map of tabId → sessionId)
- **Preferences**: `viah_user_preferences` (UserPreferences object)
- **Conversations**: `viah_conversations` (map of conversationId → Conversation)
- **Active Conversation**: `viah_active_conversation` (conversationId)
- **Conversation Summaries**: `viah_conv_summaries` (map of conversationId → Summary)
- **User Memory**: `viah_user_memory` (UserMemory object)

### Context Building

When generating a prompt, the system builds rich context:

1. Conversation summary and key points
2. Recent conversation history (last 5 messages)
3. Relevant user facts (top 5 by confidence and recency)
4. User preferences (duration, style, pacing, etc.)
5. Session history (previous prompt versions with feedback)

## 📁 Project Structure

```
viah/
├── manifest.json              # Chrome extension manifest (Manifest V3)
├── popup.html                # Extension popup UI structure
├── popup.ts                  # Popup logic, prompt generation, UI management
├── contentScript.ts          # Script that injects prompts into pages
├── background.ts             # Service worker for background tasks
├── storage.ts                # Session and preferences storage layer
├── conversationStorage.ts    # Conversation and memory storage layer
├── memoryExtraction.ts       # AI-powered memory and summary extraction
├── types.ts                  # TypeScript type definitions
├── styles.css                # Popup styling
├── tsconfig.json             # TypeScript configuration
├── package.json              # Dependencies and scripts
├── icons/                    # Extension icons (16x16, 48x48, 128x128)
├── scripts/                  # Build scripts
│   └── copy-files.js         # Copies static files to dist/
├── dist/                     # Built files (generated by npm run build)
├── README.md                 # This file
├── SETUP.md                  # Detailed setup instructions
├── SECURITY.md               # Security notes
├── MEMORY_SYSTEM.md          # Memory system documentation
└── CONVERSATION_SYSTEM.md    # Conversation system documentation
```

## 🔧 Development

### Available Scripts

- **Build**: `npm run build` - Compiles TypeScript and copies files to `dist/`
- **Watch**: `npm run watch` - Compiles TypeScript in watch mode
- **Clean**: `npm run clean` - Removes the `dist/` folder

### Development Workflow

1. Make changes to TypeScript files
2. Run `npm run build` (or `npm run watch` for automatic rebuilds)
3. Reload the extension in Chrome (`chrome://extensions/` → click reload icon)
4. Test your changes

### TypeScript

The project uses TypeScript for type safety. Configuration is in `tsconfig.json`.

## 🌐 Browser Compatibility

- ✅ Chrome (Manifest V3)
- ✅ Edge (Chromium-based)
- ❌ Firefox (uses different extension system)

## 📚 Documentation

For more detailed information:

- **[SETUP.md](./SETUP.md)**: Detailed setup and configuration guide
- **[SECURITY.md](./SECURITY.md)**: Security considerations and recommendations
- **[MEMORY_SYSTEM.md](./MEMORY_SYSTEM.md)**: Detailed documentation of the memory system
- **[CONVERSATION_SYSTEM.md](./CONVERSATION_SYSTEM.md)**: Detailed documentation of the conversation system

## 🔒 Privacy

- **Local Storage**: All data is stored locally on your device
- **No Authentication**: No accounts or external services required (except AI API)
- **Conversation Privacy**: Your conversations never leave your device (except for AI processing)
- **Offline Support**: All features work offline except AI API calls

## 🐛 Troubleshooting

### Extension Not Loading
- Make sure you selected the `dist` folder, not the root folder
- Check the browser console for errors

### Prompt Not Injecting
- The content script tries to detect common input fields automatically
- Some sites may need custom selectors added to `contentScript.ts`
- Check the browser console for detection errors

### Build Errors
- Make sure TypeScript is installed: `npm install`
- Check that all dependencies are installed
- Verify `tsconfig.json` is valid

### Preferences Not Saving
- Check browser console for storage errors
- Ensure Chrome storage quota hasn't been exceeded

## 🚧 Future Enhancements

Potential features under consideration:

- Export/import conversations
- Search conversations
- Edit conversation titles manually
- Conversation tags/categories
- Manual memory editing
- Session analytics
- A/B testing different prompt styles
- Support for additional AI providers
- Custom prompt templates

## 📄 License

MIT

## 🙏 Acknowledgments

Built with:
- Google Gemini AI for prompt generation
- TypeScript for type safety
- Chrome Extension APIs (Manifest V3)

---

**Note**: This extension is designed for personal use and development. For production distribution, implement proper API key management and security measures as outlined in [SECURITY.md](./SECURITY.md).
