export const gemini = {
  platform: 'gemini',
  detectPlatform: () => /^https:\/\/gemini\.google\.com\//.test(location.href),
  detectLoginStatus: () => !document.body.innerText.match(/sign in|log in/i),
  findComposer: () => document.querySelector('rich-textarea [contenteditable="true"],[contenteditable="true"][role="textbox"]'),
  findSendButton: () => document.querySelector('button[aria-label*="Send"],button mat-icon[fonticon="send"]')?.closest('button'),
  startNewConversation: () => document.querySelector('a[href*="/app"],button[aria-label*="New chat"]')
};
