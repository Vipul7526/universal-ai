export const claude = {
  platform: 'claude',
  detectPlatform: () => /^https:\/\/claude\.ai\//.test(location.href),
  detectLoginStatus: () => !document.body.innerText.match(/log in|sign up/i),
  findComposer: () => document.querySelector('div[contenteditable="true"][role="textbox"],textarea'),
  findSendButton: () => document.querySelector('button[aria-label*="Send"],button[data-testid="send-button"]'),
  startNewConversation: () => document.querySelector('a[href="/new"],button[aria-label*="New chat"]')
};
