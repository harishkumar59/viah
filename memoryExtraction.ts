// Memory extraction and summary generation using Gemini AI

import { Conversation, Message, UserMemory } from './types.js';
import { 
  updateConversationSummary, 
  addUserFact, 
  updateUserMemoryPreferences,
  getRelevantUserFacts 
} from './conversationStorage.js';

const GEMINI_API_KEY = 'AIzaSyDaqQdCGiRJZS2ptGPRSo5Sa0k0yy8Vh-w';
const GEMINI_MODEL = 'gemini-1.5-flash';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/**
 * Extract and update conversation summary
 */
export async function extractConversationSummary(conversation: Conversation): Promise<string> {
  if (conversation.messages.length === 0) {
    return '';
  }
  
  try {
    // Get recent messages for context (last 10 messages)
    const recentMessages = conversation.messages.slice(-10);
    const messagesText = recentMessages
      .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n\n');
    
    const prompt = `Analyze this conversation and create a concise summary (1-2 sentences) and extract 3-5 key points.

Conversation:
${messagesText}

Provide your response in this exact JSON format:
{
  "summary": "Brief summary of the conversation",
  "keyPoints": ["point1", "point2", "point3"]
}`;

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 500,
        }
      })
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    // Try to parse JSON from response
    let summaryData: { summary: string; keyPoints: string[] };
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*\}/);
      const jsonText = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : text;
      summaryData = JSON.parse(jsonText);
    } catch {
      // Fallback: create simple summary
      summaryData = {
        summary: text.substring(0, 200) || 'Conversation about video generation.',
        keyPoints: []
      };
    }
    
    await updateConversationSummary(
      conversation.id,
      summaryData.summary,
      summaryData.keyPoints
    );
    
    return summaryData.summary;
  } catch (error) {
    console.error('Error extracting summary:', error);
    // Fallback: create simple summary from last message
    const lastMessage = conversation.messages[conversation.messages.length - 1];
    const fallbackSummary = `Conversation about: ${lastMessage.content.substring(0, 100)}...`;
    await updateConversationSummary(conversation.id, fallbackSummary, []);
    return fallbackSummary;
  }
}

/**
 * Extract user facts and preferences from conversation
 */
export async function extractUserMemory(conversation: Conversation): Promise<void> {
  try {
    // Get all user messages
    const userMessages = conversation.messages.filter(m => m.role === 'user');
    
    if (userMessages.length === 0) {
      return;
    }
    
    const messagesText = userMessages
      .map(m => m.content)
      .join('\n\n');
    
    const prompt = `Analyze these user messages and extract:
1. Stable facts about the user (preferences, interests, style preferences, etc.)
2. User preferences for video generation

User messages:
${messagesText}

Provide your response in this exact JSON format:
{
  "facts": [
    "User prefers fast-paced videos",
    "User likes cinematic style"
  ],
  "preferences": {
    "videoDuration": "30s",
    "style": "cinematic",
    "pacing": "fast"
  }
}

Only include facts that are clearly stated or strongly implied. Be conservative.`;

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 800,
        }
      })
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    try {
      // Extract JSON from response
      const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*\}/);
      const jsonText = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : text;
      const extracted: { facts: string[]; preferences: Record<string, any> } = JSON.parse(jsonText);
      
      // Add facts to memory
      for (const fact of extracted.facts || []) {
        await addUserFact(fact, conversation.id, 0.7);
      }
      
      // Update preferences
      if (extracted.preferences && Object.keys(extracted.preferences).length > 0) {
        await updateUserMemoryPreferences(extracted.preferences);
      }
    } catch (parseError) {
      console.error('Error parsing memory extraction:', parseError);
      // Silently fail - memory extraction is optional
    }
  } catch (error) {
    console.error('Error extracting user memory:', error);
    // Silently fail - memory extraction is optional
  }
}

/**
 * Build context string from conversation and memory for LLM
 */
export async function buildMemoryContext(conversation: Conversation): Promise<string> {
  const contextParts: string[] = [];
  
  // Get conversation summary
  const summary = conversation.summary;
  if (summary) {
    contextParts.push(`Conversation Summary: ${summary}`);
  }
  
  // Get key points
  if (conversation.keyPoints && conversation.keyPoints.length > 0) {
    contextParts.push(`Key Points: ${conversation.keyPoints.join(', ')}`);
  }
  
  // Get relevant user facts
  const userFacts = await getRelevantUserFacts(5);
  if (userFacts.length > 0) {
    const factsText = userFacts.map(f => f.fact).join(', ');
    contextParts.push(`User Context: ${factsText}`);
  }
  
  // Get recent conversation history (last 5 messages for context)
  const recentMessages = conversation.messages.slice(-5);
  if (recentMessages.length > 0) {
    const historyText = recentMessages
      .map(m => `${m.role === 'user' ? 'User' : 'You'}: ${m.content}`)
      .join('\n');
    contextParts.push(`Recent Conversation:\n${historyText}`);
  }
  
  return contextParts.join('\n\n');
}

