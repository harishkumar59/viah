// VIAH Content Script - Injects prompts into AI video generation tool pages

interface InjectionMessage {
  prompt: string;
}

// Common selectors for AI video generation tools
const COMMON_SELECTORS = {
  // Textarea/input selectors (ordered by priority)
  textInputs: [
    'textarea[placeholder*="prompt" i]',
    'textarea[placeholder*="describe" i]',
    'textarea[placeholder*="script" i]',
    'textarea[placeholder*="video" i]',
    'textarea[id*="prompt" i]',
    'textarea[id*="input" i]',
    'textarea[id*="text" i]',
    'textarea[class*="prompt" i]',
    'textarea[class*="input" i]',
    'input[type="text"][placeholder*="prompt" i]',
    'input[type="text"][id*="prompt" i]',
    'textarea',
    'input[type="text"]',
  ],
  // Contenteditable divs (for modern React/Vue apps)
  contentEditable: [
    '[contenteditable="true"]',
    '[contenteditable=""]',
    'div[role="textbox"]',
    'div[role="combobox"]',
    '[data-testid*="input" i]',
    '[data-testid*="prompt" i]',
    '[aria-label*="prompt" i]',
    '[aria-label*="input" i]',
  ],
  // Generate/Submit button selectors
  generateButtons: [
    'button[type="submit"]',
    'button[id*="generate" i]',
    'button[id*="submit" i]',
    'button[class*="generate" i]',
    'button[class*="submit" i]',
    '[role="button"][aria-label*="generate" i]',
    'button',
  ]
};

// Find the best matching input field (including contenteditable divs)
function findInputField(): HTMLTextAreaElement | HTMLInputElement | HTMLElement | null {
  // First, try standard textarea/input fields
  for (const selector of COMMON_SELECTORS.textInputs) {
    try {
      const elements = document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>(selector);
      
      // Filter visible, enabled elements
      for (const el of Array.from(elements)) {
        if (el.offsetParent !== null && !el.disabled && !el.readOnly) {
          // Prefer textareas over inputs, and larger elements
          if (el.tagName === 'TEXTAREA' || el.offsetHeight > 30) {
            return el;
          }
        }
      }
    } catch (e) {
      // Invalid selector, continue
      continue;
    }
  }
  
  // Then try contenteditable divs (for modern React/Vue apps)
  for (const selector of COMMON_SELECTORS.contentEditable) {
    try {
      const elements = document.querySelectorAll<HTMLElement>(selector);
      
      for (const el of Array.from(elements)) {
        if (el.offsetParent !== null && 
            (el.isContentEditable || el.getAttribute('contenteditable') !== 'false')) {
          // Prefer larger, more prominent contenteditable elements
          const rect = el.getBoundingClientRect();
          if (rect.width > 200 && rect.height > 30) {
            return el;
          }
        }
      }
    } catch (e) {
      continue;
    }
  }
  
  // Last resort: find any visible contenteditable element
  try {
    const allContentEditable = document.querySelectorAll<HTMLElement>('[contenteditable="true"], [contenteditable=""]');
    for (const el of Array.from(allContentEditable)) {
      if (el.offsetParent !== null) {
        const rect = el.getBoundingClientRect();
        // Must be reasonably sized and visible
        if (rect.width > 150 && rect.height > 20 && rect.top < window.innerHeight) {
          return el;
        }
      }
    }
  } catch (e) {
    // Ignore
  }
  
  return null;
}

// Find the generate button
function findGenerateButton(): HTMLButtonElement | HTMLElement | null {
  for (const selector of COMMON_SELECTORS.generateButtons) {
    try {
      const elements = document.querySelectorAll<HTMLButtonElement | HTMLElement>(selector);
      
      for (const el of Array.from(elements)) {
        if (el.offsetParent !== null && !el.hasAttribute('disabled')) {
          const text = el.textContent?.toLowerCase() || '';
          if (text.includes('generate') || text.includes('create') || text.includes('submit')) {
            return el;
          }
        }
      }
    } catch (e) {
      continue;
    }
  }
  
  return null;
}

// Inject prompt into the input field (supports both standard inputs and contenteditable divs)
function injectPrompt(prompt: string): { success: boolean; message: string; error?: string } {
  const inputField = findInputField();
  
  if (!inputField) {
    return {
      success: false,
      message: 'Could not find input field on this page.',
      error: 'No input field detected. Make sure you are on an AI video generation tool page.'
    };
  }
  
  try {
    // Focus the input field
    inputField.focus();
    
    // Check if it's a contenteditable div
    const isContentEditable = inputField.isContentEditable || 
                              inputField.getAttribute('contenteditable') === 'true' ||
                              inputField.getAttribute('contenteditable') === '';
    
    if (isContentEditable) {
      // Handle contenteditable divs
      const editableEl = inputField as HTMLElement;
      
      // Clear existing content
      editableEl.textContent = '';
      editableEl.innerText = '';
      
      // Set new content
      editableEl.textContent = prompt;
      editableEl.innerText = prompt;
      
      // Trigger events for React/Vue frameworks
      const events = ['input', 'change', 'keyup', 'keydown', 'paste'];
      events.forEach(eventType => {
        const event = new Event(eventType, { bubbles: true, cancelable: true });
        editableEl.dispatchEvent(event);
      });
      
      // For React, also trigger a more specific input event
      const reactInputEvent = new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: prompt
      });
      editableEl.dispatchEvent(reactInputEvent);
      
      // Set selection to end
      const range = document.createRange();
      const selection = window.getSelection();
      range.selectNodeContents(editableEl);
      range.collapse(false);
      selection?.removeAllRanges();
      selection?.addRange(range);
      
    } else {
      // Handle standard input/textarea elements
      const standardInput = inputField as HTMLTextAreaElement | HTMLInputElement;
      
      // Clear existing content
      standardInput.value = '';
      
      // Set the new prompt value
      standardInput.value = prompt;
      
      // Trigger input events to ensure the page recognizes the change
      const events = ['input', 'change', 'keyup'];
      events.forEach(eventType => {
        const event = new Event(eventType, { bubbles: true, cancelable: true });
        standardInput.dispatchEvent(event);
      });
      
      // For React and other frameworks, also set the value property directly
      if ('_valueTracker' in standardInput) {
        (standardInput as any)._valueTracker?.setValue('');
      }
      
      // Use Object.defineProperty to set value for React
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement?.prototype || window.HTMLInputElement?.prototype,
        'value'
      )?.set;
      
      if (nativeInputValueSetter) {
        nativeInputValueSetter.call(standardInput, prompt);
      }
      
      // Trigger React onChange if present
      const reactEvent = new Event('input', { bubbles: true });
      Object.defineProperty(reactEvent, 'target', {
        writable: false,
        value: standardInput
      });
      standardInput.dispatchEvent(reactEvent);
    }
    
    return {
      success: true,
      message: 'Prompt successfully injected into input field.'
    };
  } catch (error) {
    return {
      success: false,
      message: 'Error injecting prompt.',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

// Optionally click the generate button
function clickGenerateButton(): boolean {
  const button = findGenerateButton();
  
  if (button) {
    try {
      button.click();
      return true;
    } catch (error) {
      console.error('Error clicking generate button:', error);
      return false;
    }
  }
  
  return false;
}

// Prevent duplicate listeners if script is injected multiple times
if (!(window as any).__VIAH_CONTENT_SCRIPT_LOADED) {
  (window as any).__VIAH_CONTENT_SCRIPT_LOADED = true;
  
  // Listen for messages from popup
  chrome.runtime.onMessage.addListener(
    (message: InjectionMessage, sender, sendResponse) => {
      if (message.prompt) {
        const result = injectPrompt(message.prompt);
        
        // Optionally try to click the generate button automatically
        // To enable auto-clicking, uncomment the following lines:
        // if (result.success) {
        //   const clicked = clickGenerateButton();
        //   if (clicked) {
        //     result.message += ' Generate button clicked.';
        //   }
        // }
        
        sendResponse(result);
      }
      
      return true; // Keep the message channel open for async response
    }
  );
  
  // Log that content script is loaded
  console.log('VIAH content script loaded');
}

