// VIAH Popup Logic

import { Session, UserPreferences, PromptVersion, Conversation, Message } from './types.js';
import { 
  createOrGetSession, 
  appendPromptVersion, 
  getCurrentSession, 
  getLatestPrompt,
  getPreferences,
  updatePreferences 
} from './storage.js';
import {
  createConversation,
  getActiveConversation,
  getConversation,
  setActiveConversation,
  getAllConversations,
  getConversationsSorted,
  addMessage,
  deleteConversation,
  updateConversationTitle
} from './conversationStorage.js';
import {
  extractConversationSummary,
  extractUserMemory,
  buildMemoryContext
} from './memoryExtraction.js';

interface MessageResponse {
  success: boolean;
  message: string;
  error?: string;
}

// Update status display
function updateStatus(message: string, type: 'info' | 'success' | 'error' = 'info') {
  const statusEl = document.getElementById('status-text');
  if (statusEl) {
    statusEl.textContent = message;
    statusEl.className = `status-text ${type}`;
  }
}

// Gemini API Configuration
const GEMINI_API_KEY = 'AIzaSyDaqQdCGiRJZS2ptGPRSo5Sa0k0yy8Vh-w';
// Using gemini-1.5-flash for faster responses, or gemini-1.5-pro for better quality
// CHANGE: Update to the newer model version supported by your documentation
const GEMINI_MODEL = 'gemini-2.5-flash'; 

// This URL structure remains the same, but now it uses the valid model
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// Generate optimized prompt using Gemini AI with context from conversation, session, and preferences
async function generatePrompt(
  topic: string,
  conversation?: Conversation,
  sessionHistory: PromptVersion[] = [],
  preferences: UserPreferences = {}
): Promise<string> {
  try {
    const systemPrompt = `You are an expert AI video generation prompt engineer with deep knowledge of creating highly optimized, detailed prompts for AI video generation tools like Runway, Pika, Comet, and others.

Your task is to transform a user's simple topic or script idea into a comprehensive, professional video generation prompt that will produce high-quality results.

Guidelines for creating excellent video prompts:
1. **Visual Clarity**: Include specific visual descriptions - camera angles, lighting, colors, composition
2. **Narrative Structure**: Ensure clear beginning, middle, and end with smooth transitions
3. **Technical Details**: Specify frame rate, style (cinematic, documentary, animation, etc.), mood, and atmosphere
4. **Action & Movement**: Describe camera movements (pan, zoom, dolly, static), subject movements, and scene dynamics
5. **Production Quality**: Include details about shot composition, depth of field, color grading, and visual effects
6. **Context & Setting**: Provide rich environmental and contextual details
7. **Pacing**: Indicate the rhythm and tempo of the video
8. **Target Audience**: Consider who will watch this and tailor accordingly

Create prompts that are:
- Detailed but concise (not overly verbose)
- Visually descriptive
- Technically specific
- Engaging and professional
- Optimized for AI video generation tools

Transform the user's topic into a powerful, production-ready video generation prompt.`;

    // Build context from conversation memory, session history, and preferences
    let contextInfo = '';
    
    // Add conversation memory context if available
    if (conversation) {
      const memoryContext = await buildMemoryContext(conversation);
      if (memoryContext) {
        contextInfo += `\n\n${memoryContext}`;
      }
    }
    
    if (sessionHistory.length > 0) {
      const latestPrompt = sessionHistory[sessionHistory.length - 1];
      contextInfo += `\n\nPrevious prompt version (V${latestPrompt.version}):\n${latestPrompt.prompt}`;
      
      if (latestPrompt.feedback) {
        contextInfo += `\n\nUser feedback on previous version: ${latestPrompt.feedback}`;
      }
      if (latestPrompt.notes) {
        contextInfo += `\n\nNotes: ${latestPrompt.notes}`;
      }
      
      contextInfo += `\n\nThis is version ${sessionHistory.length + 1}. Please create an improved version based on the previous attempt.`;
    }
    
    // Add user preferences context
    const prefsParts: string[] = [];
    if (preferences.videoDuration) {
      prefsParts.push(`Duration: ${preferences.videoDuration}`);
    }
    if (preferences.preferredStyle) {
      prefsParts.push(`Style: ${preferences.preferredStyle}`);
    }
    if (preferences.pacing) {
      prefsParts.push(`Pacing: ${preferences.pacing}`);
    }
    if (preferences.colorGrading) {
      prefsParts.push(`Color grading: ${preferences.colorGrading}`);
    }
    if (preferences.includeSubtitles) {
      prefsParts.push(`Include subtitles: Yes`);
    }
    if (preferences.styleNotes) {
      prefsParts.push(`Style notes: ${preferences.styleNotes}`);
    }
    
    if (prefsParts.length > 0) {
      contextInfo += `\n\nUser preferences:\n${prefsParts.join('\n')}`;
    }

    const userPrompt = `Create an optimized, detailed video generation prompt for: "${topic}"${contextInfo}

Make it comprehensive, visually rich, and production-ready. Include specific details about visuals, camera work, style, mood, and narrative structure.`;

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: systemPrompt
          }]
        },
        contents: [{
          parts: [{
            text: userPrompt
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 2048,
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    
    if (data.candidates && data.candidates[0] && data.candidates[0].content) {
      const generatedText = data.candidates[0].content.parts[0].text;
      return generatedText.trim();
    } else {
      throw new Error('Unexpected response format from Gemini API');
    }
  } catch (error) {
    console.error('Error calling Gemini API:', error);
    
    // Fallback to enhanced prompt if API fails
    const fallbackPrompt = `Create a high-quality, professional video about: ${topic}

Visual Style:
- Cinematic composition with attention to framing and depth
- Professional lighting that enhances the mood
- Smooth camera movements and transitions
- Rich color palette appropriate for the content

Narrative Structure:
- Clear beginning that establishes context
- Engaging middle section with key information or story
- Satisfying conclusion that ties everything together

Technical Details:
- Professional production quality
- Appropriate pacing and rhythm
- Visual elements that support the narrative
- Engaging and informative presentation

Make the video visually appealing, well-structured, and suitable for the target audience.`;

    // If it's a network error, throw it so user knows
    if (error instanceof Error && error.message.includes('Failed to fetch')) {
      throw new Error('Network error: Could not connect to Gemini API. Please check your internet connection.');
    }
    
    // For other errors, use fallback but log the error
    console.warn('Using fallback prompt due to API error');
    return fallbackPrompt;
  }
}

// Update version display
function updateVersionDisplay(version: number | null) {
  const versionEl = document.getElementById('version-display');
  if (versionEl) {
    if (version !== null) {
      versionEl.textContent = `Version ${version}`;
      versionEl.style.display = 'block';
    } else {
      versionEl.style.display = 'none';
    }
  }
}

// Main function to handle prompt generation and injection
async function handleGenerate() {
  const topicInput = document.getElementById('topic-input') as HTMLTextAreaElement;
  const generateBtn = document.getElementById('generate-btn') as HTMLButtonElement;
  
  const topic = topicInput.value.trim();
  
  if (!topic) {
    updateStatus('Please enter a topic or script.', 'error');
    return;
  }
  
  // Disable button during processing
  generateBtn.disabled = true;
  updateStatus('Loading session and preferences...', 'info');
  
  try {
    // Get the active tab first
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.id) {
      throw new Error('No active tab found');
    }
    
    // Load or create session
    const session = await createOrGetSession(tab.id, topic);
    
    // Load user preferences
    const preferences = await getPreferences();
    
    // Update version display
    const nextVersion = session.promptVersions.length + 1;
    updateVersionDisplay(nextVersion);
    
    updateStatus(`Generating prompt V${nextVersion}...`, 'info');
    
    // Get or create conversation
    if (!currentConversation) {
      currentConversation = await getActiveConversation();
      if (!currentConversation) {
        currentConversation = await createConversation(topic);
      }
    }
    
    // Add user message to conversation
    await addMessageToConversation('user', topic);
    
    // Generate the prompt with context (conversation, session, preferences)
    const prompt = await generatePrompt(
      topic,
      currentConversation,
      session.promptVersions,
      preferences
    );
    
    // Add assistant response to conversation
    await addMessageToConversation('assistant', `Generated prompt: ${prompt.substring(0, 100)}...`);
    
    // Update conversation summary and extract memory (async, don't wait)
    extractConversationSummary(currentConversation).catch(console.error);
    extractUserMemory(currentConversation).catch(console.error);
    
    updateStatus('Prompt generated. Injecting into page...', 'info');
    
    // Send message to content script to inject the prompt
    // If content script isn't loaded, inject it first
    let response: MessageResponse | undefined;
    
    try {
      response = await chrome.tabs.sendMessage<{ prompt: string }, MessageResponse>(
        tab.id,
        { prompt }
      );
    } catch (error: any) {
      // If content script isn't loaded, inject it and retry
      if (error?.message?.includes('Receiving end does not exist') || 
          error?.message?.includes('Could not establish connection')) {
        updateStatus('Loading content script...', 'info');
        
        try {
          // Inject the content script
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['contentScript.js']
          });
          
          // Wait a bit for the script to initialize
          await new Promise(resolve => setTimeout(resolve, 300));
          
          // Retry sending the message
          response = await chrome.tabs.sendMessage<{ prompt: string }, MessageResponse>(
            tab.id,
            { prompt }
          );
        } catch (injectError) {
          throw new Error('Failed to load content script. Please refresh the page and try again.');
        }
      } else {
        throw error;
      }
    }
    
    if (response && response.success) {
      // Save the prompt version to session
      const updatedSession = await appendPromptVersion(
        session.sessionId,
        prompt
      );
      
      updateVersionDisplay(updatedSession.promptVersions.length);
      updateStatus(
        `V${updatedSession.promptVersions.length} injected successfully!`,
        'success'
      );
    } else {
      throw new Error(response?.error || 'Failed to inject prompt');
    }
  } catch (error) {
    console.error('Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    updateStatus(`Error: ${errorMessage}`, 'error');
  } finally {
    generateBtn.disabled = false;
  }
}

// ============================================================================
// CONVERSATION UI FUNCTIONS
// ============================================================================

// Current active conversation
let currentConversation: Conversation | null = null;

/**
 * Load and display conversations list
 */
async function loadConversationsList() {
  const conversations = await getConversationsSorted();
  const listEl = document.getElementById('conversations-list');
  
  if (!listEl) return;
  
  listEl.innerHTML = '';
  
  for (const conv of conversations) {
    const item = document.createElement('div');
    item.className = 'conversation-item';
    if (currentConversation?.id === conv.id) {
      item.classList.add('active');
    }
    
    const title = document.createElement('div');
    title.className = 'conversation-item-title';
    title.textContent = conv.title;
    
    const time = document.createElement('div');
    time.className = 'conversation-item-time';
    time.textContent = formatTime(conv.updatedAt);
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'conversation-item-delete';
    deleteBtn.textContent = '×';
    deleteBtn.onclick = async (e) => {
      e.stopPropagation();
      if (confirm('Delete this conversation?')) {
        await deleteConversation(conv.id);
        if (currentConversation?.id === conv.id) {
          await createNewConversation();
        }
        await loadConversationsList();
      }
    };
    
    item.appendChild(title);
    item.appendChild(time);
    item.appendChild(deleteBtn);
    
    item.onclick = () => switchToConversation(conv.id);
    
    listEl.appendChild(item);
  }
}

/**
 * Switch to a conversation
 */
async function switchToConversation(conversationId: string) {
  const conversation = await getConversation(conversationId);
  if (!conversation) return;
  
  currentConversation = conversation;
  await setActiveConversation(conversationId);
  
  // Update UI
  const titleEl = document.getElementById('conversation-title');
  if (titleEl) {
    titleEl.textContent = conversation.title;
  }
  
  // Show memory indicator if conversation has summary
  const memoryIndicator = document.getElementById('memory-indicator');
  if (memoryIndicator) {
    memoryIndicator.style.display = conversation.summary ? 'block' : 'none';
  }
  
  // Render messages
  renderMessages(conversation.messages);
  
  // Update conversations list
  await loadConversationsList();
}

/**
 * Create a new conversation
 */
async function createNewConversation() {
  const conversation = await createConversation();
  currentConversation = conversation;
  
  // Update UI
  const titleEl = document.getElementById('conversation-title');
  if (titleEl) {
    titleEl.textContent = conversation.title;
  }
  
  const memoryIndicator = document.getElementById('memory-indicator');
  if (memoryIndicator) {
    memoryIndicator.style.display = 'none';
  }
  
  // Clear messages
  renderMessages([]);
  
  // Clear input
  const topicInput = document.getElementById('topic-input') as HTMLTextAreaElement;
  if (topicInput) {
    topicInput.value = '';
  }
  
  // Update conversations list
  await loadConversationsList();
}

/**
 * Render messages in the chat area
 */
function renderMessages(messages: Message[]) {
  const messagesEl = document.getElementById('chat-messages');
  if (!messagesEl) return;
  
  messagesEl.innerHTML = '';
  
  for (const message of messages) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${message.role}`;
    
    const content = document.createElement('div');
    content.textContent = message.content;
    
    const time = document.createElement('div');
    time.className = 'message-time';
    time.textContent = formatTime(message.timestamp);
    
    messageDiv.appendChild(content);
    messageDiv.appendChild(time);
    messagesEl.appendChild(messageDiv);
  }
  
  // Scroll to bottom
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

/**
 * Format timestamp to readable time
 */
function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

/**
 * Add a message to the current conversation and update UI
 */
async function addMessageToConversation(role: 'user' | 'assistant', content: string) {
  if (!currentConversation) {
    await createNewConversation();
  }
  
  if (!currentConversation) return;
  
  const updated = await addMessage(currentConversation.id, role, content);
  currentConversation = updated;
  
  // Update UI
  renderMessages(updated.messages);
  
  // Update title if it's the first user message
  const titleEl = document.getElementById('conversation-title');
  if (titleEl && updated.messages.length === 1 && role === 'user') {
    titleEl.textContent = updated.title;
  }
  
  // Update conversations list
  await loadConversationsList();
}

// ============================================================================
// INITIALIZATION
// ============================================================================

// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
  const generateBtn = document.getElementById('generate-btn');
  const topicInput = document.getElementById('topic-input') as HTMLTextAreaElement;
  const historyToggleBtn = document.getElementById('history-toggle-btn');
  const mainLayout = document.getElementById('main-layout');
  
  if (generateBtn) {
    generateBtn.addEventListener('click', handleGenerate);
  }
  
  // Allow Enter key to trigger (Ctrl+Enter or Cmd+Enter)
  if (topicInput) {
    topicInput.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        handleGenerate();
      }
    });
  }

  // Toggle chat history sidebar visibility (collapsed by default via HTML class)
  if (historyToggleBtn && mainLayout) {
    historyToggleBtn.addEventListener('click', () => {
      mainLayout.classList.toggle('history-collapsed');
    });
  }
  
  // Initialize conversations
  (async () => {
    // Load conversations list
    await loadConversationsList();
    
    // Load active conversation or create new one
    currentConversation = await getActiveConversation();
    if (currentConversation) {
      await switchToConversation(currentConversation.id);
    } else {
      await createNewConversation();
    }
    
    // Setup new conversation button
    const newConvBtn = document.getElementById('new-conversation-btn');
    if (newConvBtn) {
      newConvBtn.addEventListener('click', createNewConversation);
    }
  })();
  
  // Load and display current session info
  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    if (tabs[0] && tabs[0].id) {
      try {
        const session = await getCurrentSession(tabs[0].id);
        if (session && session.promptVersions.length > 0) {
          const latest = session.promptVersions[session.promptVersions.length - 1];
          updateVersionDisplay(latest.version);
        }
      } catch (error) {
        // Ignore
      }
    }
  });
  
  // Load preferences and populate UI
  loadPreferencesToUI();
  
  // Setup preferences toggle
  const preferencesToggle = document.getElementById('preferences-toggle');
  const preferencesPanel = document.getElementById('preferences-panel');
  const preferencesSection = document.querySelector('.preferences-section');
  if (preferencesToggle && preferencesPanel) {
    preferencesToggle.addEventListener('click', () => {
      const isVisible = preferencesPanel.style.display !== 'none';
      preferencesPanel.style.display = isVisible ? 'none' : 'block';
      const icon = preferencesToggle.querySelector('.toggle-icon');
      if (icon) {
        icon.textContent = isVisible ? '▼' : '▲';
      }
      // Scroll preferences section into view when opening
      if (!isVisible && preferencesSection) {
        setTimeout(() => {
          preferencesSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 100);
      }
    });
  }
  
  // Setup save preferences button
  const savePrefsBtn = document.getElementById('save-preferences-btn');
  if (savePrefsBtn) {
    savePrefsBtn.addEventListener('click', savePreferencesFromUI);
  }

  // ---------------------------------------------------------------------------
  // Lightweight resize behavior for popup frame (right, bottom, bottom-right)
  // This only affects the outer popup dimensions; internal layout remains flex.
  // ---------------------------------------------------------------------------
  const resizeRight = document.getElementById('resize-handle-right');
  const resizeBottom = document.getElementById('resize-handle-bottom');
  const resizeCorner = document.getElementById('resize-handle-corner');

  function setupResizeHandle(
    handle: HTMLElement | null,
    directions: { horizontal?: boolean; vertical?: boolean }
  ) {
    if (!handle) return;

    handle.addEventListener('mousedown', (event: MouseEvent) => {
      event.preventDefault();

      const startX = event.clientX;
      const startY = event.clientY;
      const startWidth = document.body.clientWidth;
      const startHeight = document.body.clientHeight;

      function onMouseMove(e: MouseEvent) {
        if (directions.horizontal) {
          const deltaX = e.clientX - startX;
          const newWidth = Math.min(
            Math.max(startWidth + deltaX, 360),
            720
          );
          document.body.style.width = `${newWidth}px`;
        }

        if (directions.vertical) {
          const deltaY = e.clientY - startY;
          const newHeight = Math.min(
            Math.max(startHeight + deltaY, 400),
            720
          );
          document.body.style.height = `${newHeight}px`;
        }
      }

      function onMouseUp() {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      }

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });
  }

  setupResizeHandle(resizeRight as HTMLElement | null, { horizontal: true });
  setupResizeHandle(resizeBottom as HTMLElement | null, { vertical: true });
  setupResizeHandle(resizeCorner as HTMLElement | null, {
    horizontal: true,
    vertical: true,
  });
});

// Load preferences into UI
async function loadPreferencesToUI() {
  try {
    const preferences = await getPreferences();
    
    const durationSelect = document.getElementById('pref-duration') as HTMLSelectElement;
    const styleInput = document.getElementById('pref-style') as HTMLInputElement;
    const pacingSelect = document.getElementById('pref-pacing') as HTMLSelectElement;
    const colorSelect = document.getElementById('pref-color') as HTMLSelectElement;
    const subtitlesCheck = document.getElementById('pref-subtitles') as HTMLInputElement;
    const styleNotesTextarea = document.getElementById('pref-style-notes') as HTMLTextAreaElement;
    
    if (durationSelect && preferences.videoDuration) {
      durationSelect.value = preferences.videoDuration;
    }
    if (styleInput && preferences.preferredStyle) {
      styleInput.value = preferences.preferredStyle;
    }
    if (pacingSelect && preferences.pacing) {
      pacingSelect.value = preferences.pacing;
    }
    if (colorSelect && preferences.colorGrading) {
      colorSelect.value = preferences.colorGrading;
    }
    if (subtitlesCheck) {
      subtitlesCheck.checked = preferences.includeSubtitles || false;
    }
    if (styleNotesTextarea && preferences.styleNotes) {
      styleNotesTextarea.value = preferences.styleNotes;
    }
  } catch (error) {
    console.error('Error loading preferences:', error);
  }
}

// Save preferences from UI
async function savePreferencesFromUI() {
  try {
    const durationSelect = document.getElementById('pref-duration') as HTMLSelectElement;
    const styleInput = document.getElementById('pref-style') as HTMLInputElement;
    const pacingSelect = document.getElementById('pref-pacing') as HTMLSelectElement;
    const colorSelect = document.getElementById('pref-color') as HTMLSelectElement;
    const subtitlesCheck = document.getElementById('pref-subtitles') as HTMLInputElement;
    const styleNotesTextarea = document.getElementById('pref-style-notes') as HTMLTextAreaElement;
    
    await updatePreferences({
      videoDuration: durationSelect?.value || undefined,
      preferredStyle: styleInput?.value || undefined,
      pacing: pacingSelect?.value || undefined,
      colorGrading: colorSelect?.value || undefined,
      includeSubtitles: subtitlesCheck?.checked || false,
      styleNotes: styleNotesTextarea?.value || undefined,
    });
    
    updateStatus('Preferences saved!', 'success');
    setTimeout(() => {
      updateStatus('', 'info');
    }, 2000);
  } catch (error) {
    console.error('Error saving preferences:', error);
    updateStatus('Error saving preferences', 'error');
  }
}

