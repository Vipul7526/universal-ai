export const chatgpt = {
  platform: 'chatgpt',
  detectPlatform: () => /^https:\/\/chatgpt\.com\//.test(location.href),
  detectLoginStatus: () => !document.body.innerText.match(/log in|sign up/i),
  findComposer: () => document.querySelector('textarea#prompt-textarea,[contenteditable="true"][role="textbox"]'),
  findSendButton: () => document.querySelector('button[data-testid="send-button"],button[aria-label="Send prompt"],button[aria-label="Send message"]'),
  startNewConversation: () => document.querySelector('a[href="/"]') || document.querySelector('button[aria-label*="New chat"]')
};
