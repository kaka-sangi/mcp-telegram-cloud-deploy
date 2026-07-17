import type { FC } from "hono/jsx";
import { config } from "../config.js";
import { button, card, hidden, input, label, qrContainer, spinner, status, step, subtitle, title } from "../styles.js";
import { Layout } from "./Layout.js";
import { TwoFactorBlock, twoFactorSetupScript } from "./qr-2fa-inline.js";

const clientScript = `
  let eventSource = null;

  function startLogin() {
    const raw = document.getElementById('userId').value.trim();
    const userId = raw.replace(/^@+/, '');
    if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(userId)) {
      document.getElementById('status').textContent =
        'Enter a valid Telegram username (5–32 chars, start with a letter). This is also your /my login key.';
      return;
    }
    document.getElementById('userId').value = userId;

    document.getElementById('login-form').style.display = 'none';
    document.getElementById('qr-section').style.display = 'block';
    document.getElementById('startBtn').disabled = true;
    eventSource = new EventSource('/login/qr?userId=' + encodeURIComponent(userId));
    window.__setupTwoFactor(eventSource);

    eventSource.addEventListener('qr', (e) => {
      const data = JSON.parse(e.data);
      document.getElementById('qr-container').innerHTML =
        '<img src="' + data.dataUrl + '" alt="QR Code">';
    });

    eventSource.addEventListener('status', (e) => {
      const data = JSON.parse(e.data);
      document.getElementById('status').textContent = data.message;
    });

    eventSource.addEventListener('connected', async (e) => {
      const data = JSON.parse(e.data);
      eventSource.close();
      document.getElementById('qr-section').style.display = 'none';
      const result = document.getElementById('result');
      result.style.display = 'block';
      result.innerHTML =
        '<div style="background:#F4F4F7;border:1px solid #007AFF;border-radius:12px;padding:20px;margin:20px 0">' +
        '<h2 style="color:#007AFF;font-size:20px;margin-bottom:8px">Connected!</h2>' +
        '<p>' + window.__esc(data.name || '') + ' (@' + window.__esc(data.username || 'unknown') + ')</p>' +
        '<p style="margin-top:12px;font-size:13px;color:#707579">Session saved. Redirecting…</p>' +
        '</div>';
      // Cookie = form userId only (session PK). No live-username fallback.
      const cookieOwner = document.getElementById('userId').value.trim().replace(/^@+/, '');
      try {
        if (/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(cookieOwner)) {
          const res = await fetch('/oauth/authorize/qr/cookie', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: cookieOwner }),
            credentials: 'same-origin',
          });
          if (!res.ok) {
            document.getElementById('status').textContent = 'Cookie set failed (' + res.status + ')';
          }
        } else {
          document.getElementById('status').textContent =
            'Session saved but cookie key invalid — re-login with a valid username.';
          return;
        }
      } catch {}
      window.location.href = '/my/settings';
    });

    eventSource.addEventListener('error_msg', (e) => {
      const data = JSON.parse(e.data);
      eventSource.close();
      document.getElementById('qr-section').style.display = 'none';
      const result = document.getElementById('result');
      result.style.display = 'block';
      result.innerHTML =
        '<div style="background:#F4F4F7;border:1px solid #E53935;border-radius:12px;padding:20px;margin:20px 0"><p>' + window.__esc(data.message) + '</p></div>';
    });

    eventSource.onerror = () => {
      document.getElementById('status').textContent = 'Connection lost. Refresh to retry.';
    };
  }

  document.getElementById('userId').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') startLogin();
  });
`;

export const LoginPage: FC = () => {
  return (
    <Layout title={`${config.brandName} — Login`}>
      <div class={card}>
        <h1 class={title}>{config.brandName}</h1>
        <p class={subtitle}>Connect your Telegram account</p>

        <div id="login-form">
          <label class={label} for="userId">
            Your username
          </label>
          <input class={input} type="text" id="userId" placeholder="your_username" required autofocus />
          <button type="button" class={button} id="startBtn" onclick="startLogin()">
            Start QR Login
          </button>
          <div class={step}>
            <strong>Step 1:</strong> Enter your username
          </div>
          <div class={step}>
            <strong>Step 2:</strong> Scan the QR code with Telegram
          </div>
          <div class={step}>
            <strong>Step 3:</strong> Open Telegram &gt; Settings &gt; Devices &gt; Link Desktop Device
          </div>
        </div>

        <div id="qr-section" class={hidden}>
          <div class={qrContainer} id="qr-container">
            <div class={spinner} />
          </div>
          <div class={status} id="status">
            Connecting...
          </div>
          <TwoFactorBlock />
        </div>

        <div id="result" class={hidden} />
      </div>

      <script dangerouslySetInnerHTML={{ __html: twoFactorSetupScript }} />
      <script dangerouslySetInnerHTML={{ __html: clientScript }} />
    </Layout>
  );
};
