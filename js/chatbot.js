/**
 * js/chatbot.js
 * ─────────────────────────────────────────────────────────────
 * Dynamically injects a floating AI Chatbot into the page.
 * Attaches to any API.getSession() context natively.
 */

(function () {
  'use strict';

  // ── 1. HTML Template ─────────────────────────────────────────
  const CHATBOT_HTML = `
    <!-- Floating Trigger Button -->
    <button id="ai-chat-btn" class="chatbot-floater" aria-label="Open AI Assistant">
      <span class="bot-icon">🤖</span>
    </button>

    <!-- Chat Window Box -->
    <div id="ai-chat-window" class="chatbot-window">
      <!-- Header -->
      <div class="chatbot-header">
        <div class="chatbot-header-info">
          <div class="chatbot-header-icon">🤖</div>
          <div>
            <h3 class="chatbot-header-title">AI Academic Assistant</h3>
            <p class="chatbot-header-subtitle">Powered by Context Engine</p>
          </div>
        </div>
        <button id="ai-chat-close" class="chatbot-close" aria-label="Close Chat">×</button>
      </div>

      <!-- Messages Body -->
      <div id="ai-chat-messages" class="chatbot-messages">
        <!-- Initial Greeting will be injected here -->
      </div>

      <!-- Input Bar -->
      <div class="chatbot-input-area">
        <textarea 
          id="ai-chat-input" 
          class="chatbot-input" 
          rows="1" 
          placeholder="Ask me anything..."
          aria-label="Message Input"
        ></textarea>
        <button id="ai-chat-send" class="chatbot-send-btn" aria-label="Send Message">
          ➤
        </button>
      </div>
    </div>
  `;

  // ── 2. Initialization ────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', initChatbot);

  function initChatbot() {
    // Only initialize if an auth session exists
    if (typeof API === 'undefined' || !API.getSession()) {
      return; 
    }

    // Inject HTML into DOM
    const container = document.createElement('div');
    container.innerHTML = CHATBOT_HTML;
    document.body.appendChild(container);

    const btnOpen   = document.getElementById('ai-chat-btn');
    const btnClose  = document.getElementById('ai-chat-close');
    const windowEl  = document.getElementById('ai-chat-window');
    const btnSend   = document.getElementById('ai-chat-send');
    const inputEl   = document.getElementById('ai-chat-input');
    const msgArea   = document.getElementById('ai-chat-messages');

    // UI State
    let isOpen = false;
    let isWaiting = false;

    // ── Navigation ─────────────────────────────────────────
    function toggleChat() {
      isOpen = !isOpen;
      if (isOpen) {
        windowEl.classList.add('open');
        inputEl.focus();
        if (msgArea.children.length === 0) {
          sendGreeting();
        }
      } else {
        windowEl.classList.remove('open');
      }
    }

    btnOpen.addEventListener('click', toggleChat);
    btnClose.addEventListener('click', toggleChat);

    // ── Input Handling ─────────────────────────────────────
    btnSend.addEventListener('click', handleSend);
    inputEl.addEventListener('keydown', (e) => {
      // Allow Shift+Enter for new line, standard Enter to submit
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });

    // Auto-resize textarea
    inputEl.addEventListener('input', function() {
      this.style.height = 'auto';
      this.style.height = (this.scrollHeight) + 'px';
      if (this.value.trim() === '') {
         btnSend.disabled = true;
      } else {
         btnSend.disabled = false;
         btnSend.style.opacity = '1';
      }
    });

    // ── UI Components ──────────────────────────────────────
    function appendMessage(text, sender = 'bot', isError = false) {
      const el = document.createElement('div');
      el.className = 'chat-msg ' + sender;
      if (isError) el.style.color = '#ef4444'; // Red error font
      
      // Parse basic markdown formatting (bolding `**text**` and new lines)
      let formattedText = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      formattedText = formattedText.replace(/\\n/g, '<br>').replace(/\n/g, '<br>');
      
      el.innerHTML = formattedText;
      msgArea.appendChild(el);
      scrollToBottom();
    }

    function appendPrompts(prompts) {
      const container = document.createElement('div');
      container.className = 'chatbot-prompts';
      
      prompts.forEach(text => {
        const btn = document.createElement('button');
        btn.className = 'chat-prompt-btn';
        btn.textContent = text;
        btn.onclick = () => {
          inputEl.value = text;
          handleSend();
          container.remove(); // Remove prompts after clicking one
        };
        container.appendChild(btn);
      });
      
      msgArea.appendChild(container);
      scrollToBottom();
    }

    function showTypingIndicator() {
      const el = document.createElement('div');
      el.className = 'chat-typing';
      el.id = 'chat-typing-indicator';
      el.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span>';
      msgArea.appendChild(el);
      scrollToBottom();
    }

    function hideTypingIndicator() {
      const el = document.getElementById('chat-typing-indicator');
      if (el) el.remove();
    }

    function scrollToBottom() {
      msgArea.scrollTop = msgArea.scrollHeight;
    }

    // ── Main Logic ─────────────────────────────────────────
    async function sendGreeting() {
      const user = API.getSession();
      const roleName = user.role.charAt(0).toUpperCase() + user.role.slice(1);
      
      appendMessage(`Hello ${user.name.split(' ')[0]}! I am your AI Academic Advisor. How can I help you regarding the ${roleName} space today?`);
      
      // Auto-trigger insights silently
      isWaiting = true;
      showTypingIndicator();
      try {
        const res = await API.post('/chat', { message: 'AUTO_INSIGHTS' });
        hideTypingIndicator();
        if (res.ok && res.reply) {
          appendMessage(res.reply, 'bot');
        }
      } catch (err) {
        hideTypingIndicator();
      } finally {
        isWaiting = false;
      }
      
      // Role-based quick prompts
      let prompts = [];
      if (user.role === 'student') {
        prompts = [
          "Why am I classified at this risk level?",
          "What is my performance trend?",
          "Which subject needs improvement?",
          "Show my attendance percentage"
        ];
      } else if (user.role === 'faculty') {
        prompts = [
          "Which students are high risk?",
          "Show students below 75% attendance",
          "Which subject has the lowest class average?",
          "How is AI prediction calculated?"
        ];
      } else if (user.role === 'admin') {
        prompts = [
          "How many students are high risk?",
          "Show department performance statistics",
          "Which department has the highest attendance?",
          "How is risk calculated?"
        ];
      }
      
      appendPrompts(prompts);
    }

    async function handleSend() {
      if (isWaiting) return;
      
      const text = inputEl.value.trim();
      if (!text) return;

      // 1. Send user message to UI
      appendMessage(text, 'user');
      inputEl.value = '';
      inputEl.style.height = 'auto'; // Reset size
      btnSend.disabled = true;

      // 2. Lock UI & show indicator
      isWaiting = true;
      showTypingIndicator();

      // Remove any trailing prompt buttons left behind
      document.querySelectorAll('.chatbot-prompts').forEach(e => e.remove());

      try {
        // 3. Dispatch to unified chat controller backend
        const res = await API.post('/chat', { message: text });
        hideTypingIndicator();
        
        if (res.ok && res.reply) {
          appendMessage(res.reply, 'bot');
        } else {
          appendMessage(res.error || "I'm having trouble connecting to the knowledge base right now.", 'bot', true);
        }
      } catch (err) {
        hideTypingIndicator();
        appendMessage("Network error communicating with the AI Assistant.", 'bot', true);
      } finally {
        isWaiting = false;
        inputEl.focus();
      }
    }
  }

})();
