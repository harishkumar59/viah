# VIAH Setup Guide

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Build the extension:**
   ```bash
   npm run build
   ```

3. **Add extension icons:**
   - Create or download three icon files (16x16, 48x48, 128x128 pixels)
   - Place them in the `icons/` folder as:
     - `icon16.png`
     - `icon48.png`
     - `icon128.png`
   - You can use any image editor or online tool to create these

4. **Load in Chrome:**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the `dist` folder from this project

## Configure AI API (Optional)

By default, VIAH uses a simple prompt enhancement. To use actual AI (OpenAI, Anthropic, etc.):

1. Open `popup.ts`
2. Find the `generatePrompt` function
3. Replace the placeholder code with your AI API call
4. Rebuild: `npm run build`
5. Reload the extension in Chrome

### Example: OpenAI API

```typescript
async function generatePrompt(topic: string): Promise<string> {
  const API_KEY = 'your-api-key-here'; // Store securely in production
  
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4',
      messages: [{
        role: 'system',
        content: 'You are an expert at creating detailed, optimized prompts for AI video generation tools. Transform user topics into comprehensive video generation prompts with clear visual descriptions, narrative structure, and production details.'
      }, {
        role: 'user',
        content: `Create an optimized video generation prompt for: ${topic}`
      }]
    })
  });
  
  const data = await response.json();
  return data.choices[0].message.content;
}
```

## Testing

1. Open any AI video generation tool (e.g., Comet, Runway, etc.)
2. Click the VIAH extension icon
3. Enter a topic like "A tutorial on making coffee"
4. Click "Generate Prompt & Apply"
5. The prompt should appear in the tool's input field

## Troubleshooting

- **Extension not loading:** Make sure you selected the `dist` folder, not the root folder
- **Icons missing:** Create placeholder icons or the extension will show default Chrome icons
- **Prompt not injecting:** The content script tries to detect common input fields. Some sites may need custom selectors added to `contentScript.ts`
- **Build errors:** Make sure TypeScript is installed: `npm install`

