/* MyWorks cloud MVP. This file uses Supabase's public REST/Auth APIs directly so
   the static Vercel build needs no Node runtime or client-side package bundle. */
(() => {
  'use strict';
  const config = window.MYWORKS_SUPABASE;
  const sessionKey = 'myworks-cloud-session-v1';
  const accountButton = document.querySelector('#cloudAccount');
  const dialog = document.querySelector('#cloudDialog');
  if (!config || !accountButton || !dialog) return;

  const signedOut = document.querySelector('#cloudSignedOut');
  const signedIn = document.querySelector('#cloudSignedIn');
  const email = document.querySelector('#cloudEmail');
  const password = document.querySelector('#cloudPassword');
  const userLabel = document.querySelector('#cloudUser');
  const status = document.querySelector('#cloudStatus');
  let session = readSession();

  function readSession() {
    try { return JSON.parse(sessionStorage.getItem(sessionKey) || 'null'); } catch (_) { return null; }
  }
  function writeSession(value) {
    session = value || null;
    if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
    else sessionStorage.removeItem(sessionKey);
    render();
  }
  function setStatus(message, error = false) {
    status.textContent = message || '';
    status.classList.toggle('error', error);
  }
  function render() {
    const loggedIn = Boolean(session?.access_token && session?.user?.email);
    signedOut.hidden = loggedIn;
    signedIn.hidden = !loggedIn;
    accountButton.textContent = loggedIn ? '云端已登录' : '云端登录';
    accountButton.setAttribute('aria-label', loggedIn ? '打开云端工作区' : '登录 MyWorks 云端工作区');
    if (loggedIn) userLabel.textContent = session.user.email;
  }
  function apiUrl(path) { return config.url.replace(/\/$/, '') + path; }
  async function request(path, options = {}) {
    const headers = {
      apikey: config.publishableKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(session?.access_token ? { Authorization: 'Bearer ' + session.access_token } : {}),
      ...(options.headers || {})
    };
    const response = await fetch(apiUrl(path), { ...options, headers });
    let body = null;
    try { body = await response.json(); } catch (_) {}
    if (!response.ok) {
      const message = body?.msg || body?.message || body?.error_description || body?.error || 'Supabase 请求失败。';
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }
    return body;
  }
  async function signIn() {
    const value = { email: email.value.trim(), password: password.value };
    if (!value.email || !value.password) return setStatus('请填写邮箱和密码。', true);
    setStatus('正在登录…');
    try {
      const result = await request('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify(value) });
      writeSession(result);
      password.value = '';
      setStatus('登录成功。现在可以选择上传或恢复工作区。');
    } catch (error) { setStatus(error.message, true); }
  }
  async function signUp() {
    const value = { email: email.value.trim(), password: password.value };
    if (!value.email || value.password.length < 6) return setStatus('请填写邮箱，并使用至少 6 位密码。', true);
    setStatus('正在注册…');
    try {
      const result = await request('/auth/v1/signup', { method: 'POST', body: JSON.stringify(value) });
      if (result?.access_token) {
        writeSession(result);
        password.value = '';
        setStatus('注册并登录成功。');
      } else {
        setStatus('注册成功。请先查收验证邮件，再回到这里登录。');
      }
    } catch (error) { setStatus(error.message, true); }
  }
  function localSnapshot() {
    if (typeof window.snapshot !== 'function') throw new Error('当前工作区尚未准备好，请刷新页面后重试。');
    return window.snapshot();
  }
  function isDemoWorkspace() {
    return document.querySelector('#scope')?.textContent.includes('虚构示例');
  }
  function hasWorkspaceData(workspace) {
    const reminder = workspace?.reminder;
    const preference = reminder?.preference;
    const hasCustomReminder = Boolean(
      (Array.isArray(reminder?.events) && reminder.events.length) ||
      (preference && (
        preference.frequency !== 'weekly' || preference.candidateThreshold !== 3 ||
        preference.quietStart !== '22:00' || preference.quietEnd !== '08:00' ||
        preference.paused === true || preference.lastShown > 0 || preference.snoozedUntil > 0
      ))
    );
    return Boolean(workspace && [
      workspace.notes, workspace.works, workspace.preferences,
      workspace.publications, workspace.feedbackThreads
    ].some(value => Array.isArray(value) && value.length) || hasCustomReminder);
  }
  async function pushSnapshot() {
    if (!session?.user?.id) return setStatus('请先登录。', true);
    if (isDemoWorkspace()) return setStatus('虚构示例不会上传。请先返回我的工作区，再导入自己的记录。', true);
    setStatus('正在上传当前工作区…');
    try {
      const workspace = localSnapshot();
      if (!hasWorkspaceData(workspace)) return setStatus('当前工作区没有可同步的内容。请先导入记录或从云端恢复。', true);
      await request('/rest/v1/myworks_workspaces?on_conflict=user_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: session.user.id, workspace })
      });
      setStatus('已上传当前工作区。之后的本地改动不会自动上传。');
    } catch (error) { setStatus(error.message, true); }
  }
  async function pullSnapshot() {
    if (!session?.user?.id) return setStatus('请先登录。', true);
    if (!window.confirm('从云端恢复会替换当前浏览器里的记录、作品和偏好。请确认已下载本地备份。')) return;
    setStatus('正在读取云端工作区…');
    try {
      const rows = await request('/rest/v1/myworks_workspaces?select=workspace,updated_at&user_id=eq.' + encodeURIComponent(session.user.id));
      const workspace = rows?.[0]?.workspace;
      if (!workspace) return setStatus('云端还没有工作区快照。先上传一次当前工作区。', true);
      if (typeof window.recover !== 'function') throw new Error('当前工作区尚未准备好，请刷新页面后重试。');
      window.recover(workspace, true);
      if (typeof window.persist === 'function') await window.persist();
      setStatus('已从云端恢复。请重新检查作品的脱敏和发布状态。');
    } catch (error) { setStatus(error.message, true); }
  }
  async function signOut() {
    try { if (session?.access_token) await request('/auth/v1/logout', { method: 'POST' }); }
    catch (_) { /* Clear local session even when the remote session is already gone. */ }
    writeSession(null);
    setStatus('已退出登录。本地浏览器副本仍保留。');
  }
  accountButton.addEventListener('click', () => {
    render();
    setStatus('');
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  });
  document.querySelector('#cloudClose')?.addEventListener('click', () => dialog.close());
  document.querySelector('#cloudLogin')?.addEventListener('click', signIn);
  document.querySelector('#cloudRegister')?.addEventListener('click', signUp);
  document.querySelector('#cloudPush')?.addEventListener('click', pushSnapshot);
  document.querySelector('#cloudPull')?.addEventListener('click', pullSnapshot);
  document.querySelector('#cloudLogout')?.addEventListener('click', signOut);
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  render();
  window.MyWorksCloud = Object.freeze({ pushSnapshot, pullSnapshot, signOut, getSession: () => session });
})();
