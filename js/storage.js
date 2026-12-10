(function (global) {
  'use strict';

  var PetApp = (global.PetApp = global.PetApp || {});
  var STATE_KEY = 'family_pet_points_v1';
  var SYNC_CFG_KEY = 'family_pet_sync_cfg_v1';

  var pushTimer = null;
  var listeners = [];

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function todayStr() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function createStarterTasksForMember(memberId, role) {
    if (role === 'dad' || role === 'mom') {
      var label = role === 'mom' ? '妈妈' : '爸爸';
      return [
        { id: uid('t'), ownerId: memberId, title: label + '专心陪娃不看手机', icon: '📵', points: 3, type: 'good', category: '亲子陪伴' },
        { id: uid('t'), ownerId: memberId, title: label + '给宝贝讲睡前故事', icon: '📚', points: 3, type: 'good', category: '亲子陪伴' },
        { id: uid('t'), ownerId: memberId, title: label + '坚持运动半小时', icon: '💪', points: 2, type: 'good', category: '健康自律' },
        { id: uid('t'), ownerId: memberId, title: label + '按时早睡不熬夜', icon: '🌙', points: 2, type: 'good', category: '健康自律' },
        { id: uid('t'), ownerId: memberId, title: label + '玩手机太久/晚睡', icon: '📱', points: -2, type: 'bad', category: '提醒' }
      ];
    }
    return [
      { id: uid('t'), ownerId: memberId, title: '认真刷牙洗脸', icon: '🪥', points: 2, type: 'good', category: '生活' },
      { id: uid('t'), ownerId: memberId, title: '按时完成作业/学习', icon: '✏️', points: 3, type: 'good', category: '学习' },
      { id: uid('t'), ownerId: memberId, title: '自主阅读20分钟', icon: '📖', points: 3, type: 'good', category: '学习' },
      { id: uid('t'), ownerId: memberId, title: '自己收拾玩具', icon: '🧸', points: 2, type: 'good', category: '生活' },
      { id: uid('t'), ownerId: memberId, title: '好好吃饭不挑食', icon: '🍚', points: 2, type: 'good', category: '健康' },
      { id: uid('t'), ownerId: memberId, title: '按时上床睡觉', icon: '🌙', points: 2, type: 'good', category: '健康' },
      { id: uid('t'), ownerId: memberId, title: '礼貌打招呼/帮家务', icon: '🤝', points: 2, type: 'good', category: '品格' },
      { id: uid('t'), ownerId: memberId, title: '拖拉磨蹭提醒', icon: '🐢', points: -1, type: 'bad', category: '提醒' },
      { id: uid('t'), ownerId: memberId, title: '发脾气/乱丢东西', icon: '💢', points: -2, type: 'bad', category: '提醒' }
    ];
  }

  function createStarterWishesForMember(memberId, role) {
    if (role === 'dad' || role === 'mom') {
      return [
        { id: uid('w'), ownerId: memberId, title: '喝一杯喜欢的咖啡/奶茶', icon: '☕', cost: 15, description: '给自己点一份小确幸' },
        { id: uid('w'), ownerId: memberId, title: '周末独享放松1小时', icon: '🎮', cost: 25, description: '自由安排 1 小时休闲时光' },
        { id: uid('w'), ownerId: memberId, title: '看一场想看的电影', icon: '🎬', cost: 30, description: '和家人或独自享受电影夜' }
      ];
    }
    return [
      { id: uid('w'), ownerId: memberId, title: '睡前多听一个故事', icon: '📚', cost: 8, description: '爸爸或妈妈多讲一个睡前故事' },
      { id: uid('w'), ownerId: memberId, title: '看20分钟动画片', icon: '📺', cost: 10, description: '完成今日任务后可兑换' },
      { id: uid('w'), ownerId: memberId, title: '选今晚想吃的菜', icon: '🍕', cost: 15, description: '当一次家庭小主厨' },
      { id: uid('w'), ownerId: memberId, title: '周末去公园/游乐场', icon: '🎡', cost: 25, description: '全家一起去户外玩耍' },
      { id: uid('w'), ownerId: memberId, title: '挑一本新绘本', icon: '🎨', cost: 30, description: '自己选一本喜欢的图画书' },
      { id: uid('w'), ownerId: memberId, title: '小玩具心愿基金', icon: '🎁', cost: 50, description: '兑换一个心仪的小玩具' }
    ];
  }

  function createDefaultWheelPrizes() {
    if (PetApp.Features && typeof PetApp.Features.createDefaultWheelPrizes === 'function') {
      return PetApp.Features.createDefaultWheelPrizes();
    }
    return [
      { id: 'wp_1', icon: '📚', text: '多听1个故事', color: '#FF8C42' },
      { id: 'wp_2', icon: '🤗', text: '爸爸抱转3圈', color: '#38BDF8' },
      { id: 'wp_3', icon: '📺', text: '动画加10分钟', color: '#A855F7' },
      { id: 'wp_4', icon: '🍓', text: '零食加2颗', color: '#10B981' },
      { id: 'wp_5', icon: '🎨', text: '自由画画时间', color: '#F43F5E' },
      { id: 'wp_6', icon: '🍦', text: '小甜点兑现券', color: '#F59E0B' },
      { id: 'wp_7', icon: '🧹', text: '免做1次小值日', color: '#6366F1' },
      { id: 'wp_8', icon: '⭐', text: '幸运返还2颗星', color: '#EC4899' }
    ];
  }

  function createMemberProfile(opts) {
    var o = opts || {};
    var role = o.role || 'kid';
    return {
      id: o.id || uid('kid'),
      name: o.name || '小宝贝',
      avatarEmoji: o.avatarEmoji || (role === 'dad' ? '👨' : (role === 'mom' ? '👩' : '🐣')),
      role: role,
      color: o.color || (role === 'dad' ? '#4A9EFF' : (role === 'mom' ? '#EC4899' : '#FF8C42')),
      petId: o.petId || (role === 'dad' ? 'shiba' : 'dino'),
      petNickname: o.petNickname || '',
      stars: typeof o.stars === 'number' ? Math.max(0, o.stars) : 10,
      exp: typeof o.exp === 'number' ? Math.max(0, o.exp) : 20,
      food: typeof o.food === 'number' ? Math.max(0, o.food) : 3,
      hatched: typeof o.hatched === 'boolean' ? o.hatched : true,
      streak: typeof o.streak === 'number' ? Math.max(0, o.streak) : 1,
      lastCheckInDate: o.lastCheckInDate || '',
      lastFedAt: Number(o.lastFedAt) || Date.now(),
      themeId: o.themeId || 'default',
      unlockedThemes: Array.isArray(o.unlockedThemes) && o.unlockedThemes.length ? o.unlockedThemes.slice() : ['default'],
      collection: Array.isArray(o.collection) ? o.collection.slice() : [],
      graduates: Array.isArray(o.graduates) ? o.graduates.slice() : [],
      badges: Array.isArray(o.badges) ? o.badges.slice() : [],
      focusCount: Math.max(0, Number(o.focusCount) || 0),
      wheelSpins: Math.max(0, Number(o.wheelSpins) || 0),
      fedCount: Math.max(0, Number(o.fedCount) || 0),
      wheelCost: Math.max(1, Number(o.wheelCost) || 3),
      wheelPrizes: Array.isArray(o.wheelPrizes) && o.wheelPrizes.length >= 2
        ? o.wheelPrizes.slice()
        : createDefaultWheelPrizes()
    };
  }

  function createDefaultState() {
    var tasks = createStarterTasksForMember('kid_1', 'kid').concat(
      createStarterTasksForMember('dad_1', 'dad')
    );
    var wishes = createStarterWishesForMember('kid_1', 'kid').concat(
      createStarterWishesForMember('dad_1', 'dad')
    );
    return {
      version: 2,
      updatedAt: Date.now(),
      parentPin: '1234',
      soundEnabled: true,
      hapticsEnabled: true,
      activeKidId: 'kid_1',
      kids: [
        createMemberProfile({
          id: 'kid_1',
          name: '小宝贝',
          avatarEmoji: '🐣',
          role: 'kid',
          color: '#FF8C42',
          petId: 'dino'
        }),
        createMemberProfile({
          id: 'dad_1',
          name: '爸爸',
          avatarEmoji: '👨',
          role: 'dad',
          color: '#4A9EFF',
          petId: 'shiba'
        })
      ],
      customPets: [],
      customPetImages: {},
      tasks: tasks,
      wishes: wishes,
      pendingRequests: [],
      logs: []
    };
  }

  function loadState() {
    try {
      var raw = global.localStorage.getItem(STATE_KEY);
      if (!raw) {
        var def = createDefaultState();
        saveLocalOnly(def);
        return def;
      }
      var parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (e) {
      return createDefaultState();
    }
  }

  function normalizeState(s) {
    var def = createDefaultState();
    if (!s || typeof s !== 'object') return def;
    var rawKids = Array.isArray(s.kids) && s.kids.length ? s.kids : def.kids;
    var normalizedKids = rawKids.map(function (k) {
      var col = Array.isArray(k.collection) ? k.collection.slice() : [];
      var expVal = Number(k.exp) || 0;
      if (expVal >= 120 && k.petId && !col.some(function (c) { return c.petId === k.petId; })) {
        col.push({ petId: k.petId, unlockedAt: Date.now() });
      }
      var hatchedVal = typeof k.hatched === 'boolean' ? k.hatched : expVal >= 20;
      var validRoles = { kid: 1, dad: 1, mom: 1, other: 1 };
      var unlockedThemes = Array.isArray(k.unlockedThemes) && k.unlockedThemes.length
        ? k.unlockedThemes.slice()
        : ['default'];
      if (unlockedThemes.indexOf('default') === -1) unlockedThemes.unshift('default');
      return {
        id: k.id || uid('kid'),
        name: k.name || '小宝贝',
        avatarEmoji: k.avatarEmoji || '🐣',
        role: validRoles[k.role] ? k.role : 'kid',
        color: k.color || '#FF8C42',
        petId: k.petId || 'dino',
        petNickname: typeof k.petNickname === 'string' ? k.petNickname : '',
        stars: Math.max(0, Number(k.stars) || 0),
        exp: Math.max(0, expVal),
        food: typeof k.food === 'number' ? Math.max(0, k.food) : 3,
        hatched: hatchedVal,
        streak: Math.max(0, Number(k.streak) || 0),
        lastCheckInDate: k.lastCheckInDate || '',
        lastFedAt: Number(k.lastFedAt) || Number(s.updatedAt) || Date.now(),
        themeId: typeof k.themeId === 'string' && k.themeId ? k.themeId : 'default',
        unlockedThemes: unlockedThemes,
        collection: col,
        graduates: Array.isArray(k.graduates) ? k.graduates.slice() : [],
        badges: Array.isArray(k.badges) ? k.badges.slice() : [],
        focusCount: Math.max(0, Number(k.focusCount) || 0),
        wheelSpins: Math.max(0, Number(k.wheelSpins) || 0),
        fedCount: Math.max(0, Number(k.fedCount) || 0),
        wheelCost: Math.max(1, Number(k.wheelCost) || 3),
        wheelPrizes: Array.isArray(k.wheelPrizes) && k.wheelPrizes.length >= 2
          ? k.wheelPrizes.slice()
          : createDefaultWheelPrizes()
      };
    });
    var dadMembers = normalizedKids.filter(function (m) { return m.role === 'dad'; });
    var kidMembers = normalizedKids.filter(function (m) { return m.role === 'kid'; });
    var rawTasks = Array.isArray(s.tasks) ? s.tasks : def.tasks;
    var normalizedTasks = rawTasks.map(function (t) {
      var ownerId = t.ownerId;
      if (!ownerId) {
        if (t.targetRole === 'dad' && dadMembers.length === 1) {
          ownerId = dadMembers[0].id;
        } else if (t.targetRole === 'kid' && kidMembers.length === 1) {
          ownerId = kidMembers[0].id;
        } else {
          ownerId = 'all';
        }
      }
      return {
        id: t.id || uid('t'),
        ownerId: ownerId,
        title: t.title || '习惯任务',
        icon: t.icon || '⭐',
        points: Number(t.points) || 1,
        type: (Number(t.points) || 1) >= 0 ? 'good' : 'bad',
        category: t.category || '日常'
      };
    });
    var rawWishes = Array.isArray(s.wishes) ? s.wishes : def.wishes;
    var normalizedWishes = rawWishes.map(function (w) {
      return {
        id: w.id || uid('w'),
        ownerId: w.ownerId || 'all',
        title: w.title || '心愿奖励',
        icon: w.icon || '🎁',
        cost: Math.max(1, Number(w.cost) || 10),
        description: w.description || ''
      };
    });
    var out = {
      version: 2,
      updatedAt: Number(s.updatedAt) || Date.now(),
      parentPin: typeof s.parentPin === 'string' && /^\d{4}$/.test(s.parentPin) ? s.parentPin : '1234',
      soundEnabled: s.soundEnabled !== false,
      hapticsEnabled: s.hapticsEnabled !== false,
      activeKidId: s.activeKidId || (normalizedKids[0] ? normalizedKids[0].id : def.activeKidId),
      kids: normalizedKids,
      tasks: normalizedTasks,
      wishes: normalizedWishes,
      pendingRequests: Array.isArray(s.pendingRequests) ? s.pendingRequests : [],
      logs: Array.isArray(s.logs) ? s.logs.slice(0, 200) : [],
      customPets: Array.isArray(s.customPets) ? s.customPets : [],
      customPetImages: s.customPetImages && typeof s.customPetImages === 'object' ? s.customPetImages : {}
    };
    var hasActive = out.kids.some(function (k) { return k.id === out.activeKidId; });
    if (!hasActive && out.kids.length) {
      out.activeKidId = out.kids[0].id;
    }
    return out;
  }

  function saveLocalOnly(state) {
    try {
      global.localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function loadSyncConfig() {
    try {
      var raw = global.localStorage.getItem(SYNC_CFG_KEY);
      if (!raw) {
        return {
          enabled: false,
          supabaseUrl: '',
          supabaseKey: '',
          roomCode: '',
          lastSyncAt: null
        };
      }
      var parsed = JSON.parse(raw);
      return {
        enabled: Boolean(parsed.enabled),
        supabaseUrl: String(parsed.supabaseUrl || '').trim().replace(/\/+$/, ''),
        supabaseKey: String(parsed.supabaseKey || '').trim(),
        roomCode: String(parsed.roomCode || '').trim(),
        lastSyncAt: parsed.lastSyncAt || null
      };
    } catch (e) {
      return { enabled: false, supabaseUrl: '', supabaseKey: '', roomCode: '', lastSyncAt: null };
    }
  }

  function saveSyncConfig(cfg) {
    var clean = {
      enabled: Boolean(cfg.enabled),
      supabaseUrl: String(cfg.supabaseUrl || '').trim().replace(/\/+$/, ''),
      supabaseKey: String(cfg.supabaseKey || '').trim(),
      roomCode: String(cfg.roomCode || '').trim(),
      lastSyncAt: cfg.lastSyncAt || null
    };
    try {
      global.localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(clean));
    } catch (e) {}
    return clean;
  }

  function isSyncConfigured(cfg) {
    return Boolean(cfg && cfg.enabled && cfg.supabaseUrl && cfg.supabaseKey && cfg.roomCode);
  }

  function notifySyncListeners(status, message) {
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](status, message);
      } catch (e) {}
    }
  }

  function saveState(state, skipCloudPush) {
    state.updatedAt = Date.now();
    if (Array.isArray(state.logs) && state.logs.length > 200) {
      state.logs = state.logs.slice(0, 200);
    }
    saveLocalOnly(state);
    if (!skipCloudPush) {
      scheduleCloudPush(state);
    }
  }

  function scheduleCloudPush(state) {
    var cfg = loadSyncConfig();
    if (!isSyncConfigured(cfg)) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushToCloud(state).catch(function () {});
    }, 800);
  }

  function buildHeaders(cfg, extra) {
    var h = {
      'apikey': cfg.supabaseKey,
      'Authorization': 'Bearer ' + cfg.supabaseKey,
      'Content-Type': 'application/json'
    };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) h[k] = extra[k];
      }
    }
    return h;
  }

  function pullFromCloud() {
    var cfg = loadSyncConfig();
    if (!isSyncConfigured(cfg)) {
      return Promise.resolve({ status: 'disabled' });
    }
    notifySyncListeners('syncing', '正在同步...');
    var endpoint =
      cfg.supabaseUrl +
      '/rest/v1/family_rooms?room_code=eq.' +
      encodeURIComponent(cfg.roomCode) +
      '&select=room_code,data,updated_at';

    return global.fetch(endpoint, {
      method: 'GET',
      headers: buildHeaders(cfg)
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (rows) {
        cfg.lastSyncAt = Date.now();
        saveSyncConfig(cfg);
        if (!Array.isArray(rows) || rows.length === 0) {
          notifySyncListeners('synced', '云端暂无房间数据');
          return { status: 'empty' };
        }
        var row = rows[0];
        var remoteUpdated = Number(row.updated_at) || 0;
        var local = loadState();
        if (remoteUpdated > (Number(local.updatedAt) || 0) && row.data) {
          var merged = normalizeState(row.data);
          merged.updatedAt = remoteUpdated;
          saveLocalOnly(merged);
          notifySyncListeners('updated', '已同步最新家庭数据');
          return { status: 'updated', state: merged };
        }
        notifySyncListeners('synced', '已是最新');
        return { status: 'unchanged', state: local };
      })
      .catch(function (err) {
        notifySyncListeners('error', '同步失败: ' + (err && err.message ? err.message : '网络异常'));
        throw err;
      });
  }

  function pushToCloud(stateOpt) {
    var cfg = loadSyncConfig();
    if (!isSyncConfigured(cfg)) {
      return Promise.resolve({ status: 'disabled' });
    }
    var state = stateOpt || loadState();
    notifySyncListeners('syncing', '正在上传...');
    var endpoint = cfg.supabaseUrl + '/rest/v1/family_rooms?on_conflict=room_code';
    var payload = {
      room_code: cfg.roomCode,
      data: state,
      updated_at: Number(state.updatedAt) || Date.now()
    };

    return global.fetch(endpoint, {
      method: 'POST',
      headers: buildHeaders(cfg, { 'Prefer': 'resolution=merge-duplicates' }),
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        cfg.lastSyncAt = Date.now();
        saveSyncConfig(cfg);
        notifySyncListeners('synced', '已同步至云端');
        return { status: 'pushed' };
      })
      .catch(function (err) {
        notifySyncListeners('error', '上传失败: ' + (err && err.message ? err.message : '网络异常'));
        throw err;
      });
  }

  function syncNow() {
    var cfg = loadSyncConfig();
    if (!isSyncConfigured(cfg)) {
      return Promise.resolve({ status: 'disabled' });
    }
    return pullFromCloud().then(function (res) {
      if (res.status === 'empty') {
        return pushToCloud(loadState()).then(function () {
          return { status: 'pushed' };
        });
      }
      if (res.status === 'unchanged') {
        return pushToCloud(loadState()).then(function () {
          return { status: 'synced' };
        });
      }
      return res;
    });
  }

  function exportJSON(state) {
    var dataStr = JSON.stringify(state || loadState(), null, 2);
    var blob = new Blob([dataStr], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '家宠积分备份_' + todayStr() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function importJSON(text) {
    var parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.kids) || parsed.kids.length === 0) {
      throw new Error('备份文件格式不正确');
    }
    var normalized = normalizeState(parsed);
    saveState(normalized);
    return normalized;
  }

  PetApp.Storage = {
    uid: uid,
    todayStr: todayStr,
    createDefaultWheelPrizes: createDefaultWheelPrizes,
    createMemberProfile: createMemberProfile,
    createStarterTasksForMember: createStarterTasksForMember,
    createStarterWishesForMember: createStarterWishesForMember,
    createDefaultState: createDefaultState,
    loadState: loadState,
    saveState: saveState,
    loadSyncConfig: loadSyncConfig,
    saveSyncConfig: saveSyncConfig,
    isSyncConfigured: isSyncConfigured,
    pullFromCloud: pullFromCloud,
    pushToCloud: pushToCloud,
    syncNow: syncNow,
    exportJSON: exportJSON,
    importJSON: importJSON,
    onSyncStatus: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
    }
  };
})(window);
