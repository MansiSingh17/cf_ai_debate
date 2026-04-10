// html.ts — Frontend served directly from the Worker.
// Uses string concatenation throughout to avoid backtick conflicts
// with TypeScript template literals.

export function getHTML(): string {
  const css = `
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg: #0c0c12; --surface: #16161e; --border: #2a2a3a;
      --text: #e2e2e8; --muted: #6b6b80; --user: #2563eb;
      --ai-bg: #1e1e2a; --accent: #818cf8; --win: #22c55e; --lose: #ef4444;
    }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--text); height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .screen { display: none; width: 100%; max-width: 680px; padding: 1.5rem; }
    .screen.active { display: flex; flex-direction: column; }
    #start-screen { gap: 2rem; align-items: center; text-align: center; }
    .logo { font-size: 2.5rem; font-weight: 700; letter-spacing: -0.05em; }
    .logo span { color: var(--accent); }
    .tagline { color: var(--muted); font-size: 1.05rem; }
    .form-card { background: var(--surface); border: 1px solid var(--border); border-radius: 1rem; padding: 2rem; width: 100%; display: flex; flex-direction: column; gap: 1.25rem; }
    label { display: flex; flex-direction: column; gap: 0.5rem; font-size: 0.8rem; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.07em; text-align: left; }
    input[type="text"] { background: var(--bg); border: 1px solid var(--border); border-radius: 0.5rem; color: var(--text); font-size: 1rem; padding: 0.75rem 1rem; outline: none; transition: border-color 0.15s; font-family: inherit; width: 100%; }
    input[type="text"]:focus { border-color: var(--accent); }
    .side-picker { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .side-btn { padding: 0.875rem; border-radius: 0.5rem; border: 2px solid var(--border); background: transparent; color: var(--muted); font-size: 0.95rem; font-weight: 600; cursor: pointer; transition: all 0.15s; font-family: inherit; }
    .side-btn:hover { border-color: var(--accent); color: var(--text); }
    .side-btn.selected { border-color: var(--accent); color: var(--accent); background: rgba(129,140,248,0.08); }
    .btn-primary { background: var(--accent); color: #fff; border: none; border-radius: 0.5rem; padding: 0.875rem 1.5rem; font-size: 1rem; font-weight: 600; cursor: pointer; transition: opacity 0.15s; font-family: inherit; }
    .btn-primary:hover { opacity: 0.88; }
    .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }
    .error { color: var(--lose); font-size: 0.85rem; display: none; }
    #chat-screen { height: 100dvh; max-width: 100%; padding: 0; justify-content: space-between; }
    .chat-header { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.5rem; border-bottom: 1px solid var(--border); background: var(--surface); flex-shrink: 0; gap: 1rem; }
    .header-info h2 { font-size: 0.95rem; font-weight: 600; }
    .header-info p  { font-size: 0.78rem; color: var(--muted); margin-top: 0.2rem; }
    .header-right { display: flex; align-items: center; gap: 0.75rem; flex-shrink: 0; }
    .round-badge { background: rgba(129,140,248,0.1); color: var(--accent); border: 1px solid rgba(129,140,248,0.2); border-radius: 999px; padding: 0.3rem 0.75rem; font-size: 0.78rem; font-weight: 600; }
    .btn-end { background: transparent; color: var(--muted); border: 1px solid var(--border); border-radius: 0.4rem; padding: 0.35rem 0.75rem; font-size: 0.78rem; cursor: pointer; transition: all 0.15s; font-family: inherit; }
    .btn-end:hover { border-color: var(--lose); color: var(--lose); }
    .messages { flex: 1; overflow-y: auto; padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem; }
    .message { display: flex; gap: 0.75rem; max-width: 80%; }
    .message.user { align-self: flex-end; flex-direction: row-reverse; }
    .avatar { width: 2rem; height: 2rem; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.7rem; font-weight: 700; flex-shrink: 0; align-self: flex-end; }
    .message.ai   .avatar { background: rgba(129,140,248,0.15); color: var(--accent); }
    .message.user .avatar { background: var(--user); color: #fff; }
    .bubble { padding: 0.75rem 1rem; border-radius: 1rem; font-size: 0.93rem; line-height: 1.6; }
    .message.ai   .bubble { background: var(--ai-bg); border: 1px solid var(--border); border-radius: 0.25rem 1rem 1rem 1rem; }
    .message.user .bubble { background: var(--user); color: #fff; border-radius: 1rem 0.25rem 1rem 1rem; }
    .typing { display: flex; gap: 5px; padding: 0.875rem 1rem; align-items: center; }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); animation: bounce 1.3s infinite ease-in-out; }
    .dot:nth-child(2) { animation-delay: 0.18s; }
    .dot:nth-child(3) { animation-delay: 0.36s; }
    @keyframes bounce { 0%,80%,100% { transform: scale(0.55); opacity: 0.35; } 40% { transform: scale(1); opacity: 1; } }
    .chat-footer { padding: 1rem 1.5rem; border-top: 1px solid var(--border); background: var(--surface); display: flex; gap: 0.75rem; flex-shrink: 0; align-items: flex-end; }
    .chat-footer textarea { flex: 1; background: var(--bg); border: 1px solid var(--border); border-radius: 0.75rem; color: var(--text); font-size: 0.93rem; padding: 0.75rem 1rem; outline: none; resize: none; height: 2.75rem; max-height: 8rem; font-family: inherit; transition: border-color 0.15s; line-height: 1.4; }
    .chat-footer textarea:focus { border-color: var(--accent); }
    .btn-send { background: var(--accent); color: #fff; border: none; border-radius: 0.5rem; padding: 0 1.25rem; height: 2.75rem; font-size: 0.9rem; font-weight: 600; cursor: pointer; transition: opacity 0.15s; font-family: inherit; flex-shrink: 0; }
    .btn-send:hover { opacity: 0.88; }
    .btn-send:disabled { opacity: 0.4; cursor: not-allowed; }
    #result-screen { gap: 1.5rem; align-items: center; }
    .result-card { background: var(--surface); border: 1px solid var(--border); border-radius: 1rem; padding: 2rem; width: 100%; display: flex; flex-direction: column; gap: 1.5rem; }
    .winner-banner { text-align: center; padding: 1.25rem; border-radius: 0.75rem; font-size: 1.3rem; font-weight: 700; }
    .winner-banner.user { background: rgba(34,197,94,0.1);   color: var(--win);    border: 1px solid rgba(34,197,94,0.2);   }
    .winner-banner.ai   { background: rgba(239,68,68,0.1);   color: var(--lose);   border: 1px solid rgba(239,68,68,0.2);   }
    .winner-banner.tie  { background: rgba(129,140,248,0.1); color: var(--accent); border: 1px solid rgba(129,140,248,0.2); }
    .scores { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .score-box { background: var(--bg); border: 1px solid var(--border); border-radius: 0.75rem; padding: 1.25rem; text-align: center; }
    .score-label { font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.07em; }
    .score-value { font-size: 2.5rem; font-weight: 700; margin: 0.25rem 0; }
    .score-side  { font-size: 0.78rem; color: var(--muted); }
    .analysis { font-size: 0.92rem; line-height: 1.7; color: var(--muted); border-top: 1px solid var(--border); padding-top: 1rem; }
  `;

  const js = `
    var sessionId = null, userSide = 'for', aiSide = 'against', round = 0, sending = false;

    function selectSide(side) {
      userSide = side;
      document.querySelectorAll('.side-btn').forEach(function(b) {
        b.classList.toggle('selected', b.getAttribute('data-side') === side);
      });
    }

    function showScreen(id) {
      document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
      document.getElementById(id).classList.add('active');
    }

    function startDebate() {
      var topic = document.getElementById('topic-input').value.trim();
      var errorEl = document.getElementById('start-error');
      if (!topic) { errorEl.textContent = 'Please enter a debate topic.'; errorEl.style.display = 'block'; return; }
      errorEl.style.display = 'none';
      var btn = document.getElementById('start-btn');
      btn.disabled = true; btn.textContent = 'Starting\u2026';
      fetch('/api/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: topic, userSide: userSide }) })
        .then(function(r) { if (!r.ok) throw new Error(); return r.json(); })
        .then(function(data) {
          sessionId = data.sessionId; aiSide = data.aiSide; round = 0;
          document.getElementById('chat-topic').textContent = topic;
          document.getElementById('chat-sides').textContent = 'You: ' + cap(userSide) + ' \u00b7 AI: ' + cap(aiSide);
          document.getElementById('messages').innerHTML = '';
          document.getElementById('round-badge').textContent = 'Round 0';
          showScreen('chat-screen');
          addMessage('ai', data.opening);
          document.getElementById('msg-input').focus();
        })
        .catch(function() { errorEl.textContent = 'Something went wrong. Try again.'; errorEl.style.display = 'block'; })
        .finally(function() { btn.disabled = false; btn.textContent = 'Start Debate \u2192'; });
    }

    function sendMessage() {
      if (sending || !sessionId) return;
      var input = document.getElementById('msg-input');
      var content = input.value.trim();
      if (!content) return;
      sending = true; input.value = ''; autoResize(input);
      document.getElementById('send-btn').disabled = true;
      addMessage('user', content);
      var typingEl = addTyping();
      fetch('/api/debate/' + sessionId + '/message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: content }) })
        .then(function(r) { if (!r.ok) throw new Error(); return r.json(); })
        .then(function(data) {
          typingEl.remove();
          round = data.round;
          document.getElementById('round-badge').textContent = 'Round ' + data.round;
          addMessage('ai', data.reply);
        })
        .catch(function() { typingEl.remove(); addMessage('ai', 'Something went wrong. Please try again.'); })
        .finally(function() { sending = false; document.getElementById('send-btn').disabled = false; document.getElementById('msg-input').focus(); });
    }

    function endDebate() {
      if (!sessionId) return;
      if (!confirm('End the debate and get your score?')) return;
      fetch('/api/debate/' + sessionId + '/score', { method: 'POST', headers: { 'Content-Type': 'application/json' } })
        .then(function(r) { return r.json().then(function(d) { if (!r.ok) throw d; return d; }); })
        .then(function(result) { renderResult(result); })
        .catch(function(e) { alert(e && e.error ? e.error : 'Add a few more arguments before scoring.'); });
    }

    function renderResult(result) {
      var topic = document.getElementById('chat-topic').textContent;
      var winText = result.winner === 'user' ? '\uD83C\uDFC6 You won!' : result.winner === 'ai' ? '\uD83E\uDD16 AI wins' : '\uD83E\uDD1D It&#39;s a tie';
      var userColor = result.winner === 'user' ? 'var(--win)' : 'var(--text)';
      var aiColor   = result.winner === 'ai'   ? 'var(--lose)' : 'var(--text)';
      document.getElementById('result-card').innerHTML =
        '<div class="winner-banner ' + result.winner + '">' + winText + '</div>' +
        '<div><p style="font-size:.75rem;color:var(--muted);text-transform:uppercase;margin-bottom:.4rem">Topic</p><p style="font-weight:500">' + esc(topic) + '</p></div>' +
        '<div class="scores">' +
          '<div class="score-box"><p class="score-label">Your Score</p><p class="score-value" style="color:' + userColor + '">' + result.userScore + '</p><p class="score-side">' + cap(userSide) + '</p></div>' +
          '<div class="score-box"><p class="score-label">AI Score</p><p class="score-value" style="color:' + aiColor + '">' + result.aiScore + '</p><p class="score-side">' + cap(aiSide) + '</p></div>' +
        '</div>' +
        '<div class="analysis"><strong style="color:var(--text);display:block;margin-bottom:.5rem">Judge&#39;s Analysis</strong>' + esc(result.analysis) + '</div>';
      showScreen('result-screen');
    }

    function resetDebate() {
      sessionId = null; userSide = 'for'; aiSide = 'against'; round = 0;
      document.getElementById('topic-input').value = '';
      selectSide('for');
      showScreen('start-screen');
    }

    function addMessage(role, content) {
      var msgs = document.getElementById('messages');
      var el = document.createElement('div');
      el.className = 'message ' + role;
      el.innerHTML = '<div class="avatar">' + (role === 'user' ? 'You' : 'AI') + '</div><div class="bubble">' + esc(content) + '</div>';
      msgs.appendChild(el);
      msgs.scrollTop = msgs.scrollHeight;
      return el;
    }

    function addTyping() {
      var msgs = document.getElementById('messages');
      var el = document.createElement('div');
      el.className = 'message ai';
      el.innerHTML = '<div class="avatar">AI</div><div class="bubble typing"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div>';
      msgs.appendChild(el);
      msgs.scrollTop = msgs.scrollHeight;
      return el;
    }

    function handleKey(e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }
    function autoResize(el) { el.style.height = '2.75rem'; el.style.height = Math.min(el.scrollHeight, 128) + 'px'; }
    function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
    function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\\n/g,'<br>'); }
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DebateAI</title>
  <style>${css}</style>
</head>
<body>
  <div id="start-screen" class="screen active">
    <div class="logo">Debate<span>AI</span></div>
    <p class="tagline">Pick a topic. Pick a side. Defend it.</p>
    <div class="form-card">
      <label>Debate Topic
        <input type="text" id="topic-input" placeholder="e.g. Remote work is better than office work" />
      </label>
      <label>Your Position
        <div class="side-picker">
          <button class="side-btn selected" data-side="for" onclick="selectSide('for')">&#128077; For</button>
          <button class="side-btn" data-side="against" onclick="selectSide('against')">&#128078; Against</button>
        </div>
      </label>
      <p id="start-error" class="error"></p>
      <button class="btn-primary" id="start-btn" onclick="startDebate()">Start Debate &#8594;</button>
    </div>
  </div>

  <div id="chat-screen" class="screen">
    <div class="chat-header">
      <div class="header-info">
        <h2 id="chat-topic"></h2>
        <p id="chat-sides"></p>
      </div>
      <div class="header-right">
        <span class="round-badge" id="round-badge">Round 0</span>
        <button class="btn-end" onclick="endDebate()">End &amp; Score</button>
      </div>
    </div>
    <div class="messages" id="messages"></div>
    <div class="chat-footer">
      <textarea id="msg-input" placeholder="Make your argument\u2026 (Enter to send, Shift+Enter for newline)" onkeydown="handleKey(event)" oninput="autoResize(this)"></textarea>
      <button class="btn-send" id="send-btn" onclick="sendMessage()">Send</button>
    </div>
  </div>

  <div id="result-screen" class="screen">
    <div class="logo">Debate<span>AI</span></div>
    <div class="result-card" id="result-card"></div>
    <button class="btn-primary" onclick="resetDebate()">Debate Again</button>
  </div>

  <script>${js}</script>
</body>
</html>`;
}