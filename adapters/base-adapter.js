export class BaseAdapter {
  constructor(platform) { this.platform = platform; }
  detectPlatform() { throw new Error('Adapter must implement detectPlatform'); }
  detectLoginStatus() { throw new Error('Adapter must implement detectLoginStatus'); }
  findComposer() { throw new Error('Adapter must implement findComposer'); }
  findSendButton() { throw new Error('Adapter must implement findSendButton'); }
  submitMessage() { throw new Error('Adapter must implement submitMessage'); }
  waitForResponseCompletion() { throw new Error('Adapter must implement waitForResponseCompletion'); }
  startNewConversation() { throw new Error('Adapter must implement startNewConversation'); }
  detectRateLimit() { return { limited: false }; }
  getExecutionStatus() { throw new Error('Adapter must implement getExecutionStatus'); }
}
