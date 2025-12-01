# Security Note

⚠️ **Important**: The Gemini API key is currently hardcoded in `popup.ts`. 

For production use, consider:
1. Using Chrome's `storage` API to store the API key securely
2. Allowing users to input their own API key in the extension settings
3. Using environment variables or a secure configuration system

The current implementation is suitable for development and personal use, but for distribution, you should implement proper key management.

