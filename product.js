(() => {
  const body = document.body;
  const isMyWorks = body.classList.contains('product-page--myworks');
  const isDaytalk = body.classList.contains('product-page--daytalk');
  const lang = () => body.dataset.lang === 'en' ? 'en' : 'zh';
  const text = (zh, en) => lang() === 'en' ? en : zh;
  const previewImages = [...document.querySelectorAll('[data-preview-image]')];
  const installStatus = document.querySelector('#install-status');
  const syncPreviewImage = () => {
    previewImages.forEach((image) => {
      image.src = lang() === 'en' ? 'assets/myworks-preview-en.png' : 'assets/myworks-preview-zh.png';
      image.alt = lang() === 'en' ? 'MyWorks weekly review workspace' : 'MyWorks 周回顾工作台';
    });
  };
  const syncStatus = () => {
    if (!installStatus?.dataset.state) return;
    const state = installStatus.dataset.state;
    installStatus.textContent = state === 'copied'
      ? text('完整提示词已复制，请粘贴到你的 Agent 对话中。', 'Full prompt copied. Paste it into your Agent chat.').trim()
      : state === 'ready'
        ? text('完整提示词已展开。你可以点击复制，也可以手动选中后复制。', 'The full prompt is ready. Copy it with the button or select it manually.').trim()
      : state === 'manual'
        ? text('已选中完整提示词，请按 ⌘C 复制。Windows 或 Linux 使用 Ctrl+C。', 'The full prompt is selected. Press ⌘C to copy. Use Ctrl+C on Windows or Linux.').trim()
        : text('自动复制失败，下面的完整提示词已选中，请手动复制。', 'Automatic copy failed. The full prompt is selected below for manual copying.').trim();
  };
  const syncLanguageDependentUi = () => { syncPreviewImage(); syncStatus(); };
  syncLanguageDependentUi();
  new MutationObserver(syncLanguageDependentUi).observe(body, { attributes: true, attributeFilter: ['data-lang'] });
  const installPrompt = () => text(
    '请在当前 Agent 工具中安装 MyWorks Skill。\n来源：https://github.com/FiveHourLabs/myworks-skill/tree/main/skills/myworks\n请先识别当前工具支持的原生扩展方式。若支持 Agent Skills、SkillHub、插件或扩展，优先使用原生入口。若支持 SKILL.md 目录，安装 skills/myworks；若只能导入 ZIP，就下载仓库 ZIP 后导入该目录。不要假设当前工具是 Codex 或 Claude Code，也不要要求我使用 Node.js、npm 或 npx。如果当前工具不支持这些方式，请阅读 README，选择对应的无 npx 平台安装脚本或说明，并明确告诉我兼容性边界。安装前告诉我将修改的本机路径、文件和工具配置，等待确认。安装完成后告诉我如何在当前工具中调用 MyWorks。',
    'Please install the MyWorks Skill in the current Agent tool.\nSource: https://github.com/FiveHourLabs/myworks-skill/tree/main/skills/myworks\nFirst identify the native extension method supported by this tool. If it supports Agent Skills, SkillHub, plugins, or extensions, use the native entry point. If it supports a SKILL.md directory, install skills/myworks. If it only imports ZIP files, download the repository ZIP and import that folder. Do not assume this is Codex or Claude Code, and do not require Node.js, npm, or npx. If none of these methods are supported, read the README, choose the platform installer that does not require npx, and state the compatibility limits. Tell me which local paths, files, and tool configuration will change, then wait for confirmation. After installation, tell me how to invoke MyWorks in this tool.'
  );
  const copyText = async (value) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (_) {}
    const fallback = document.createElement('textarea');
    fallback.value = value;
    fallback.setAttribute('readonly', '');
    fallback.style.position = 'fixed';
    fallback.style.opacity = '0';
    document.body.appendChild(fallback);
    fallback.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (_) {}
    fallback.remove();
    return copied;
  };
  const openers = [...document.querySelectorAll('.screen')];
  const dialog = document.querySelector('.image-view');
  const installLinks = [...document.querySelectorAll('[data-install-skill]')];
  const installDialog = document.querySelector('#install-dialog');
  const installPromptField = document.querySelector('#install-prompt');
  const copyInstallButton = document.querySelector('#copy-install-prompt');
  const selectInstallButton = document.querySelector('#select-install-prompt');
  const selectPrompt = () => {
    if (!installPromptField) return;
    installPromptField.focus();
    installPromptField.select();
    installPromptField.setSelectionRange(0, installPromptField.value.length);
  };
  const syncInstallPrompt = () => {
    if (installPromptField) installPromptField.value = installPrompt();
  };
  const openInstallDialog = async (fallbackHref) => {
    syncInstallPrompt();
    if (installDialog?.showModal) installDialog.showModal();
    else installDialog?.setAttribute('open', '');
    if (installStatus) {
      installStatus.dataset.state = 'ready';
      syncStatus();
    }
    const copied = await copyText(installPrompt());
    if (installStatus) {
      installStatus.dataset.state = copied ? 'copied' : 'failed';
      syncStatus();
    }
    if (!copied) selectPrompt();
    if (!installDialog && !copied && fallbackHref) window.location.href = fallbackHref;
  };
  installLinks.forEach((installLink) => installLink.addEventListener('click', (event) => {
    event.preventDefault();
    openInstallDialog(installLink.href);
  }));
  copyInstallButton?.addEventListener('click', async () => {
    syncInstallPrompt();
    const copied = await copyText(installPromptField?.value || installPrompt());
    if (installStatus) {
      installStatus.dataset.state = copied ? 'copied' : 'failed';
      syncStatus();
    }
    if (!copied) selectPrompt();
  });
  selectInstallButton?.addEventListener('click', () => {
    selectPrompt();
    if (installStatus) {
      installStatus.dataset.state = 'manual';
      installStatus.textContent = text('已选中完整提示词，请按 ⌘C 复制。Windows 或 Linux 使用 Ctrl+C。', 'The full prompt is selected. Press ⌘C to copy. Use Ctrl+C on Windows or Linux.').trim();
    }
  });
  new MutationObserver(syncInstallPrompt).observe(body, { attributes: true, attributeFilter: ['data-lang'] });
  openers.forEach((button) => button.addEventListener('click', () => {
    if (dialog?.showModal) dialog.showModal();
    else dialog?.setAttribute('open', '');
  }));
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  if (isMyWorks && document.querySelector('.topics')) {
    const topics = [
      { zh: '简化报名', en: 'Sign-up', quoteZh: '用户卡在验证码，我决定先去掉注册步骤。', quoteEn: 'Users got stuck at verification, so I decided to remove registration first.', draftZh: '为了让第一次来读书会的老人也能报名，我保留了免注册入口。三位志愿者均独立完成报名，第二轮走查已记录。', draftEn: 'I kept registration-free sign-up so first-time attendees could join. Three volunteers completed it independently in the second walkthrough.' },
      { zh: '改写提纲', en: 'Discussion', quoteZh: '把八道讨论题缩成三道，让参与者先讲自己的经历。', quoteEn: 'I cut eight discussion questions to three so people could start with their own stories.', draftZh: '我把书摘移到附录，让参与者先讲一个亲身经历。新版主持提纲已经完成，现场反馈待收齐。', draftEn: 'I moved the excerpts to an appendix so people can start with a personal story. The new host guide is ready, and live feedback is open.' },
      { zh: '核对名册', en: 'Roster', quoteZh: '按姓名合并会误删同名的人，改用报名编号。', quoteEn: 'Merging by name can delete people with the same name, so I switched to sign-up IDs.', draftZh: '我用两条同名样例复现问题，并要求去重前保留不同报名编号。旧规则测试未通过。', draftEn: 'I reproduced the issue with two people sharing a name and required distinct sign-up IDs. The old rule failed the test.' }
    ];
    const buttons = [...document.querySelectorAll('.topics button')];
    const quote = document.querySelector('.quote');
    const draft = document.querySelector('#draft');
    const renderTopic = (index) => {
      const item = topics[index];
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      quote.textContent = '“' + text(item.quoteZh, item.quoteEn) + '”';
      draft.value = text(item.draftZh, item.draftEn);
      draft.dataset.topic = String(index);
    };
    buttons.forEach((button, index) => button.addEventListener('click', () => renderTopic(index)));
    renderTopic(0);
    document.querySelector('#copy')?.addEventListener('click', async () => {
      const value = draft.value;
      try {
        await navigator.clipboard.writeText(value);
      } catch (_) {
        draft.select();
        document.execCommand('copy');
        draft.setSelectionRange(0, 0);
      }
      const copied = document.querySelector('#copied');
      if (copied) {
        copied.textContent = text('已复制', 'Copied');
        window.setTimeout(() => { copied.textContent = ''; }, 2200);
      }
    });
    const syncDraft = () => {
      const index = Number(draft.dataset.topic || 0);
      const item = topics[index];
      quote.textContent = '“' + text(item.quoteZh, item.quoteEn) + '”';
      draft.value = text(item.draftZh, item.draftEn);
    };
    new MutationObserver(syncDraft).observe(body, { attributes: true, attributeFilter: ['data-lang'] });
  }

  if (isDaytalk) {
    const challenges = [
      { promptZh: '我今晚只有一个小时。想玩什么游戏？', promptEn: 'I have only one hour tonight. What game should I play?', options: [['I have only got an hour tonight.', '自然、口语', 'Natural in conversation'], ['I only possess one hour tonight.', '语法正确但很生硬', 'Grammatically correct, but stiff'], ['I have one clock tonight.', '不表达时间长度', 'Does not express a length of time']], answer: 0, feedbackZh: 'only got an hour = 今晚只有一小时，很自然的口语表达。', feedbackEn: '“Only got an hour” is a natural way to say you have one hour.' },
      { promptZh: '我想和朋友一起玩。', promptEn: 'I like playing games with my friends.', options: [['I like playing games with my friends.', '表达习惯和兴趣', 'A natural way to describe a habit'], ['I like play games with my friends.', 'like 后面要用 playing', 'Use playing after like'], ['I am like games with friends.', '缺少正确的动词结构', 'The verb structure is incomplete']], answer: 0, feedbackZh: 'like doing something = 喜欢做某事，把它留到下次再用。', feedbackEn: '“Like doing something” describes an activity you enjoy.' },
      { promptZh: '我决定继续做这个产品。', promptEn: 'I decided to keep building this product.', options: [['I decided to go ahead with it.', '自然、明确', 'Natural and clear'], ['I decided to go forward it.', '少了正确的介词', 'The preposition is missing'], ['I decide continue this product.', '时态和结构需要调整', 'The tense and structure need work']], answer: 0, feedbackZh: 'go ahead with something = 继续做已经决定的事。', feedbackEn: '“Go ahead with something” means to continue with a decision.' }
    ];
    let index = 0;
    let saved = 0;
    const prompt = document.querySelector('#prompt');
    const challenge = document.querySelector('#challenge');
    const choices = document.querySelector('#choices');
    const feedback = document.querySelector('#feedback');
    const actions = document.querySelector('.exercise .practice-actions');
    const next = document.querySelector('#next');
    const save = document.querySelector('#save');
    const review = document.querySelector('#review');
    const count = document.querySelector('#count');
    const updateSaveLabel = () => {
      const label = save?.querySelector('span');
      if (label) label.textContent = text('加入复习', 'Save for review');
    };
    const render = () => {
      const item = challenges[index];
      prompt.textContent = lang() === 'en' ? item.promptEn : item.promptZh;
      challenge.textContent = text('请选择一个更自然的说法', 'Choose the more natural version');
      feedback.textContent = '';
      actions.hidden = true;
      choices.replaceChildren(...item.options.map(([value, hint, hintEn], choiceIndex) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = '<strong>' + value + '</strong><span>' + (lang() === 'en' ? hintEn : hint) + '</span>';
        button.addEventListener('click', () => {
          [...choices.children].forEach((child) => { child.disabled = true; });
          button.classList.add(choiceIndex === item.answer ? 'correct' : 'incorrect');
          if (choiceIndex !== item.answer) choices.children[item.answer].classList.add('correct');
          feedback.textContent = choiceIndex === item.answer ? text(item.feedbackZh, item.feedbackEn) : text('先看绿色答案，再试着把它说一遍。', 'Try the green answer once, then say it out loud.');
          actions.hidden = false;
        });
        return button;
      }));
    };
    next?.addEventListener('click', () => { index = (index + 1) % challenges.length; render(); });
    save?.addEventListener('click', () => { saved += 1; count.textContent = ' · ' + saved; feedback.textContent = text('已加入复习，下一次换个场景再说。', 'Saved for review. Use it in a new scene next time.'); });
    review?.addEventListener('click', () => { saved += 1; count.textContent = ' · ' + saved; review.setAttribute('aria-pressed', 'true'); feedback.textContent = text('已加入复习。', 'Saved for review.'); });
    render();
    updateSaveLabel();
    new MutationObserver(() => { render(); updateSaveLabel(); }).observe(body, { attributes: true, attributeFilter: ['data-lang'] });
  }
})();

