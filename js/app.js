(function (global) {
  'use strict';

  var PetApp = (global.PetApp = global.PetApp || {});
  var Storage = PetApp.Storage;
  var Pets = PetApp.Pets;
  var Sound = PetApp.Sound;
  var FX = PetApp.FX;
  var ImgDB = PetApp.ImgDB;

  var MODE_KEY = 'family_pet_mode_v1';
  var TIP_DISMISSED_KEY = 'family_pet_tip_dismissed_v1';

  var appState = null;
  var activeTab = 'pet';
  var taskFilter = 'all';
  var dexRarityFilter = 'ALL';
  var isParentMode = true;
  var tipDismissed = false;
  var quoteIndex = 0;
  var crackTaps = 0;
  var isFeedingAnim = false;
  var syncTimer = null;
  var pendingUploadKey = null;
  var pendingUploadCallback = null;

  var TASK_EMOJIS = ['🪥', '✏️', '📖', '🧸', '🍚', '🌙', '🤝', '⚽', '📵', '📚', '💪', '👨‍👧', '🐢', '📱'];
  var WISH_EMOJIS = ['📺', '🍕', '📚', '🎡', '🎨', '🎁', '🍦', '🎮', '🎬', '🏕️', '🧩', '🚲'];
  var KID_EMOJIS = ['🐣', '🐻', '🐰', '🦊', '🐯', '🦁', '🐼', '🐸', '🦄', '👨'];

  var SUPABASE_SQL =
    'create table if not exists public.family_rooms (\n' +
    '  room_code text primary key,\n' +
    '  data jsonb not null,\n' +
    '  updated_at bigint not null\n' +
    ');\n\n' +
    'alter table public.family_rooms enable row level security;\n\n' +
    'create policy "Allow anon read write" on public.family_rooms\n' +
    '  for all using (true) with check (true);';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getActiveKid() {
    if (!appState || !appState.kids.length) return null;
    for (var i = 0; i < appState.kids.length; i++) {
      if (appState.kids[i].id === appState.activeKidId) return appState.kids[i];
    }
    return appState.kids[0];
  }

  function getKidById(id) {
    for (var i = 0; i < appState.kids.length; i++) {
      if (appState.kids[i].id === id) return appState.kids[i];
    }
    return null;
  }

  function getEffectiveStage(kid) {
    var info = Pets.getStageInfo(kid.exp);
    if (!kid.hatched && info.stageIndex >= 1) {
      return {
        stageIndex: 0,
        stageName: Pets.STAGES[0].name,
        minExp: 0,
        nextThreshold: 20,
        progressPercent: 100,
        expToNext: 0,
        readyToHatch: true
      };
    }
    info.readyToHatch = false;
    return info;
  }

  function formatTime(ts) {
    var d = new Date(ts);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    return m + '-' + day + ' ' + hh + ':' + mm;
  }

  function showToast(text, undoLogId) {
    var box = document.getElementById('toastContainer');
    var el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<span>' + esc(text) + '</span>' + (undoLogId ? '<button type="button" class="toast-undo">撤回</button>' : '');
    box.appendChild(el);
    if (undoLogId) {
      el.querySelector('.toast-undo').addEventListener('click', function () {
        undoLog(undoLogId);
        if (el.parentNode) el.parentNode.removeChild(el);
      });
    }
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3600);
  }

  function openModal(html) {
    var backdrop = document.getElementById('modalBackdrop');
    var card = document.getElementById('modalCard');
    card.innerHTML = html;
    backdrop.classList.remove('hidden');
  }

  function closeModal() {
    var backdrop = document.getElementById('modalBackdrop');
    var card = document.getElementById('modalCard');
    backdrop.classList.add('hidden');
    card.innerHTML = '';
  }

  function setMode(parent) {
    isParentMode = Boolean(parent);
    try {
      global.localStorage.setItem(MODE_KEY, isParentMode ? 'parent' : 'kid');
    } catch (e) {}
    renderAll();
  }

  function requireParent(onSuccess) {
    if (isParentMode) {
      onSuccess();
      return;
    }
    openPinModal('输入家长 PIN 码解锁', function () {
      setMode(true);
      if (typeof onSuccess === 'function') onSuccess();
    });
  }

  function openPinModal(title, onVerified, isSetMode) {
    var entered = '';
    function renderPin() {
      var dots = '';
      for (var i = 0; i < 4; i++) {
        dots += '<span class="pin-dot' + (i < entered.length ? ' filled' : '') + '"></span>';
      }
      var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];
      var padHtml = keys
        .map(function (k) {
          return '<button type="button" class="pin-key" data-key="' + k + '">' + k + '</button>';
        })
        .join('');

      openModal(
        '<h3 class="modal-title"><span>🔐 ' + esc(title) + '</span>' +
          '<button type="button" class="btn btn-icon" id="pinCloseBtn">✕</button></h3>' +
          '<p style="margin:0;text-align:center;font-size:12.5px;color:var(--text-muted);">' +
          (isSetMode ? '请输入新的 4 位数字密码' : '默认 PIN 码为 1234（可在我的页修改）') +
          '</p>' +
          '<div class="pin-dots">' + dots + '</div>' +
          '<div class="pin-pad">' + padHtml + '</div>'
      );

      document.getElementById('pinCloseBtn').addEventListener('click', closeModal);
      var btns = document.querySelectorAll('.pin-key');
      for (var j = 0; j < btns.length; j++) {
        btns[j].addEventListener('click', function () {
          Sound.playClick();
          var key = this.getAttribute('data-key');
          if (key === 'C') {
            entered = '';
            renderPin();
            return;
          }
          if (key === '⌫') {
            entered = entered.slice(0, -1);
            renderPin();
            return;
          }
          if (entered.length < 4) entered += key;
          if (entered.length === 4) {
            if (isSetMode) {
              var newPin = entered;
              closeModal();
              onVerified(newPin);
              return;
            }
            if (entered === appState.parentPin) {
              closeModal();
              onVerified();
            } else {
              Sound.playDeduct();
              showToast('PIN 码不正确，请重试');
              entered = '';
              renderPin();
            }
          } else {
            renderPin();
          }
        });
      }
    }
    renderPin();
  }

  function maybeUnlockCollection(kid) {
    var stageInfo = Pets.getStageInfo(kid.exp);
    if (stageInfo.stageIndex >= 3) {
      if (!Array.isArray(kid.collection)) kid.collection = [];
      if (!kid.collection.some(function (c) { return c.petId === kid.petId; })) {
        kid.collection.push({ petId: kid.petId, unlockedAt: Date.now() });
        return true;
      }
    }
    return false;
  }

  function applyPointsChange(kid, starDelta, expDelta, title, icon, type, foodDelta) {
    var prevStage = getEffectiveStage(kid).stageIndex;
    kid.stars = Math.max(0, (Number(kid.stars) || 0) + starDelta);
    var gainedFood = typeof foodDelta === 'number' ? foodDelta : (starDelta > 0 ? 1 : 0);
    kid.food = Math.max(0, (Number(kid.food) || 0) + gainedFood);

    if (expDelta > 0) {
      kid.exp = Math.max(0, (Number(kid.exp) || 0) + expDelta);
      var today = Storage.todayStr();
      if (kid.lastCheckInDate !== today) {
        var yesterday = new Date(Date.now() - 86400000);
        var yStr =
          yesterday.getFullYear() +
          '-' +
          String(yesterday.getMonth() + 1).padStart(2, '0') +
          '-' +
          String(yesterday.getDate()).padStart(2, '0');
        kid.streak = kid.lastCheckInDate === yStr ? (Number(kid.streak) || 0) + 1 : 1;
        kid.lastCheckInDate = today;
      }
    }

    var unlockedCol = maybeUnlockCollection(kid);

    var log = {
      id: Storage.uid('log'),
      kidId: kid.id,
      title: title,
      icon: icon || '⭐',
      starDelta: starDelta,
      expDelta: expDelta,
      foodDelta: gainedFood,
      type: type || 'task',
      createdAt: Date.now(),
      undone: false
    };
    appState.logs.unshift(log);
    Storage.saveState(appState);

    var nextStage = getEffectiveStage(kid);
    if (starDelta > 0) {
      Sound.playStar();
      showToast(kid.name + ' ' + title + ' +' + starDelta + '⭐ +1🍓', log.id);
    } else if (starDelta < 0) {
      Sound.playDeduct();
      showToast(kid.name + ' ' + title + ' ' + starDelta + '⭐', log.id);
    } else if (expDelta > 0) {
      Sound.playEat();
    }

    renderAll();

    if (nextStage.readyToHatch) {
      showToast('🥚 经验满啦！快点“敲蛋破壳”迎接新宝宝！');
    } else if (nextStage.stageIndex > prevStage) {
      showEvolutionModal(kid, nextStage.stageIndex, unlockedCol);
    }
  }

  function undoLog(logId) {
    var target = null;
    for (var i = 0; i < appState.logs.length; i++) {
      if (appState.logs[i].id === logId) {
        target = appState.logs[i];
        break;
      }
    }
    if (!target || target.undone) return;
    var kid = getKidById(target.kidId);
    if (!kid) return;

    kid.stars = Math.max(0, (Number(kid.stars) || 0) - (Number(target.starDelta) || 0));
    kid.exp = Math.max(0, (Number(kid.exp) || 0) - (Number(target.expDelta) || 0));
    kid.food = Math.max(0, (Number(kid.food) || 0) - (Number(target.foodDelta) || 0));
    target.undone = true;
    Storage.saveState(appState);
    Sound.playClick();
    showToast('已撤回：' + target.title);
    renderAll();
  }

  function showEvolutionModal(kid, newStage, unlockedCollection, customHeading) {
    var pet = Pets.get(kid.petId);
    var stageMeta = Pets.STAGES[newStage];
    var stageTitle = pet.stageTitles[newStage] || stageMeta.name;
    Sound.playEvolve();
    if (FX) FX.burstConfetti(76);

    openModal(
      '<div style="text-align:center;padding:6px 0;">' +
        '<div class="stage-pill" style="display:inline-block;margin-bottom:8px;">✨ ' + esc(customHeading || '华丽进化成功！') + '</div>' +
        '<h2 style="margin:4px 0 4px;font-size:20px;">' + esc(kid.name) + ' 的宠物进化啦！</h2>' +
        '<p style="margin:0 0 10px;color:var(--text-muted);font-weight:700;font-size:13px;">' +
          esc('Lv.' + (newStage + 1) + ' ' + stageMeta.name + ' · ' + stageTitle) +
        '</p>' +
        (unlockedCollection ? '<div style="margin-bottom:10px;font-size:13px;font-weight:800;color:#B45309;">👑 已正式收录进宠物图鉴！</div>' : '') +
        '<div style="display:flex;justify-content:center;padding:8px 0;">' + Pets.renderPetVisual(kid.petId, newStage) + '</div>' +
        '<button type="button" class="btn btn-primary" style="width:100%;margin-top:14px;" id="evolveOkBtn">太棒了！继续加油</button>' +
      '</div>'
    );
    document.getElementById('evolveOkBtn').addEventListener('click', closeModal);
  }

  function submitKidRequest(kind, refItem) {
    var kid = getActiveKid();
    if (!kid) return;
    var exists = appState.pendingRequests.some(function (r) {
      return r.kidId === kid.id && r.kind === kind && r.refId === refItem.id;
    });
    if (exists) {
      showToast('已经提交过啦，请等待爸爸妈妈确认哦～');
      return;
    }
    appState.pendingRequests.unshift({
      id: Storage.uid('req'),
      kidId: kid.id,
      kind: kind,
      refId: refItem.id,
      title: refItem.title,
      icon: refItem.icon,
      amount: kind === 'task' ? refItem.points : refItem.cost,
      createdAt: Date.now()
    });
    Storage.saveState(appState);
    Sound.playPet();
    showToast('已发送给爸爸妈妈确认啦！');
    renderAll();
  }

  function handlePendingRequest(reqId, approve) {
    var idx = -1;
    var req = null;
    for (var i = 0; i < appState.pendingRequests.length; i++) {
      if (appState.pendingRequests[i].id === reqId) {
        idx = i;
        req = appState.pendingRequests[i];
        break;
      }
    }
    if (!req) return;
    appState.pendingRequests.splice(idx, 1);

    if (!approve) {
      Storage.saveState(appState);
      Sound.playClick();
      showToast('已驳回申请：' + req.title);
      renderAll();
      return;
    }

    var kid = getKidById(req.kidId);
    if (!kid) {
      Storage.saveState(appState);
      renderAll();
      return;
    }

    if (req.kind === 'task') {
      applyPointsChange(kid, req.amount, Math.max(0, req.amount), req.title, req.icon, 'task', 1);
    } else {
      if (kid.stars < req.amount) {
        Storage.saveState(appState);
        showToast(kid.name + ' 的星星不足，暂时无法兑换');
        renderAll();
        return;
      }
      applyPointsChange(kid, -req.amount, 0, '兑换心愿：' + req.title, req.icon, 'wish', 0);
    }
  }

  function renderTopBar() {
    var switcher = document.getElementById('kidSwitcher');
    var pillsHtml = appState.kids
      .map(function (k) {
        var active = k.id === appState.activeKidId ? ' active' : '';
        return (
          '<button type="button" class="kid-pill' + active + '" data-kid-id="' + esc(k.id) + '">' +
            '<span>' + esc(k.avatarEmoji || '🐣') + '</span>' +
            '<span>' + esc(k.name) + '</span>' +
          '</button>'
        );
      })
      .join('');
    if (isParentMode) {
      pillsHtml += '<button type="button" class="kid-pill" id="topAddMemberBtn" title="添加家庭成员" style="border-style:dashed;color:var(--primary-dark);">➕ 成员</button>';
    }
    switcher.innerHTML = pillsHtml;

    var pills = switcher.querySelectorAll('[data-kid-id]');
    for (var i = 0; i < pills.length; i++) {
      pills[i].addEventListener('click', function () {
        appState.activeKidId = this.getAttribute('data-kid-id');
        crackTaps = 0;
        Storage.saveState(appState, true);
        Sound.playClick();
        renderAll();
      });
    }
    var topAddBtn = document.getElementById('topAddMemberBtn');
    if (topAddBtn) {
      topAddBtn.addEventListener('click', function () {
        Sound.playClick();
        openEditKidModal(null);
      });
    }

    var modeBtn = document.getElementById('modeToggleBtn');
    var modeIcon = document.getElementById('modeIcon');
    var modeText = document.getElementById('modeText');
    var pendingBadge = document.getElementById('pendingBadge');

    if (isParentMode) {
      modeBtn.classList.remove('kid-mode');
      modeIcon.textContent = '🔐';
      modeText.textContent = '家长模式';
    } else {
      modeBtn.classList.add('kid-mode');
      modeIcon.textContent = '🧒';
      modeText.textContent = '儿童模式';
    }

    var pCount = appState.pendingRequests.length;
    if (pCount > 0) {
      pendingBadge.textContent = String(pCount);
      pendingBadge.classList.remove('hidden');
    } else {
      pendingBadge.classList.add('hidden');
    }

    var cfg = Storage.loadSyncConfig();
    var syncDot = document.getElementById('syncDot');
    var syncLabel = document.getElementById('syncLabel');
    if (Storage.isSyncConfigured(cfg)) {
      syncDot.className = 'sync-dot synced';
      syncLabel.textContent = '云同步';
    } else {
      syncDot.className = 'sync-dot';
      syncLabel.textContent = '本地';
    }
  }

  function renderPendingBannerHtml() {
    if (!isParentMode || !appState.pendingRequests.length) return '';
    var rows = appState.pendingRequests
      .map(function (r) {
        var kid = getKidById(r.kidId);
        var kidName = kid ? kid.name : '宝贝';
        var label = r.kind === 'task' ? '完成打卡 +' + r.amount + '⭐ +1🍓' : '申请兑换 -' + r.amount + '⭐';
        return (
          '<div class="pending-row">' +
            '<div style="min-width:0;flex:1;">' +
              '<div style="font-weight:800;font-size:13.5px;">' + esc(r.icon) + ' ' + esc(kidName) + ' · ' + esc(r.title) + '</div>' +
              '<div style="font-size:11.5px;color:var(--text-muted);">' + esc(label) + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="btn btn-mint btn-sm" data-approve="' + esc(r.id) + '">批准</button>' +
              '<button type="button" class="btn btn-soft btn-sm" data-reject="' + esc(r.id) + '">驳回</button>' +
            '</div>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<div class="pending-card">' +
        '<div style="font-weight:800;font-size:14.5px;">📬 待确认申请 (' + appState.pendingRequests.length + ')</div>' +
        rows +
      '</div>'
    );
  }

  function getMemberScore(k) {
    var colLen = Array.isArray(k.collection) ? k.collection.length : 0;
    return colLen * 120 + (Number(k.exp) || 0);
  }

  function getTasksForMember(kid) {
    if (!kid) return [];
    return appState.tasks.filter(function (t) {
      return !t.ownerId || t.ownerId === 'all' || t.ownerId === kid.id;
    });
  }

  function getWishesForMember(kid) {
    if (!kid) return [];
    return appState.wishes.filter(function (w) {
      return !w.ownerId || w.ownerId === 'all' || w.ownerId === kid.id;
    });
  }

  function renderOwnerSelectOptions(selectedOwnerId) {
    var activeKid = getActiveKid();
    var opts = [];
    if (activeKid) {
      opts.push('<option value="' + esc(activeKid.id) + '"' + (selectedOwnerId === activeKid.id ? ' selected' : '') + '>仅「' + esc(activeKid.name) + '」专属</option>');
    }
    opts.push('<option value="all"' + (selectedOwnerId === 'all' ? ' selected' : '') + '>全家通用（所有人可见）</option>');
    for (var i = 0; i < appState.kids.length; i++) {
      var m = appState.kids[i];
      if (activeKid && m.id === activeKid.id) continue;
      opts.push('<option value="' + esc(m.id) + '"' + (selectedOwnerId === m.id ? ' selected' : '') + '>仅「' + esc(m.name) + '」专属</option>');
    }
    return opts.join('');
  }

  function renderPkCardHtml(activeKid) {
    if (appState.kids.length < 2) {
      return (
        '<div class="pk-card">' +
          '<div class="pk-banner">🐾 添加爸爸、妈妈或二宝，各自独立领养宠物互不干扰！</div>' +
          '<button type="button" class="btn btn-primary" style="width:100%;" id="pkAddDadBtn">👨 让爸爸领养小柴犬</button>' +
        '</div>'
      );
    }

    var sorted = appState.kids.slice().sort(function (a, b) {
      return getMemberScore(b) - getMemberScore(a);
    });
    var topScore = Math.max(1, getMemberScore(sorted[0]));
    var secondScore = getMemberScore(sorted[1]);

    var bannerText = '';
    if (getMemberScore(sorted[0]) === secondScore) {
      bannerText = '🤝 大家各自努力中！完成自己的任务即可喂宠物长大～';
    } else if (sorted[0].id === activeKid.id) {
      bannerText = '🎉 ' + esc(activeKid.name) + ' 的宠物目前领先 ' + esc(sorted[1].name) + ' ' + (getMemberScore(sorted[0]) - secondScore) + ' 成长值！';
    } else {
      bannerText = '🔥 ' + esc(sorted[0].name) + ' 暂居榜首（领先 ' + (getMemberScore(sorted[0]) - getMemberScore(activeKid)) + ' 成长值），继续加油！';
    }

    var rows = sorted.map(function (m, idx) {
      var mPet = Pets.get(m.petId);
      var mStage = getEffectiveStage(m);
      var mScore = getMemberScore(m);
      var pct = Math.min(100, Math.max(10, Math.round((mScore / topScore) * 100)));
      var isLead = idx === 0 && mScore > secondScore;
      var isMe = m.id === activeKid.id;

      return (
        '<div class="pk-racer' + (isLead ? ' leader' : '') + (isMe ? ' active-me' : '') + '" data-pk-switch="' + esc(m.id) + '">' +
          '<div class="pk-thumb-wrap">' + Pets.renderPetThumb(m.petId, mStage.stageIndex) + '</div>' +
          '<div class="pk-info">' +
            '<div class="pk-name-row">' +
              '<span>' + (isLead ? '🥇 ' : '') + esc(m.avatarEmoji + ' ' + m.name) + ' · ' + esc(mPet.name) + '</span>' +
              '<span style="color:var(--primary-dark);">Lv.' + (mStage.stageIndex + 1) + ' · ' + mScore + '</span>' +
            '</div>' +
            '<div class="pk-bar"><div class="pk-bar-fill" style="width:' + pct + '%;"></div></div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="pk-card">' +
        '<div class="section-head">' +
          '<h3>🏆 家庭养宠排行（共 ' + appState.kids.length + ' 位）</h3>' +
          '<span style="font-size:11.5px;color:var(--text-muted);font-weight:700;">每人独立 · 点击切换</span>' +
        '</div>' +
        '<div class="pk-banner">' + bannerText + '</div>' +
        '<div class="pk-track-list">' + rows + '</div>' +
      '</div>'
    );
  }

  function renderPetTab(container) {
    var kid = getActiveKid();
    var pet = Pets.get(kid.petId);
    var rarity = Pets.getRarity(pet.rarity);
    var stage = getEffectiveStage(kid);
    var stageTitle = pet.stageTitles[stage.stageIndex] || stage.stageName;
    var quote = pet.quotes[quoteIndex % pet.quotes.length];

    var tipHtml = '';
    if (!tipDismissed && isParentMode) {
      tipHtml =
        '<div class="tip-banner">' +
          '<span>💡 默认 PIN 码 <b>1234</b>。到「📖 图鉴」可随时给每只宠物的 4 个阶段上传你的精绘立绘！</span>' +
          '<button type="button" id="dismissTipBtn">知道了</button>' +
        '</div>';
    }

    var expRightText = stage.readyToHatch
      ? '经验已满，等待破壳！'
      : (stage.nextThreshold !== null ? '还差 ' + stage.expToNext + ' 经验进化' : '已达最高完全体 🎉');

    var heroBottomAction = '';
    if (stage.readyToHatch) {
      heroBottomAction =
        '<button type="button" class="hatch-cta" id="crackEggBtn">🔨 点击敲蛋破壳！（' + crackTaps + '/3）</button>';
    } else {
      heroBottomAction =
        '<div class="hero-action-bar">' +
          '<button type="button" class="btn btn-primary" id="feedPetBtn" ' + ((kid.food || 0) <= 0 ? 'disabled' : '') + '>' +
            ((kid.food || 0) > 0 ? '🍓 喂小零食 (+5经验)' : '🍓 零食吃光啦，去打卡赚吧') +
          '</button>' +
          '<button type="button" class="btn btn-soft" id="openPetArtBtn" title="查看与上传精绘立绘">🎨 立绘</button>' +
        '</div>';
    }

    var adoptBannerHtml = '';
    if (stage.stageIndex >= 3) {
      adoptBannerHtml =
        '<div class="adopt-banner">' +
          '<div style="font-size:12.5px;font-weight:700;color:#78350F;line-height:1.4;">🎉 已进化至终极完全体！<br>保留星星与图鉴，再抽一颗新蛋吧！</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="adoptNextEggBtn">🎰 抽新蛋</button>' +
        '</div>';
    }

    var pkHtml = renderPkCardHtml(kid);

    var actionSection = '';
    if (isParentMode) {
      var quickTasks = getTasksForMember(kid).slice(0, 6);
      var quickBtns = quickTasks.map(function (t) {
        var cls = t.points >= 0 ? 'good' : 'bad';
        var ptsCls = t.points >= 0 ? 'pts-good' : 'pts-bad';
        var ptsText = (t.points > 0 ? '+' : '') + t.points + '⭐' + (t.points > 0 ? ' +1🍓' : '');
        return (
          '<button type="button" class="quick-btn ' + cls + '" data-quick-task="' + esc(t.id) + '">' +
            '<span class="quick-icon">' + esc(t.icon) + '</span>' +
            '<span class="quick-info">' +
              '<div class="quick-title">' + esc(t.title) + '</div>' +
              '<div class="quick-pts ' + ptsCls + '">' + ptsText + '</div>' +
            '</span>' +
          '</button>'
        );
      }).join('');

      actionSection =
        renderPendingBannerHtml() +
        pkHtml +
        '<div class="card">' +
          '<div class="section-head">' +
            '<h3>⚡ 一键记分（' + esc(kid.name) + '）</h3>' +
            '<button type="button" class="btn btn-soft btn-sm" id="goTasksBtn">全部习惯 →</button>' +
          '</div>' +
          '<div class="quick-grid">' + quickBtns + '</div>' +
        '</div>';
    } else {
      actionSection =
        pkHtml +
        '<div class="card">' +
          '<div class="section-head"><h3>🌟 ' + esc(kid.name) + ' 的每日挑战</h3></div>' +
          '<p style="margin:0 0 12px;font-size:13.5px;color:var(--text-muted);line-height:1.5;">' +
            '完成好习惯不仅能攒星星换礼物，还能获得 <b>🍓 小零食</b> 喂养你的宠物长大进化哦！' +
          '</p>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
            '<button type="button" class="btn btn-mint" id="kidGoTasksBtn">✅ 去打卡赚零食</button>' +
            '<button type="button" class="btn btn-primary" id="kidGoShopBtn">🎁 逛心愿商店</button>' +
          '</div>' +
        '</div>';
    }

    container.innerHTML =
      tipHtml +
      '<div class="hero-stage-card" style="background:radial-gradient(circle at 50% 24%, #FFFFFF 0%, ' + esc(pet.bgTint) + ' 100%);">' +
        '<div class="hero-top-row">' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
            '<span class="stage-pill">Lv.' + (stage.stageIndex + 1) + ' ' + esc(stage.stageName) + '</span>' +
            '<span class="rarity-badge rarity-' + esc(rarity.code) + '">' + esc(rarity.code + ' ' + rarity.label) + '</span>' +
          '</div>' +
          '<div class="currency-row">' +
            '<span class="currency-pill food">🍓 ' + (kid.food || 0) + '</span>' +
            '<span class="currency-pill stars">⭐ ' + kid.stars + '</span>' +
          '</div>' +
        '</div>' +
        '<div style="text-align:center;">' +
          '<div class="speech-bubble" id="petSpeechBubble">' + esc(quote) + '</div>' +
        '</div>' +
        '<div class="hero-viewport" id="petViewport">' +
          Pets.renderPetVisual(kid.petId, stage.stageIndex, { crackLevel: crackTaps }) +
        '</div>' +
        '<div class="pet-title-block">' +
          '<h2>' + esc(stageTitle) + '</h2>' +
          '<p>' + esc(pet.name) + ' · 点一点宠物有惊喜互动</p>' +
        '</div>' +
        '<div class="exp-wrap">' +
          '<div class="exp-meta">' +
            '<span>成长经验 ' + kid.exp + (stage.nextThreshold ? ' / ' + stage.nextThreshold : '') + '</span>' +
            '<span>' + esc(expRightText) + '</span>' +
          '</div>' +
          '<div class="exp-bar"><div class="exp-fill" style="width:' + stage.progressPercent + '%;"></div></div>' +
        '</div>' +
        heroBottomAction +
        adoptBannerHtml +
      '</div>' +
      actionSection;

    var dismissBtn = document.getElementById('dismissTipBtn');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', function () {
        tipDismissed = true;
        try { global.localStorage.setItem(TIP_DISMISSED_KEY, '1'); } catch (e) {}
        renderAll();
      });
    }

    var viewport = document.getElementById('petViewport');
    function handleEggTap() {
      if (!stage.readyToHatch) return false;
      crackTaps += 1;
      Sound.playCrack();
      var rect = viewport.getBoundingClientRect();
      if (FX) FX.burstSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, '#F59E0B', 16);
      if (crackTaps >= 3) {
        crackTaps = 0;
        kid.hatched = true;
        Storage.saveState(appState);
        renderAll();
        showEvolutionModal(kid, 1, false, '破壳成功！');
      } else {
        renderPetTab(container);
      }
      return true;
    }

    viewport.addEventListener('click', function () {
      if (handleEggTap()) return;
      Sound.playPet();
      quoteIndex += 1;
      document.getElementById('petSpeechBubble').textContent = pet.quotes[quoteIndex % pet.quotes.length];
      viewport.classList.remove('bounced');
      void viewport.offsetWidth;
      viewport.classList.add('bounced');
      var rect = viewport.getBoundingClientRect();
      if (FX) FX.burstSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, pet.color, 14);
    });

    var crackBtn = document.getElementById('crackEggBtn');
    if (crackBtn) crackBtn.addEventListener('click', handleEggTap);

    var feedBtn = document.getElementById('feedPetBtn');
    if (feedBtn) {
      feedBtn.addEventListener('click', function () {
        if ((kid.food || 0) <= 0 || isFeedingAnim) return;
        isFeedingAnim = true;
        kid.food = Math.max(0, kid.food - 1);
        Storage.saveState(appState);

        var onArrive = function () {
          isFeedingAnim = false;
          Sound.playEat();
          viewport.classList.remove('eating');
          void viewport.offsetWidth;
          viewport.classList.add('eating');
          setTimeout(function () {
            applyPointsChange(kid, 0, 5, '喂养小零食', '🍓', 'manual', 0);
          }, 260);
        };

        if (FX) {
          FX.flyItem('🍓', feedBtn, viewport, onArrive);
        } else {
          onArrive();
        }
      });
    }

    var artBtn = document.getElementById('openPetArtBtn');
    if (artBtn) artBtn.addEventListener('click', function () { openPetStudioModal(kid.petId, null); });

    var adoptBtn = document.getElementById('adoptNextEggBtn');
    if (adoptBtn) adoptBtn.addEventListener('click', openGachaModal);

    var pkAddDadBtn = document.getElementById('pkAddDadBtn');
    if (pkAddDadBtn) pkAddDadBtn.addEventListener('click', createQuickDadProfile);

    var pkSwitchers = container.querySelectorAll('[data-pk-switch]');
    for (var s = 0; s < pkSwitchers.length; s++) {
      pkSwitchers[s].addEventListener('click', function () {
        var nextId = this.getAttribute('data-pk-switch');
        if (nextId !== appState.activeKidId) {
          appState.activeKidId = nextId;
          crackTaps = 0;
          Storage.saveState(appState, true);
          Sound.playClick();
          renderAll();
        }
      });
    }

    bindPendingButtons(container);

    var quickButtons = container.querySelectorAll('[data-quick-task]');
    for (var i = 0; i < quickButtons.length; i++) {
      quickButtons[i].addEventListener('click', function () {
        var t = findTask(this.getAttribute('data-quick-task'));
        if (t) applyPointsChange(kid, t.points, Math.max(0, t.points), t.title, t.icon, 'task');
      });
    }

    var goTasksBtn = document.getElementById('goTasksBtn');
    if (goTasksBtn) goTasksBtn.addEventListener('click', function () { switchTab('tasks'); });
    var kidGoTasksBtn = document.getElementById('kidGoTasksBtn');
    if (kidGoTasksBtn) kidGoTasksBtn.addEventListener('click', function () { switchTab('tasks'); });
    var kidGoShopBtn = document.getElementById('kidGoShopBtn');
    if (kidGoShopBtn) kidGoShopBtn.addEventListener('click', function () { switchTab('shop'); });
  }

  function findTask(id) {
    for (var i = 0; i < appState.tasks.length; i++) {
      if (appState.tasks[i].id === id) return appState.tasks[i];
    }
    return null;
  }

  function findWish(id) {
    for (var i = 0; i < appState.wishes.length; i++) {
      if (appState.wishes[i].id === id) return appState.wishes[i];
    }
    return null;
  }

  function bindPendingButtons(container) {
    var approves = container.querySelectorAll('[data-approve]');
    for (var i = 0; i < approves.length; i++) {
      approves[i].addEventListener('click', function () {
        handlePendingRequest(this.getAttribute('data-approve'), true);
      });
    }
    var rejects = container.querySelectorAll('[data-reject]');
    for (var j = 0; j < rejects.length; j++) {
      rejects[j].addEventListener('click', function () {
        handlePendingRequest(this.getAttribute('data-reject'), false);
      });
    }
  }

  function renderTasksTab(container) {
    var kid = getActiveKid();
    var memberTasks = getTasksForMember(kid);
    var filtered = memberTasks.filter(function (t) {
      if (taskFilter === 'good') return t.points >= 0;
      if (taskFilter === 'bad') return t.points < 0;
      return true;
    });

    var listHtml = filtered.map(function (t) {
      var isGood = t.points >= 0;
      var ptsLabel = (isGood ? '+' : '') + t.points + '⭐';
      var rightHtml = '';
      if (isParentMode) {
        rightHtml =
          '<button type="button" class="btn ' + (isGood ? 'btn-mint' : 'btn-rose') + ' btn-sm" data-score-task="' + esc(t.id) + '">' + ptsLabel + '</button>' +
          '<button type="button" class="btn btn-icon" data-edit-task="' + esc(t.id) + '" title="编辑">✏️</button>';
      } else if (isGood) {
        var alreadyPending = appState.pendingRequests.some(function (r) {
          return r.kidId === kid.id && r.kind === 'task' && r.refId === t.id;
        });
        rightHtml = alreadyPending
          ? '<button type="button" class="btn btn-soft btn-sm" disabled>等待确认</button>'
          : '<button type="button" class="btn btn-sky btn-sm" data-kid-claim-task="' + esc(t.id) + '">我完成了!</button>';
      } else {
        rightHtml = '<span class="pts-bad" style="font-weight:800;font-size:13px;">' + ptsLabel + '</span>';
      }

      return (
        '<div class="item-card">' +
          '<div class="item-emoji">' + esc(t.icon) + '</div>' +
          '<div class="item-body">' +
            '<div class="item-title">' + esc(t.title) + '</div>' +
            '<div class="item-desc">' + esc(t.category || '日常') + ' · ' + (isGood ? '奖励 ' + ptsLabel + ' + 1🍓' : '行为提醒 ' + ptsLabel) + '</div>' +
          '</div>' +
          '<div class="item-actions">' + rightHtml + '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div class="section-head">' +
        '<h3>✅ 习惯打卡 (' + esc(kid.name) + ')</h3>' +
        (isParentMode ? '<button type="button" class="btn btn-primary btn-sm" id="addTaskBtn">+ 新增习惯</button>' : '') +
      '</div>' +
      '<div class="chip-row">' +
        '<button type="button" class="chip' + (taskFilter === 'all' ? ' active' : '') + '" data-filter="all">全部</button>' +
        '<button type="button" class="chip' + (taskFilter === 'good' ? ' active' : '') + '" data-filter="good">好习惯加分</button>' +
        '<button type="button" class="chip' + (taskFilter === 'bad' ? ' active' : '') + '" data-filter="bad">需改进提醒</button>' +
      '</div>' +
      '<div class="item-list">' + (listHtml || '<div class="card" style="text-align:center;color:var(--text-muted);">暂无习惯条目</div>') + '</div>';

    var chips = container.querySelectorAll('[data-filter]');
    for (var i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', function () {
        taskFilter = this.getAttribute('data-filter');
        Sound.playClick();
        renderTasksTab(container);
      });
    }

    var addBtn = document.getElementById('addTaskBtn');
    if (addBtn) addBtn.addEventListener('click', function () { openTaskModal(null); });

    var scoreBtns = container.querySelectorAll('[data-score-task]');
    for (var j = 0; j < scoreBtns.length; j++) {
      scoreBtns[j].addEventListener('click', function () {
        var t = findTask(this.getAttribute('data-score-task'));
        if (t) applyPointsChange(kid, t.points, Math.max(0, t.points), t.title, t.icon, 'task');
      });
    }

    var editBtns = container.querySelectorAll('[data-edit-task]');
    for (var k = 0; k < editBtns.length; k++) {
      editBtns[k].addEventListener('click', function () {
        var t = findTask(this.getAttribute('data-edit-task'));
        if (t) openTaskModal(t);
      });
    }

    var claimBtns = container.querySelectorAll('[data-kid-claim-task]');
    for (var m = 0; m < claimBtns.length; m++) {
      claimBtns[m].addEventListener('click', function () {
        var t = findTask(this.getAttribute('data-kid-claim-task'));
        if (t) submitKidRequest('task', t);
      });
    }
  }

  function renderDexTab(container) {
    var kid = getActiveKid();
    var allPets = Pets.list();
    var col = Array.isArray(kid.collection) ? kid.collection : [];
    var collectedSet = {};
    for (var i = 0; i < col.length; i++) collectedSet[col[i].petId] = true;

    var pct = Math.round((col.length / Math.max(1, allPets.length)) * 100);
    var filters = [
      { k: 'ALL', label: '全部 (' + allPets.length + ')' },
      { k: 'SSR', label: '👑 SSR神兽' },
      { k: 'SR', label: '✨ SR梦幻' },
      { k: 'R', label: '💎 R奇趣' },
      { k: 'N', label: '🌿 N萌宠' }
    ];

    var filterHtml = filters.map(function (f) {
      return '<button type="button" class="chip' + (dexRarityFilter === f.k ? ' active' : '') + '" data-dex-filter="' + f.k + '">' + f.label + '</button>';
    }).join('');

    var filtered = allPets.filter(function (p) {
      return dexRarityFilter === 'ALL' || p.rarity === dexRarityFilter;
    });

    var cardsHtml = filtered.map(function (p) {
      var isUnlocked = Boolean(collectedSet[p.id]);
      var isCurrent = kid.petId === p.id;
      var hasArt = Pets.hasAnyArt(p.id);
      var statusText = isUnlocked ? '👑 已收集' : (isCurrent ? '🌱 养成中' : (hasArt ? '✨ 4阶精绘' : '待上传'));
      return (
        '<div class="dex-card rarity-' + esc(p.rarity) + (isUnlocked ? '' : (isCurrent ? ' current' : ' locked')) + '" data-dex-pet="' + esc(p.id) + '">' +
          '<span class="rarity-badge rarity-' + esc(p.rarity) + '" style="font-size:10px;padding:2px 6px;">' + esc(p.rarity) + '</span>' +
          '<div class="dex-thumb-box">' + Pets.renderPetThumb(p.id, isUnlocked ? 3 : 1) + '</div>' +
          '<div class="dex-name">' + esc(p.name) + '</div>' +
          '<div class="dex-sub">' + statusText + '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div class="gacha-banner">' +
        '<div>' +
          '<div style="font-size:15.5px;font-weight:800;">🎰 神秘盲盒抽新蛋</div>' +
          '<div style="font-size:12px;opacity:0.86;margin-top:3px;">抽一颗未知稀有度宠物蛋，或自选领养！</div>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="openGachaBtn">开盲盒</button>' +
      '</div>' +
      '<div class="card" style="padding:13px 14px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;margin-bottom:6px;">' +
          '<span>📖 ' + esc(kid.name) + ' 的图鉴收集：' + col.length + ' / ' + allPets.length + ' 只</span>' +
          '<span style="color:var(--primary);">' + pct + '%</span>' +
        '</div>' +
        '<div class="exp-bar" style="height:9px;"><div class="exp-fill" style="width:' + pct + '%;"></div></div>' +
      '</div>' +
      '<div class="section-head" style="margin-bottom:0;">' +
        '<div class="chip-row" style="flex:1;">' + filterHtml + '</div>' +
        (isParentMode ? '<button type="button" class="btn btn-dark btn-sm" id="addCustomPetBtn">+ 新宠物</button>' : '') +
      '</div>' +
      '<div class="dex-grid">' + cardsHtml + '</div>';

    document.getElementById('openGachaBtn').addEventListener('click', openGachaModal);
    var addPetBtn = document.getElementById('addCustomPetBtn');
    if (addPetBtn) addPetBtn.addEventListener('click', openAddCustomPetModal);

    var fBtns = container.querySelectorAll('[data-dex-filter]');
    for (var j = 0; j < fBtns.length; j++) {
      fBtns[j].addEventListener('click', function () {
        dexRarityFilter = this.getAttribute('data-dex-filter');
        Sound.playClick();
        renderDexTab(container);
      });
    }

    var cards = container.querySelectorAll('[data-dex-pet]');
    for (var k = 0; k < cards.length; k++) {
      cards[k].addEventListener('click', function () {
        openPetStudioModal(this.getAttribute('data-dex-pet'), null);
      });
    }
  }

  function renderShopTab(container) {
    var kid = getActiveKid();
    var memberWishes = getWishesForMember(kid);
    var wishHtml = memberWishes.map(function (w) {
      var canAfford = kid.stars >= w.cost;
      var pct = Math.min(100, Math.round((kid.stars / Math.max(1, w.cost)) * 100));
      var actionHtml = '';
      if (isParentMode) {
        actionHtml =
          '<button type="button" class="btn btn-primary btn-sm" data-redeem-wish="' + esc(w.id) + '" ' + (canAfford ? '' : 'disabled') + '>兑换</button>' +
          '<button type="button" class="btn btn-icon" data-edit-wish="' + esc(w.id) + '" title="编辑">✏️</button>';
      } else {
        var alreadyPending = appState.pendingRequests.some(function (r) {
          return r.kidId === kid.id && r.kind === 'wish' && r.refId === w.id;
        });
        if (alreadyPending) {
          actionHtml = '<button type="button" class="btn btn-soft btn-sm" disabled>已申请</button>';
        } else if (canAfford) {
          actionHtml = '<button type="button" class="btn btn-mint btn-sm" data-kid-claim-wish="' + esc(w.id) + '">申请兑换</button>';
        } else {
          actionHtml = '<span style="font-size:12px;font-weight:700;color:var(--text-muted);">差 ' + (w.cost - kid.stars) + '⭐</span>';
        }
      }

      var scopeTag = w.ownerId === 'all' ? '全家通用 · ' : '';
      return (
        '<div class="item-card">' +
          '<div class="item-emoji">' + esc(w.icon) + '</div>' +
          '<div class="item-body">' +
            '<div class="item-title">' + esc(w.title) + ' <span style="color:var(--primary-dark);font-size:13.5px;">(' + w.cost + '⭐)</span></div>' +
            '<div class="item-desc">' + scopeTag + esc(w.description || '攒够星星即可兑换') + '</div>' +
            '<div class="exp-bar" style="height:7px;margin-top:6px;"><div class="exp-fill" style="width:' + pct + '%;"></div></div>' +
          '</div>' +
          '<div class="item-actions">' + actionHtml + '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div class="card" style="display:flex;align-items:center;justify-content:space-between;">' +
        '<div>' +
          '<div style="font-size:12.5px;color:var(--text-muted);font-weight:700;">' + esc(kid.name) + ' 当前可用星星</div>' +
          '<div style="font-size:26px;font-weight:900;color:#B45309;">⭐ ' + kid.stars + '</div>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);text-align:right;max-width:170px;">兑换心愿只消耗星星，<br><b>不会让宠物降级</b>哦！</div>' +
      '</div>' +
      renderPendingBannerHtml() +
      '<div class="section-head">' +
        '<h3>🎁 ' + esc(kid.name) + ' 的心愿商店</h3>' +
        (isParentMode ? '<button type="button" class="btn btn-primary btn-sm" id="addWishBtn">+ 新增心愿</button>' : '') +
      '</div>' +
      '<div class="item-list">' + (wishHtml || '<div class="card" style="text-align:center;color:var(--text-muted);">暂无专属心愿，点右上角添加一个吧！</div>') + '</div>';

    bindPendingButtons(container);

    var addWishBtn = document.getElementById('addWishBtn');
    if (addWishBtn) addWishBtn.addEventListener('click', function () { openWishModal(null); });

    var redeemBtns = container.querySelectorAll('[data-redeem-wish]');
    for (var i = 0; i < redeemBtns.length; i++) {
      redeemBtns[i].addEventListener('click', function () {
        var w = findWish(this.getAttribute('data-redeem-wish'));
        if (w && kid.stars >= w.cost) {
          applyPointsChange(kid, -w.cost, 0, '兑换心愿：' + w.title, w.icon, 'wish', 0);
        }
      });
    }

    var editWishBtns = container.querySelectorAll('[data-edit-wish]');
    for (var j = 0; j < editWishBtns.length; j++) {
      editWishBtns[j].addEventListener('click', function () {
        var w = findWish(this.getAttribute('data-edit-wish'));
        if (w) openWishModal(w);
      });
    }

    var claimWishBtns = container.querySelectorAll('[data-kid-claim-wish]');
    for (var k = 0; k < claimWishBtns.length; k++) {
      claimWishBtns[k].addEventListener('click', function () {
        var w = findWish(this.getAttribute('data-kid-claim-wish'));
        if (w) submitKidRequest('wish', w);
      });
    }
  }

  function renderHistoryTab(container) {
    var kid = getActiveKid();
    var now = Date.now();
    var todayStr = Storage.todayStr();
    var weekAgo = now - 7 * 86400000;
    var todayStars = 0;
    var weekStars = 0;

    var kidLogs = appState.logs.filter(function (l) { return l.kidId === kid.id; });
    for (var i = 0; i < kidLogs.length; i++) {
      var l = kidLogs[i];
      if (l.undone || l.starDelta <= 0) continue;
      var d = new Date(l.createdAt);
      var dStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (dStr === todayStr) todayStars += l.starDelta;
      if (l.createdAt >= weekAgo) weekStars += l.starDelta;
    }

    var latestUndoableId = null;
    for (var u = 0; u < kidLogs.length; u++) {
      if (!kidLogs[u].undone) {
        latestUndoableId = kidLogs[u].id;
        break;
      }
    }

    var logsHtml = kidLogs.slice(0, 30).map(function (l) {
      var deltaStr = l.starDelta !== 0 ? ((l.starDelta > 0 ? '+' : '') + l.starDelta + '⭐') : ('+' + l.expDelta + '经验');
      var undoBtn =
        isParentMode && l.id === latestUndoableId && !l.undone
          ? '<button type="button" class="btn btn-soft btn-sm" data-undo-log="' + esc(l.id) + '">撤回</button>'
          : '';
      return (
        '<div class="log-row' + (l.undone ? ' undone' : '') + '">' +
          '<span style="font-size:21px;">' + esc(l.icon) + '</span>' +
          '<div style="flex:1;min-width:0;">' +
            '<div style="font-weight:700;font-size:13.5px;">' + esc(l.title) + '</div>' +
            '<div style="font-size:11.5px;color:var(--text-muted);">' + formatTime(l.createdAt) + (l.undone ? ' · 已撤回' : '') + '</div>' +
          '</div>' +
          '<span class="' + (l.starDelta >= 0 ? 'pts-good' : 'pts-bad') + '" style="font-weight:800;font-size:13px;">' + deltaStr + '</span>' +
          undoBtn +
        '</div>'
      );
    }).join('');

    var artCount = Object.keys(ImgDB.getAll()).length;

    var settingsHtml = isParentMode
      ? '<div class="card">' +
          '<div class="section-head"><h3>⚙️ 家长管理中心</h3></div>' +
          '<div class="settings-group">' +
            '<div class="setting-row"><span>👧 家庭成员与 PK 档案（' + appState.kids.length + ' 位）</span><button type="button" class="btn btn-soft btn-sm" id="manageKidsBtn">管理</button></div>' +
            '<div class="setting-row"><span>🎨 精绘立绘素材包（已存 ' + artCount + ' 张）</span><div style="display:flex;gap:6px;"><button type="button" class="btn btn-soft btn-sm" id="exportArtBtn">导出</button><button type="button" class="btn btn-soft btn-sm" id="importArtBtn">导入</button></div></div>' +
            '<div class="setting-row"><span>☁️ 多设备云同步（Supabase）</span><button type="button" class="btn btn-primary btn-sm" id="openSyncBtn">配置同步</button></div>' +
            '<div class="setting-row"><span>🔊 互动与进化音效</span><button type="button" class="btn btn-soft btn-sm" id="toggleSoundBtn">' + (appState.soundEnabled ? '已开启' : '已关闭') + '</button></div>' +
            '<div class="setting-row"><span>🔐 修改家长 PIN 码</span><button type="button" class="btn btn-soft btn-sm" id="changePinBtn">修改</button></div>' +
            '<div class="setting-row"><span>💾 积分存档备份与恢复</span><div style="display:flex;gap:6px;"><button type="button" class="btn btn-soft btn-sm" id="exportBtn">导出</button><button type="button" class="btn btn-soft btn-sm" id="importBtn">导入</button></div></div>' +
          '</div>' +
        '</div>'
      : '<div class="card" style="text-align:center;">' +
          '<p style="margin:0 0 10px;font-size:13.5px;color:var(--text-muted);">家长管理中心已在儿童模式下锁定</p>' +
          '<button type="button" class="btn btn-primary" id="unlockSettingsBtn">🔐 输入 PIN 码管理设置</button>' +
        '</div>';

    container.innerHTML =
      '<div class="stats-grid">' +
        '<div class="stat-box"><div class="stat-val">+' + todayStars + '</div><div class="stat-label">今日星星</div></div>' +
        '<div class="stat-box"><div class="stat-val">+' + weekStars + '</div><div class="stat-label">近7天星星</div></div>' +
        '<div class="stat-box"><div class="stat-val">' + (kid.streak || 0) + '天</div><div class="stat-label">连续打卡</div></div>' +
      '</div>' +
      settingsHtml +
      '<div class="card">' +
        '<div class="section-head"><h3>📜 ' + esc(kid.name) + ' 的成长记录</h3></div>' +
        (logsHtml || '<div style="text-align:center;color:var(--text-muted);padding:14px 0;font-size:13px;">还没有记录，快去完成第一个好习惯吧！</div>') +
      '</div>';

    var undoBtns = container.querySelectorAll('[data-undo-log]');
    for (var j = 0; j < undoBtns.length; j++) {
      undoBtns[j].addEventListener('click', function () {
        undoLog(this.getAttribute('data-undo-log'));
      });
    }

    var unlockBtn = document.getElementById('unlockSettingsBtn');
    if (unlockBtn) unlockBtn.addEventListener('click', function () { requireParent(renderAll); });

    var manageKidsBtn = document.getElementById('manageKidsBtn');
    if (manageKidsBtn) manageKidsBtn.addEventListener('click', openKidsModal);

    var exportArtBtn = document.getElementById('exportArtBtn');
    if (exportArtBtn) exportArtBtn.addEventListener('click', function () { ImgDB.exportPack(); });

    var importArtBtn = document.getElementById('importArtBtn');
    if (importArtBtn) importArtBtn.addEventListener('click', function () { document.getElementById('artPackInput').click(); });

    var openSyncBtn = document.getElementById('openSyncBtn');
    if (openSyncBtn) openSyncBtn.addEventListener('click', openSyncModal);

    var toggleSoundBtn = document.getElementById('toggleSoundBtn');
    if (toggleSoundBtn) {
      toggleSoundBtn.addEventListener('click', function () {
        appState.soundEnabled = !appState.soundEnabled;
        Sound.setEnabled(appState.soundEnabled);
        Storage.saveState(appState);
        if (appState.soundEnabled) Sound.playStar();
        renderAll();
      });
    }

    var changePinBtn = document.getElementById('changePinBtn');
    if (changePinBtn) {
      changePinBtn.addEventListener('click', function () {
        openPinModal('设置新 PIN 码', function (newPin) {
          appState.parentPin = newPin;
          Storage.saveState(appState);
          showToast('家长 PIN 码已更新为 ' + newPin);
        }, true);
      });
    }

    var exportBtn = document.getElementById('exportBtn');
    if (exportBtn) exportBtn.addEventListener('click', function () { Storage.exportJSON(appState); });

    var importBtn = document.getElementById('importBtn');
    if (importBtn) importBtn.addEventListener('click', function () { document.getElementById('importFileInput').click(); });
  }

  function openPetStudioModal(petId) {
    var p = Pets.get(petId);
    var r = Pets.getRarity(p.rarity);
    var previewStage = 1;

    function drawStudio() {
      var slotsHtml = Pets.STAGES.map(function (st, idx) {
        var key = p.id + '_lv' + (idx + 1);
        var uploaded = Pets.resolveStageImage(p.id, idx);
        var hasCustomKey = Boolean(ImgDB.get(key));
        return (
          '<div class="studio-slot' + (uploaded ? ' has-img' : '') + '" data-slot-idx="' + idx + '">' +
            '<div style="font-size:11.5px;font-weight:800;">Lv.' + (idx + 1) + ' ' + esc(st.name) + '</div>' +
            (uploaded
              ? '<div class="studio-slot-thumb"><img class="studio-slot-img" src="' + esc(uploaded) + '" alt="" /></div>'
              : '<div style="font-size:28px;margin:10px 0;">🖼️</div>') +
            '<div style="font-size:11px;color:var(--text-muted);font-weight:700;">' +
              (isParentMode ? (hasCustomKey ? '点击更换 / 可恢复' : '点击替换此阶立绘') : (uploaded ? '已配置精绘' : '暂未上传')) +
            '</div>' +
            (isParentMode && hasCustomKey
              ? '<button type="button" class="btn btn-soft btn-sm" style="margin-top:5px;min-height:28px;padding:3px 8px;font-size:11px;" data-reset-slot="' + esc(key) + '">恢复默认</button>'
              : '') +
          '</div>'
        );
      }).join('');

      var stageBtns = Pets.STAGES.map(function (st, idx) {
        return '<button type="button" class="chip' + (idx === previewStage ? ' active' : '') + '" data-pd-stage="' + idx + '">Lv.' + (idx + 1) + ' ' + esc(st.name) + '</button>';
      }).join('');

      openModal(
        '<h3 class="modal-title">' +
          '<span>' + esc(p.emoji + ' ' + p.name) + ' <span class="rarity-badge rarity-' + esc(r.code) + '">' + esc(r.code + ' ' + r.label) + '</span></span>' +
          '<button type="button" class="btn btn-icon" id="mClose">✕</button>' +
        '</h3>' +
        '<div style="text-align:center;background:' + esc(p.bgTint) + ';border-radius:20px;padding:14px 10px;border:1px solid var(--border);">' +
          '<div style="font-size:13.5px;font-weight:800;margin-bottom:8px;">' + esc(p.stageTitles[previewStage] || Pets.STAGES[previewStage].name) + '</div>' +
          '<div style="display:flex;justify-content:center;">' + Pets.renderPetVisual(p.id, previewStage) + '</div>' +
        '</div>' +
        '<div class="chip-row" style="margin-top:10px;">' + stageBtns + '</div>' +
        '<div style="margin-top:12px;">' +
          '<div style="font-size:13px;font-weight:800;">🎨 4 阶段独立立绘工坊</div>' +
          '<div class="studio-grid">' + slotsHtml + '</div>' +
        '</div>' +
        (isParentMode ? '<button type="button" class="btn btn-primary" style="width:100%;margin-top:12px;" id="adoptThisBtn">🥚 让当前成员领养这只宠物</button>' : '')
      );

      document.getElementById('mClose').addEventListener('click', closeModal);
      var sBtns = document.querySelectorAll('[data-pd-stage]');
      for (var i = 0; i < sBtns.length; i++) {
        sBtns[i].addEventListener('click', function () {
          previewStage = Number(this.getAttribute('data-pd-stage'));
          Sound.playClick();
          drawStudio();
        });
      }

      var resets = document.querySelectorAll('[data-reset-slot]');
      for (var j = 0; j < resets.length; j++) {
        resets[j].addEventListener('click', function (e) {
          e.stopPropagation();
          var k = this.getAttribute('data-reset-slot');
          ImgDB.remove(k).then(function () {
            Sound.playClick();
            showToast('已清除该阶段自定义立绘');
            drawStudio();
            renderAll();
          });
        });
      }

      if (isParentMode) {
        var slots = document.querySelectorAll('[data-slot-idx]');
        for (var m = 0; m < slots.length; m++) {
          slots[m].addEventListener('click', function () {
            var idx = Number(this.getAttribute('data-slot-idx'));
            pendingUploadKey = p.id + '_lv' + (idx + 1);
            pendingUploadCallback = drawStudio;
            document.getElementById('petImgUploadInput').click();
          });
        }
        var adoptBtn = document.getElementById('adoptThisBtn');
        if (adoptBtn) {
          adoptBtn.addEventListener('click', function () {
            adoptPetForKid(getActiveKid(), p.id);
            closeModal();
          });
        }
      }
    }
    drawStudio();
  }

  function adoptPetForKid(kid, petId) {
    var chosen = Pets.get(petId);
    kid.petId = petId;
    kid.exp = 0;
    kid.hatched = false;
    crackTaps = 0;
    appState.logs.unshift({
      id: Storage.uid('log'),
      kidId: kid.id,
      title: '领养新蛋：' + chosen.name,
      icon: '🥚',
      starDelta: 0,
      expDelta: 0,
      foodDelta: 0,
      type: 'manual',
      createdAt: Date.now(),
      undone: false
    });
    Storage.saveState(appState);
    Sound.playGachaReveal();
    if (FX) FX.burstConfetti(60);
    showToast('🥚 ' + kid.name + ' 领养了 ' + chosen.name + ' 的神秘蛋！');
    switchTab('pet');
    renderAll();
  }

  function openGachaModal() {
    var kid = getActiveKid();
    var allPets = Pets.list();
    var col = Array.isArray(kid.collection) ? kid.collection : [];
    var collectedSet = {};
    for (var i = 0; i < col.length; i++) collectedSet[col[i].petId] = true;

    function pickRandomPet() {
      var uncollected = allPets.filter(function (p) { return !collectedSet[p.id]; });
      var pool = uncollected.length ? uncollected : allPets;
      var weights = { N: 40, R: 30, SR: 20, SSR: 10 };
      var total = 0;
      for (var j = 0; j < pool.length; j++) total += (weights[pool[j].rarity] || 20);
      var roll = Math.random() * total;
      for (var k = 0; k < pool.length; k++) {
        roll -= (weights[pool[k].rarity] || 20);
        if (roll <= 0) return pool[k];
      }
      return pool[0];
    }

    openModal(
      '<h3 class="modal-title"><span>🎰 神秘盲盒抽新蛋</span><button type="button" class="btn btn-icon" id="mClose">✕</button></h3>' +
      '<div class="gacha-stage" id="gachaStage">' +
        '<div class="gacha-capsule" id="gachaCapsule">🎁</div>' +
        '<p style="margin:6px 0 14px;font-size:13.5px;color:var(--text-muted);line-height:1.5;">' +
          '点击开启盲盒，有机会抽中 <b>SSR 东方神兽</b> 神秘蛋！<br>（会优先抽取未收集的新宠物，保留全部星星）' +
        '</p>' +
        '<button type="button" class="btn btn-primary" style="width:100%;" id="spinGachaBtn">✨ 摇一摇开盲盒！</button>' +
      '</div>'
    );

    document.getElementById('mClose').addEventListener('click', closeModal);
    document.getElementById('spinGachaBtn').addEventListener('click', function () {
      var cap = document.getElementById('gachaCapsule');
      this.disabled = true;
      cap.classList.add('shaking');
      Sound.playDrumroll();

      setTimeout(function () {
        var drawn = pickRandomPet();
        var r = Pets.getRarity(drawn.rarity);
        Sound.playGachaReveal();
        if (FX) FX.burstConfetti(80);
        document.getElementById('gachaStage').innerHTML =
          '<span class="rarity-badge rarity-' + esc(r.code) + '" style="margin-bottom:8px;">' + esc(r.code + ' ' + r.label) + '</span>' +
          '<h2 style="margin:4px 0 8px;">抽中了：' + esc(drawn.emoji + ' ' + drawn.name) + '！</h2>' +
          '<div style="display:flex;justify-content:center;margin:8px 0;">' + Pets.renderPetVisual(drawn.id, 0) + '</div>' +
          '<div style="display:flex;gap:8px;margin-top:12px;">' +
            '<button type="button" class="btn btn-soft" style="flex:1;" id="gachaAgainBtn">再抽一次</button>' +
            '<button type="button" class="btn btn-primary" style="flex:1;" id="gachaAdoptBtn">🥚 立即领养</button>' +
          '</div>';
        document.getElementById('gachaAgainBtn').addEventListener('click', openGachaModal);
        document.getElementById('gachaAdoptBtn').addEventListener('click', function () {
          closeModal();
          adoptPetForKid(kid, drawn.id);
        });
      }, 720);
    });
  }

  function openAddCustomPetModal() {
    var selectedEmoji = '🦊';
    var emojiChoices = ['🦊', '🦋', '🐬', '🦁', '🦉', '🐑', '🐝', '🦄', '🐉', '🧚‍♀️'];
    var eHtml = emojiChoices.map(function (em) {
      return '<button type="button" class="emoji-opt' + (em === selectedEmoji ? ' active' : '') + '" data-em="' + em + '">' + em + '</button>';
    }).join('');

    openModal(
      '<h3 class="modal-title"><span>✨ 新增自定义宠物</span><button type="button" class="btn btn-icon" id="mClose">✕</button></h3>' +
      '<div class="form-field"><label>宠物名称</label><input id="cpName" placeholder="例如：星际小狐狸" /></div>' +
      '<div class="form-field"><label>代表图标</label><div class="emoji-picker" id="cpEmoji">' + eHtml + '</div></div>' +
      '<div class="form-field"><label>稀有度</label><select id="cpRarity"><option value="N">N 萌宠</option><option value="R">R 奇趣</option><option value="SR" selected>SR 梦幻</option><option value="SSR">SSR 神兽</option></select></div>' +
      '<button type="button" class="btn btn-primary" style="width:100%;" id="cpSaveBtn">创建并去上传 4 阶段立绘</button>'
    );

    document.getElementById('mClose').addEventListener('click', closeModal);
    var opts = document.querySelectorAll('#cpEmoji .emoji-opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].addEventListener('click', function () {
        selectedEmoji = this.getAttribute('data-em');
        for (var j = 0; j < opts.length; j++) opts[j].classList.remove('active');
        this.classList.add('active');
      });
    }

    document.getElementById('cpSaveBtn').addEventListener('click', function () {
      var name = document.getElementById('cpName').value.trim();
      var rarity = document.getElementById('cpRarity').value;
      if (!name) {
        showToast('请输入宠物名称');
        return;
      }
      var newPet = {
        id: Storage.uid('cpet'),
        name: name,
        emoji: selectedEmoji,
        rarity: rarity,
        image: '',
        color: rarity === 'SSR' ? '#F59E0B' : (rarity === 'SR' ? '#A855F7' : '#3B82F6'),
        accent: '#FF7A3D',
        bgTint: rarity === 'SSR' ? '#FFFBEB' : (rarity === 'SR' ? '#FAF5FF' : '#EFF8FF'),
        stageTitles: [name + '神秘蛋', '幼年' + name, '成长' + name, '完全体' + name],
        quotes: ['呜哇～我是专属定制的' + name + '！', '快用精绘立绘把我装扮起来吧！']
      };
      if (!Array.isArray(appState.customPets)) appState.customPets = [];
      appState.customPets.push(newPet);
      Pets.setCustomPets(appState.customPets);
      Storage.saveState(appState);
      renderAll();
      openPetStudioModal(newPet.id);
    });
  }

  function openTaskModal(existing) {
    var isEdit = Boolean(existing);
    var activeKid = getActiveKid();
    var selectedIcon = existing ? existing.icon : TASK_EMOJIS[0];
    var iconHtml = TASK_EMOJIS.map(function (em) {
      return '<button type="button" class="emoji-opt' + (em === selectedIcon ? ' active' : '') + '" data-em="' + em + '">' + em + '</button>';
    }).join('');
    var curOwner = existing && existing.ownerId ? existing.ownerId : (activeKid ? activeKid.id : 'all');

    openModal(
      '<h3 class="modal-title"><span>' + (isEdit ? '✏️ 编辑习惯' : '➕ 新增习惯') + '</span><button type="button" class="btn btn-icon" id="mClose">✕</button></h3>' +
      '<div class="form-field"><label>习惯名称</label><input id="tTitle" value="' + esc(existing ? existing.title : '') + '" placeholder="例如：自己整理书包" /></div>' +
      '<div class="form-field"><label>归属成员（各自独立互不干扰）</label><select id="tOwner">' + renderOwnerSelectOptions(curOwner) + '</select></div>' +
      '<div class="form-field"><label>选择图标</label><div class="emoji-picker" id="tEmojiPicker">' + iconHtml + '</div></div>' +
      '<div class="form-field"><label>分值（正数加分并送1颗草莓零食，负数提醒）</label><input id="tPoints" type="number" value="' + (existing ? existing.points : 2) + '" /></div>' +
      '<div class="form-field"><label>分类</label><input id="tCat" value="' + esc(existing ? existing.category : '生活') + '" placeholder="生活 / 学习 / 亲子陪伴" /></div>' +
      '<div style="display:flex;gap:8px;margin-top:14px;">' +
        (isEdit ? '<button type="button" class="btn btn-rose" id="tDel">删除</button>' : '') +
        '<button type="button" class="btn btn-primary" style="flex:1;" id="tSave">保存</button>' +
      '</div>'
    );

    document.getElementById('mClose').addEventListener('click', closeModal);
    var opts = document.querySelectorAll('#tEmojiPicker .emoji-opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].addEventListener('click', function () {
        selectedIcon = this.getAttribute('data-em');
        for (var k = 0; k < opts.length; k++) opts[k].classList.remove('active');
        this.classList.add('active');
      });
    }

    document.getElementById('tSave').addEventListener('click', function () {
      var title = document.getElementById('tTitle').value.trim();
      var pts = parseInt(document.getElementById('tPoints').value, 10);
      var cat = document.getElementById('tCat').value.trim() || '日常';
      var ownerId = document.getElementById('tOwner').value || 'all';
      if (!title || isNaN(pts) || pts === 0) {
        showToast('请填写习惯名称和非零分值');
        return;
      }
      if (isEdit) {
        existing.title = title;
        existing.icon = selectedIcon;
        existing.points = pts;
        existing.type = pts >= 0 ? 'good' : 'bad';
        existing.category = cat;
        existing.ownerId = ownerId;
      } else {
        appState.tasks.unshift({
          id: Storage.uid('t'),
          ownerId: ownerId,
          title: title,
          icon: selectedIcon,
          points: pts,
          type: pts >= 0 ? 'good' : 'bad',
          category: cat
        });
      }
      Storage.saveState(appState);
      closeModal();
      renderAll();
    });

    var delBtn = document.getElementById('tDel');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        appState.tasks = appState.tasks.filter(function (x) { return x.id !== existing.id; });
        Storage.saveState(appState);
        closeModal();
        renderAll();
      });
    }
  }

  function openWishModal(existing) {
    var isEdit = Boolean(existing);
    var activeKid = getActiveKid();
    var selectedIcon = existing ? existing.icon : WISH_EMOJIS[0];
    var iconHtml = WISH_EMOJIS.map(function (em) {
      return '<button type="button" class="emoji-opt' + (em === selectedIcon ? ' active' : '') + '" data-em="' + em + '">' + em + '</button>';
    }).join('');
    var curOwner = existing && existing.ownerId ? existing.ownerId : (activeKid ? activeKid.id : 'all');

    openModal(
      '<h3 class="modal-title"><span>' + (isEdit ? '✏️ 编辑心愿' : '🎁 新增心愿') + '</span><button type="button" class="btn btn-icon" id="mClose">✕</button></h3>' +
      '<div class="form-field"><label>心愿名称</label><input id="wTitle" value="' + esc(existing ? existing.title : '') + '" placeholder="例如：周末去动物园" /></div>' +
      '<div class="form-field"><label>归属成员（各自独立互不干扰）</label><select id="wOwner">' + renderOwnerSelectOptions(curOwner) + '</select></div>' +
      '<div class="form-field"><label>选择图标</label><div class="emoji-picker" id="wEmojiPicker">' + iconHtml + '</div></div>' +
      '<div class="form-field"><label>所需星星数</label><input id="wCost" type="number" min="1" value="' + (existing ? existing.cost : 15) + '" /></div>' +
      '<div class="form-field"><label>备注说明</label><input id="wDesc" value="' + esc(existing ? existing.description : '') + '" placeholder="可选说明" /></div>' +
      '<div style="display:flex;gap:8px;margin-top:14px;">' +
        (isEdit ? '<button type="button" class="btn btn-rose" id="wDel">删除</button>' : '') +
        '<button type="button" class="btn btn-primary" style="flex:1;" id="wSave">保存</button>' +
      '</div>'
    );

    document.getElementById('mClose').addEventListener('click', closeModal);
    var opts = document.querySelectorAll('#wEmojiPicker .emoji-opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].addEventListener('click', function () {
        selectedIcon = this.getAttribute('data-em');
        for (var k = 0; k < opts.length; k++) opts[k].classList.remove('active');
        this.classList.add('active');
      });
    }

    document.getElementById('wSave').addEventListener('click', function () {
      var title = document.getElementById('wTitle').value.trim();
      var cost = parseInt(document.getElementById('wCost').value, 10);
      var desc = document.getElementById('wDesc').value.trim();
      var ownerId = document.getElementById('wOwner').value || 'all';
      if (!title || isNaN(cost) || cost < 1) {
        showToast('请填写心愿名称和至少 1 颗星星');
        return;
      }
      if (isEdit) {
        existing.title = title;
        existing.icon = selectedIcon;
        existing.cost = cost;
        existing.description = desc;
        existing.ownerId = ownerId;
      } else {
        appState.wishes.unshift({
          id: Storage.uid('w'),
          ownerId: ownerId,
          title: title,
          icon: selectedIcon,
          cost: cost,
          description: desc
        });
      }
      Storage.saveState(appState);
      closeModal();
      renderAll();
    });

    var delBtn = document.getElementById('wDel');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        appState.wishes = appState.wishes.filter(function (x) { return x.id !== existing.id; });
        Storage.saveState(appState);
        closeModal();
        renderAll();
      });
    }
  }

  function createQuickDadProfile() {
    if (appState.kids.some(function (k) { return k.role === 'dad'; })) return;
    var dadProfile = {
      id: Storage.uid('kid'),
      name: '爸爸',
      avatarEmoji: '👨',
      role: 'dad',
      color: '#4A9EFF',
      petId: 'shiba',
      stars: 10,
      exp: 20,
      food: 3,
      hatched: true,
      streak: 1,
      lastCheckInDate: '',
      collection: []
    };
    appState.kids.push(dadProfile);
    appState.tasks = appState.tasks.concat(Storage.createStarterTasksForMember(dadProfile.id, 'dad'));
    appState.wishes = appState.wishes.concat(Storage.createStarterWishesForMember(dadProfile.id, 'dad'));
    appState.activeKidId = dadProfile.id;
    Storage.saveState(appState);
    Sound.playStar();
    showToast('👨 爸爸领养了 3D 小柴犬，并创建了独立习惯与心愿！');
    renderAll();
  }

  function openKidsModal() {
    var hasDad = appState.kids.some(function (k) { return k.role === 'dad'; });
    var roleLabels = { kid: '宝宝', dad: '爸爸', mom: '妈妈', other: '成员' };
    var rows = appState.kids.map(function (k) {
      var pet = Pets.get(k.petId);
      var roleTag = roleLabels[k.role] ? ' [' + roleLabels[k.role] + ']' : '';
      return (
        '<div class="setting-row">' +
          '<span>' + esc(k.avatarEmoji) + ' <b>' + esc(k.name) + '</b>' + roleTag + ' · ' + esc(pet.emoji + pet.name) + ' (⭐' + k.stars + ')</span>' +
          '<button type="button" class="btn btn-soft btn-sm" data-edit-kid="' + esc(k.id) + '">编辑</button>' +
        '</div>'
      );
    }).join('');

    openModal(
      '<h3 class="modal-title"><span>👧 家庭成员与独立宠物档案</span><button type="button" class="btn btn-icon" id="mClose">✕</button></h3>' +
      '<div class="settings-group">' + rows + '</div>' +
      (!hasDad ? '<button type="button" class="btn btn-mint" style="width:100%;margin-top:12px;" id="quickAddDadBtn">👨 让爸爸领养小柴犬</button>' : '') +
      '<button type="button" class="btn btn-primary" style="width:100%;margin-top:10px;" id="addKidBtn">+ 添加二宝 / 三宝 / 家庭成员</button>'
    );

    document.getElementById('mClose').addEventListener('click', closeModal);
    var dadBtn = document.getElementById('quickAddDadBtn');
    if (dadBtn) {
      dadBtn.addEventListener('click', function () {
        closeModal();
        createQuickDadProfile();
      });
    }
    document.getElementById('addKidBtn').addEventListener('click', function () { openEditKidModal(null); });
    var edits = document.querySelectorAll('[data-edit-kid]');
    for (var i = 0; i < edits.length; i++) {
      edits[i].addEventListener('click', function () {
        openEditKidModal(getKidById(this.getAttribute('data-edit-kid')));
      });
    }
  }

  function openEditKidModal(existing) {
    var isEdit = Boolean(existing);
    var selectedEmoji = existing ? existing.avatarEmoji : KID_EMOJIS[0];
    var selectedPet = existing ? existing.petId : 'bunny';
    var selectedRole = existing ? existing.role : 'kid';

    var emojiHtml = KID_EMOJIS.map(function (em) {
      return '<button type="button" class="emoji-opt' + (em === selectedEmoji ? ' active' : '') + '" data-em="' + em + '">' + em + '</button>';
    }).join('');

    var petHtml = Pets.list().map(function (p) {
      return (
        '<button type="button" class="pet-opt' + (p.id === selectedPet ? ' active' : '') + '" data-pid="' + p.id + '">' +
          '<div style="font-size:19px;">' + p.emoji + '</div>' +
          '<div>' + esc(p.name) + '</div>' +
          '<span class="rarity-badge rarity-' + esc(p.rarity) + '" style="font-size:9.5px;padding:1px 5px;margin-top:2px;">' + esc(p.rarity) + '</span>' +
        '</button>'
      );
    }).join('');

    openModal(
      '<h3 class="modal-title"><span>' + (isEdit ? '✏️ 编辑成员档案' : '🐣 添加家庭成员') + '</span><button type="button" class="btn btn-icon" id="mClose">✕</button></h3>' +
      '<div class="form-field"><label>昵称</label><input id="kName" value="' + esc(existing ? existing.name : '') + '" placeholder="例如：二宝 / 三宝 / 妈妈" /></div>' +
      '<div class="form-field"><label>成员身份</label><select id="kRole"><option value="kid"' + (selectedRole === 'kid' ? ' selected' : '') + '>👧 宝宝（使用儿童成长习惯）</option><option value="dad"' + (selectedRole === 'dad' ? ' selected' : '') + '>👨 爸爸（使用家长榜样习惯）</option><option value="mom"' + (selectedRole === 'mom' ? ' selected' : '') + '>👩 妈妈（使用家长榜样习惯）</option><option value="other"' + (selectedRole === 'other' ? ' selected' : '') + '>✨ 其他成员</option></select></div>' +
      '<div class="form-field"><label>头像表情</label><div class="emoji-picker" id="kEmojiPicker">' + emojiHtml + '</div></div>' +
      '<div class="form-field"><label>领养专属宠物（各自独立不干扰）</label><div class="pet-picker" id="kPetPicker">' + petHtml + '</div></div>' +
      (!isEdit ? '<div class="form-field"><label><input type="checkbox" id="kSeedStarter" checked style="width:auto;margin-right:6px;" />自动为 TA 生成一套独立的初始习惯与心愿</label></div>' : '') +
      '<div style="display:flex;gap:8px;margin-top:14px;">' +
        (isEdit && appState.kids.length > 1 ? '<button type="button" class="btn btn-rose" id="kDel">删除</button>' : '') +
        '<button type="button" class="btn btn-primary" style="flex:1;" id="kSave">保存</button>' +
      '</div>'
    );

    document.getElementById('mClose').addEventListener('click', closeModal);
    var eOpts = document.querySelectorAll('#kEmojiPicker .emoji-opt');
    for (var i = 0; i < eOpts.length; i++) {
      eOpts[i].addEventListener('click', function () {
        selectedEmoji = this.getAttribute('data-em');
        for (var j = 0; j < eOpts.length; j++) eOpts[j].classList.remove('active');
        this.classList.add('active');
      });
    }
    var pOpts = document.querySelectorAll('#kPetPicker .pet-opt');
    for (var m = 0; m < pOpts.length; m++) {
      pOpts[m].addEventListener('click', function () {
        selectedPet = this.getAttribute('data-pid');
        for (var n = 0; n < pOpts.length; n++) pOpts[n].classList.remove('active');
        this.classList.add('active');
      });
    }

    document.getElementById('kSave').addEventListener('click', function () {
      var name = document.getElementById('kName').value.trim();
      var role = document.getElementById('kRole').value || 'kid';
      if (!name) {
        showToast('请输入昵称');
        return;
      }
      if (isEdit) {
        existing.name = name;
        existing.role = role;
        existing.avatarEmoji = selectedEmoji;
        existing.petId = selectedPet;
      } else {
        var newKid = {
          id: Storage.uid('kid'),
          name: name,
          avatarEmoji: selectedEmoji,
          role: role,
          color: role === 'dad' ? '#4A9EFF' : (role === 'mom' ? '#EC4899' : '#FF8C42'),
          petId: selectedPet,
          stars: 10,
          exp: 20,
          food: 3,
          hatched: true,
          streak: 1,
          lastCheckInDate: '',
          collection: []
        };
        appState.kids.push(newKid);
        var seedBox = document.getElementById('kSeedStarter');
        if (!seedBox || seedBox.checked) {
          appState.tasks = appState.tasks.concat(Storage.createStarterTasksForMember(newKid.id, role));
          appState.wishes = appState.wishes.concat(Storage.createStarterWishesForMember(newKid.id, role));
        }
        appState.activeKidId = newKid.id;
        showToast('🎉 已为「' + name + '」创建独立空间与专属宠物！');
      }
      Storage.saveState(appState);
      closeModal();
      renderAll();
    });

    var delBtn = document.getElementById('kDel');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        appState.kids = appState.kids.filter(function (x) { return x.id !== existing.id; });
        appState.tasks = appState.tasks.filter(function (t) { return t.ownerId !== existing.id; });
        appState.wishes = appState.wishes.filter(function (w) { return w.ownerId !== existing.id; });
        appState.pendingRequests = appState.pendingRequests.filter(function (r) { return r.kidId !== existing.id; });
        appState.activeKidId = appState.kids[0].id;
        Storage.saveState(appState);
        closeModal();
        showToast('已删除成员档案：' + existing.name);
        renderAll();
      });
    }
  }

  function openSyncModal() {
    var cfg = Storage.loadSyncConfig();
    openModal(
      '<h3 class="modal-title"><span>☁️ 多设备免费云同步</span><button type="button" class="btn btn-icon" id="mClose">✕</button></h3>' +
      '<p style="margin:0 0 10px;font-size:12.5px;color:var(--text-muted);line-height:1.5;">' +
        '使用免费 <b>Supabase</b> 数据库，爸妈手机和家里 iPad 填入相同参数与家庭房间码，即可实时同步积分与排行！' +
      '</p>' +
      '<div class="form-field"><label><input type="checkbox" id="sEnabled" style="width:auto;margin-right:6px;" ' + (cfg.enabled ? 'checked' : '') + ' />启用云端多设备同步</label></div>' +
      '<div class="form-field"><label>Supabase Project URL</label><input id="sUrl" value="' + esc(cfg.supabaseUrl) + '" placeholder="https://xxxx.supabase.co" /></div>' +
      '<div class="form-field"><label>Supabase Anon Key</label><input id="sKey" value="' + esc(cfg.supabaseKey) + '" placeholder="eyJhbGciOiJIUzI1NiIs..." /></div>' +
      '<div class="form-field"><label>家庭房间码（各设备填一致）</label><input id="sRoom" value="' + esc(cfg.roomCode) + '" placeholder="例如：tang-family-2026" /></div>' +
      '<div style="display:flex;gap:8px;margin-bottom:12px;">' +
        '<button type="button" class="btn btn-primary" style="flex:1;" id="sSaveSync">保存并同步</button>' +
        '<button type="button" class="btn btn-soft" id="sPullBtn">拉取云端</button>' +
      '</div>' +
      '<details style="font-size:12px;color:var(--text-muted);">' +
        '<summary style="cursor:pointer;font-weight:700;margin-bottom:6px;">📋 首次使用？点此复制 Supabase 建表 SQL</summary>' +
        '<div class="sql-box">' + esc(SUPABASE_SQL) + '</div>' +
        '<button type="button" class="btn btn-soft btn-sm" style="margin-top:6px;width:100%;" id="copySqlBtn">一键复制 SQL</button>' +
      '</details>'
    );

    document.getElementById('mClose').addEventListener('click', closeModal);
    document.getElementById('copySqlBtn').addEventListener('click', function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(SUPABASE_SQL).then(function () { showToast('SQL 已复制到剪贴板'); });
      }
    });

    function saveCfgFromInputs() {
      return Storage.saveSyncConfig({
        enabled: document.getElementById('sEnabled').checked,
        supabaseUrl: document.getElementById('sUrl').value,
        supabaseKey: document.getElementById('sKey').value,
        roomCode: document.getElementById('sRoom').value,
        lastSyncAt: cfg.lastSyncAt
      });
    }

    document.getElementById('sSaveSync').addEventListener('click', function () {
      var saved = saveCfgFromInputs();
      renderAll();
      if (!Storage.isSyncConfigured(saved)) {
        closeModal();
        showToast(saved.enabled ? '请填写完整的 URL、Key 和房间码' : '已切换为纯本地模式');
        return;
      }
      Storage.syncNow()
        .then(function (res) {
          if (res.state) {
            appState = res.state;
            Pets.setCustomPets(appState.customPets);
          }
          closeModal();
          showToast('云端同步成功！');
          renderAll();
        })
        .catch(function (err) {
          showToast('同步失败：' + err.message);
        });
    });

    document.getElementById('sPullBtn').addEventListener('click', function () {
      saveCfgFromInputs();
      Storage.pullFromCloud()
        .then(function (res) {
          if (res.state) {
            appState = res.state;
            Pets.setCustomPets(appState.customPets);
          }
          closeModal();
          showToast(res.status === 'updated' ? '已从云端恢复最新数据' : '云端暂无更新数据');
          renderAll();
        })
        .catch(function (err) {
          showToast('拉取失败：' + err.message);
        });
    });
  }

  function switchTab(tab) {
    activeTab = tab;
    Sound.playClick();
    var navItems = document.querySelectorAll('#bottomNav .nav-item');
    for (var i = 0; i < navItems.length; i++) {
      navItems[i].classList.toggle('active', navItems[i].getAttribute('data-tab') === tab);
    }
    renderMain();
  }

  function renderMain() {
    var main = document.getElementById('mainContent');
    if (activeTab === 'pet') renderPetTab(main);
    else if (activeTab === 'tasks') renderTasksTab(main);
    else if (activeTab === 'dex') renderDexTab(main);
    else if (activeTab === 'shop') renderShopTab(main);
    else renderHistoryTab(main);
  }

  function renderAll() {
    renderTopBar();
    renderMain();
  }

  function setupEvents() {
    document.getElementById('modeToggleBtn').addEventListener('click', function () {
      Sound.playClick();
      if (isParentMode) {
        setMode(false);
        showToast('已切换至儿童模式，防止误触加分');
      } else {
        openPinModal('输入家长 PIN 码切换', function () {
          setMode(true);
          showToast('已解锁家长模式');
        });
      }
    });

    document.getElementById('syncPillBtn').addEventListener('click', function () {
      requireParent(openSyncModal);
    });

    var navItems = document.querySelectorAll('#bottomNav .nav-item');
    for (var i = 0; i < navItems.length; i++) {
      navItems[i].addEventListener('click', function () {
        switchTab(this.getAttribute('data-tab'));
      });
    }

    document.getElementById('modalBackdrop').addEventListener('click', function (e) {
      if (e.target === this) closeModal();
    });

    document.getElementById('importFileInput').addEventListener('change', function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          appState = Storage.importJSON(String(reader.result || ''));
          Pets.setCustomPets(appState.customPets);
          Sound.playStar();
          showToast('备份导入成功！');
          renderAll();
        } catch (err) {
          showToast('导入失败：' + err.message);
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('artPackInput').addEventListener('change', function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        ImgDB.importPack(String(reader.result || ''))
          .then(function (cnt) {
            Sound.playStar();
            showToast('成功导入 ' + cnt + ' 张精绘立绘！');
            renderAll();
          })
          .catch(function (err) {
            showToast('导入失败：' + err.message);
          });
      };
      reader.readAsText(file);
    });

    document.getElementById('petImgUploadInput').addEventListener('change', function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file || !pendingUploadKey) return;
      var targetKey = pendingUploadKey;
      var cb = pendingUploadCallback;
      ImgDB.compressImageFile(file, 512, 0.88)
        .then(function (dataUrl) {
          return ImgDB.set(targetKey, dataUrl);
        })
        .then(function () {
          Sound.playStar();
          showToast('高清精绘立绘已保存！');
          renderAll();
          if (typeof cb === 'function') cb();
        })
        .catch(function (err) {
          showToast('上传失败：' + (err && err.message ? err.message : '不支持的图片'));
        });
    });

    Storage.onSyncStatus(function (status) {
      var dot = document.getElementById('syncDot');
      var label = document.getElementById('syncLabel');
      if (!dot || !label) return;
      dot.className = 'sync-dot ' + (status === 'updated' ? 'synced' : status);
      if (status === 'syncing') label.textContent = '同步中';
      else if (status === 'error') label.textContent = '同步异常';
      else label.textContent = '云同步';
    });

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        Storage.pullFromCloud().then(function (res) {
          if (res.status === 'updated' && res.state) {
            appState = res.state;
            Pets.setCustomPets(appState.customPets);
            renderAll();
          }
        }).catch(function () {});
      }
    });

    syncTimer = setInterval(function () {
      if (document.visibilityState === 'visible') {
        Storage.pullFromCloud().then(function (res) {
          if (res.status === 'updated' && res.state) {
            appState = res.state;
            Pets.setCustomPets(appState.customPets);
            renderAll();
          }
        }).catch(function () {});
      }
    }, 20000);
  }

  function isCapacitorNative() {
    return Boolean(
      global.Capacitor &&
        typeof global.Capacitor.isNativePlatform === 'function' &&
        global.Capacitor.isNativePlatform()
    );
  }

  function setupCapacitorNative() {
    if (!isCapacitorNative()) return;
    var plugins = global.Capacitor && global.Capacitor.Plugins;
    if (!plugins) return;

    if (plugins.StatusBar) {
      try {
        if (typeof plugins.StatusBar.setOverlaysWebView === 'function') {
          plugins.StatusBar.setOverlaysWebView({ overlay: false }).catch(function () {});
        }
        if (typeof plugins.StatusBar.setBackgroundColor === 'function') {
          plugins.StatusBar.setBackgroundColor({ color: '#F5F6FA' }).catch(function () {});
        }
        if (typeof plugins.StatusBar.setStyle === 'function') {
          plugins.StatusBar.setStyle({ style: 'LIGHT' }).catch(function () {});
        }
      } catch (e) {}
    }

    if (plugins.App && typeof plugins.App.addListener === 'function') {
      try {
        plugins.App.addListener('backButton', function () {
          var backdrop = document.getElementById('modalBackdrop');
          if (backdrop && !backdrop.classList.contains('hidden')) {
            closeModal();
            return;
          }
          if (activeTab !== 'pet') {
            switchTab('pet');
            return;
          }
          if (typeof plugins.App.exitApp === 'function') {
            plugins.App.exitApp();
          }
        });
      } catch (e) {}
    }
  }

  function registerSW() {
    if (isCapacitorNative()) return;
    if (
      'serviceWorker' in navigator &&
      (global.location.protocol === 'http:' || global.location.protocol === 'https:')
    ) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  function init() {
    appState = Storage.loadState();
    Pets.setCustomPets(appState.customPets);
    Sound.setEnabled(appState.soundEnabled);
    try {
      isParentMode = global.localStorage.getItem(MODE_KEY) !== 'kid';
      tipDismissed = global.localStorage.getItem(TIP_DISMISSED_KEY) === '1';
    } catch (e) {}

    setupEvents();
    setupCapacitorNative();

    ImgDB.init().then(function () {
      renderAll();
      registerSW();
      Storage.pullFromCloud().then(function (res) {
        if (res.status === 'updated' && res.state) {
          appState = res.state;
          Pets.setCustomPets(appState.customPets);
          renderAll();
        }
      }).catch(function () {});
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
