(function (global) {
  'use strict';

  var PetApp = (global.PetApp = global.PetApp || {});

  var THEMES = [
    {
      id: 'default',
      name: '奶油阳光园',
      icon: '☀️',
      cost: 0,
      dark: false,
      preview: 'linear-gradient(135deg, #FFFDF8 0%, #FFEEDB 100%)',
      background: ''
    },
    {
      id: 'forest',
      name: '翡翠森林野餐',
      icon: '🌿',
      cost: 8,
      dark: false,
      preview: 'linear-gradient(135deg, #ECFDF5 0%, #A7F3D0 100%)',
      background: 'radial-gradient(circle at 50% 20%, #FFFFFF 0%, #D1FAE5 58%, #A7F3D0 100%)'
    },
    {
      id: 'starry',
      name: '梦幻星夜城堡',
      icon: '🌌',
      cost: 12,
      dark: true,
      preview: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)',
      background: 'radial-gradient(circle at 50% 18%, #312E81 0%, #1E1B4B 62%, #0F172A 100%)'
    },
    {
      id: 'beach',
      name: '碧海彩虹沙滩',
      icon: '🏖️',
      cost: 12,
      dark: false,
      preview: 'linear-gradient(135deg, #E0F2FE 0%, #FEF3C7 100%)',
      background: 'radial-gradient(circle at 50% 18%, #FFFFFF 0%, #BAE6FD 56%, #FDE68A 100%)'
    },
    {
      id: 'sakura',
      name: '樱花童话花园',
      icon: '🌸',
      cost: 15,
      dark: false,
      preview: 'linear-gradient(135deg, #FFF1F2 0%, #FBCFE8 100%)',
      background: 'radial-gradient(circle at 50% 20%, #FFFFFF 0%, #FCE7F3 58%, #FBCFE8 100%)'
    },
    {
      id: 'cabin',
      name: '暖冬雪夜木屋',
      icon: '❄️',
      cost: 15,
      dark: true,
      preview: 'linear-gradient(135deg, #1E293B 0%, #92400E 100%)',
      background: 'radial-gradient(circle at 50% 20%, #78350F 0%, #1E293B 62%, #0F172A 100%)'
    }
  ];

  var DEFAULT_WHEEL_COST = 3;

  function createDefaultWheelPrizes() {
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

  function getTheme(id) {
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === id) return THEMES[i];
    }
    return THEMES[0];
  }

  function todayStr() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function getMoodInfo(kid) {
    var now = Date.now();
    var lastFed = Number(kid && kid.lastFedAt) || 0;
    var checkedToday = kid && kid.lastCheckInDate === todayStr();
    var hours = lastFed > 0 ? Math.max(0, (now - lastFed) / 3600000) : 14;

    if (checkedToday || hours <= 12) {
      return {
        emoji: '🥰',
        label: '超开心',
        fullness: 100,
        tone: 'happy',
        tip: '肚肚饱饱哒，今天干劲十足！'
      };
    }
    if (hours <= 36) {
      return {
        emoji: '✨',
        label: '元气满满',
        fullness: 80,
        tone: 'good',
        tip: '好期待今天和你一起完成小任务！'
      };
    }
    if (hours <= 60) {
      return {
        emoji: '😊',
        label: '乖巧等你',
        fullness: 58,
        tone: 'wait',
        tip: '摸摸头，喂颗小草莓会更开心哦～'
      };
    }
    return {
      emoji: '🥺',
      label: '肚子咕咕叫',
      fullness: 35,
      tone: 'hungry',
      tip: '好想念你啦！完成一个习惯就给你比心～'
    };
  }

  function countKidPositiveTaskLogs(kid, state) {
    var logs = Array.isArray(state && state.logs) ? state.logs : [];
    var cnt = 0;
    for (var i = 0; i < logs.length; i++) {
      var l = logs[i];
      if (!l.undone && l.kidId === kid.id && l.starDelta > 0) cnt += 1;
    }
    return cnt;
  }

  function totalKidEarnedStars(kid, state) {
    var logs = Array.isArray(state && state.logs) ? state.logs : [];
    var sum = 0;
    for (var i = 0; i < logs.length; i++) {
      var l = logs[i];
      if (!l.undone && l.kidId === kid.id && l.starDelta > 0) {
        sum += Number(l.starDelta) || 0;
      }
    }
    return Math.max(Number(kid.stars) || 0, sum);
  }

  function getKidMemberScore(k) {
    var colLen = Array.isArray(k.collection) ? k.collection.length : 0;
    var gradLen = Array.isArray(k.graduates) ? k.graduates.length : 0;
    return Math.max(colLen, gradLen) * 120 + (Number(k.exp) || 0);
  }

  var BADGES = [
    {
      id: 'first_hatch',
      icon: '🥚',
      name: '破壳奇遇',
      desc: '成功孵化第一只专属萌宠',
      check: function (kid) {
        return Boolean(kid.hatched);
      }
    },
    {
      id: 'first_star',
      icon: '🌟',
      name: '元气新手',
      desc: '累计完成第 1 次正向习惯打卡',
      check: function (kid, state) {
        return countKidPositiveTaskLogs(kid, state) >= 1;
      }
    },
    {
      id: 'streak_3',
      icon: '🔥',
      name: '坚持小达人',
      desc: '连续打卡达到 3 天',
      check: function (kid) {
        return (Number(kid.streak) || 0) >= 3;
      }
    },
    {
      id: 'streak_7',
      icon: '💎',
      name: '自律一周王',
      desc: '连续打卡达到 7 天',
      check: function (kid) {
        return (Number(kid.streak) || 0) >= 7;
      }
    },
    {
      id: 'stars_30',
      icon: '✨',
      name: '星星富翁',
      desc: '拥有或累计获得 30 颗星星',
      check: function (kid, state) {
        return totalKidEarnedStars(kid, state) >= 30;
      }
    },
    {
      id: 'fed_10',
      icon: '🍓',
      name: '宠爱有加',
      desc: '累计给宠物喂食小零食 10 次',
      check: function (kid) {
        return (Number(kid.fedCount) || 0) >= 10;
      }
    },
    {
      id: 'first_grad',
      icon: '🎓',
      name: '荣誉毕业',
      desc: '培养 1 只宠物达到满级并毕业',
      check: function (kid) {
        return Array.isArray(kid.graduates) && kid.graduates.length >= 1;
      }
    },
    {
      id: 'col_3',
      icon: '📖',
      name: '图鉴收藏家',
      desc: '满级图鉴累计收集达到 3 只',
      check: function (kid) {
        return Array.isArray(kid.collection) && kid.collection.length >= 3;
      }
    },
    {
      id: 'ssr_owner',
      icon: '🐲',
      name: '神兽驯养师',
      desc: '领养或收集 1 只 SSR 神兽宠物',
      check: function (kid, state, Pets) {
        if (!Pets || typeof Pets.get !== 'function') return false;
        if (Pets.get(kid.petId).rarity === 'SSR') return true;
        var col = Array.isArray(kid.collection) ? kid.collection : [];
        for (var i = 0; i < col.length; i++) {
          if (Pets.get(col[i].petId).rarity === 'SSR') return true;
        }
        var grads = Array.isArray(kid.graduates) ? kid.graduates : [];
        for (var j = 0; j < grads.length; j++) {
          if (Pets.get(grads[j].petId).rarity === 'SSR') return true;
        }
        return false;
      }
    },
    {
      id: 'focus_3',
      icon: '⏱️',
      name: '专注小明星',
      desc: '完成 3 次萌宠陪伴专注计时',
      check: function (kid) {
        return (Number(kid.focusCount) || 0) >= 3;
      }
    },
    {
      id: 'wheel_3',
      icon: '🎡',
      name: '幸运小锦鲤',
      desc: '参与 3 次心愿幸运大转盘',
      check: function (kid) {
        return (Number(kid.wheelSpins) || 0) >= 3;
      }
    },
    {
      id: 'family_top',
      icon: '🏆',
      name: '家庭领跑者',
      desc: '在多成员家庭排行中位列第一',
      check: function (kid, state) {
        var kids = Array.isArray(state && state.kids) ? state.kids : [];
        if (kids.length < 2) return false;
        var myScore = getKidMemberScore(kid);
        if (myScore <= 0) return false;
        var maxScore = 0;
        for (var i = 0; i < kids.length; i++) {
          var sc = getKidMemberScore(kids[i]);
          if (sc > maxScore) maxScore = sc;
        }
        return myScore >= maxScore;
      }
    }
  ];

  function checkAndAwardBadges(kid, state, Pets) {
    if (!kid) return [];
    if (!Array.isArray(kid.badges)) kid.badges = [];
    var existing = {};
    for (var i = 0; i < kid.badges.length; i++) {
      existing[kid.badges[i].id] = true;
    }
    var newlyUnlocked = [];
    for (var j = 0; j < BADGES.length; j++) {
      var b = BADGES[j];
      if (existing[b.id]) continue;
      var hit = false;
      try {
        hit = Boolean(b.check(kid, state, Pets));
      } catch (e) {}
      if (hit) {
        kid.badges.push({ id: b.id, unlockedAt: Date.now() });
        newlyUnlocked.push(b);
      }
    }
    return newlyUnlocked;
  }

  function buildMonthCalendar(logs, kidId, year, month) {
    var firstDay = new Date(year, month, 1);
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var firstWeekday = firstDay.getDay();
    var activeDays = {};
    var list = Array.isArray(logs) ? logs : [];

    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      if (l.undone || l.kidId !== kidId || l.starDelta <= 0) continue;
      var d = new Date(l.createdAt);
      if (d.getFullYear() === year && d.getMonth() === month) {
        var day = d.getDate();
        activeDays[day] = (activeDays[day] || 0) + 1;
      }
    }

    return {
      year: year,
      month: month,
      daysInMonth: daysInMonth,
      firstWeekday: firstWeekday,
      activeDays: activeDays,
      totalHitDays: Object.keys(activeDays).length
    };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function renderCertificateCanvas(canvas, opts) {
    return new Promise(function (resolve) {
      if (!canvas) {
        resolve({ ok: false, dataUrl: '' });
        return;
      }
      var W = 900;
      var H = 1200;
      canvas.width = W;
      canvas.height = H;
      var ctx = canvas.getContext('2d');

      function finishDraw(img) {
        // Warm cream parchment background
        var bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#FFFDF7');
        bg.addColorStop(0.55, '#FFF8E8');
        bg.addColorStop(1, '#FFF1D6');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Subtle celebratory dots
        var dotColors = ['#FDE68A', '#FDBA74', '#FCA5A5', '#93C5FD', '#A7F3D0'];
        for (var i = 0; i < 28; i++) {
          ctx.fillStyle = dotColors[i % dotColors.length];
          ctx.globalAlpha = 0.28;
          ctx.beginPath();
          ctx.arc((i * 137 + 60) % (W - 80) + 40, (i * 193 + 80) % (H - 120) + 60, (i % 3) * 4 + 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Outer golden frame
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 10;
        drawRoundedRect(ctx, 34, 34, W - 68, H - 68, 34);
        ctx.stroke();

        // Inner dashed accent frame
        ctx.save();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        drawRoundedRect(ctx, 54, 54, W - 108, H - 108, 24);
        ctx.stroke();
        ctx.restore();

        // Top ribbon header
        var ribGrad = ctx.createLinearGradient(180, 90, 720, 175);
        ribGrad.addColorStop(0, '#FF8C42');
        ribGrad.addColorStop(1, '#F59E0B');
        ctx.fillStyle = ribGrad;
        drawRoundedRect(ctx, 170, 96, W - 340, 84, 42);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🎓 萌宠满级毕业荣誉证书', W / 2, 152);

        ctx.fillStyle = '#B45309';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText('CERTIFICATE OF PET GRADUATION · 家宠积分', W / 2, 222);

        // Recipient line
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('兹授予小小驯养师：' + (opts.kidName || '小宝贝'), W / 2, 294);

        ctx.fillStyle = '#475569';
        ctx.font = '26px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('凭借每日坚持好习惯与用心陪伴，成功培养专属萌宠', W / 2, 344);

        // Pet portrait container
        var boxSize = 360;
        var boxX = (W - boxSize) / 2;
        var boxY = 384;
        ctx.save();
        ctx.shadowColor = 'rgba(217, 119, 6, 0.22)';
        ctx.shadowBlur = 28;
        ctx.shadowOffsetY = 10;
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, boxX, boxY, boxSize, boxSize, 48);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 6;
        drawRoundedRect(ctx, boxX, boxY, boxSize, boxSize, 48);
        ctx.stroke();

        if (img && img.width && img.height) {
          ctx.save();
          drawRoundedRect(ctx, boxX + 8, boxY + 8, boxSize - 16, boxSize - 16, 40);
          ctx.clip();
          var cropScale = 1.09;
          var drawW = (boxSize - 16) * cropScale;
          var drawH = (boxSize - 16) * cropScale;
          var drawX = boxX + 8 - (drawW - (boxSize - 16)) / 2;
          var drawY = boxY + 8 - (drawH - (boxSize - 16)) * 0.42;
          ctx.drawImage(img, drawX, drawY, drawW, drawH);
          ctx.restore();
        } else {
          ctx.font = '140px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(opts.petEmoji || '🦕', W / 2, boxY + 230);
        }

        // Pet title & rarity badge text
        ctx.fillStyle = '#EA580C';
        ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(opts.petTitle || 'Lv.4 终极完全体', W / 2, 810);

        ctx.fillStyle = '#64748B';
        ctx.font = 'bold 24px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(
          '[' + (opts.rarity || 'N') + '] ' + (opts.petSpeciesName || '萌宠') + ' · 圆满达成 Lv.4 终极形态',
          W / 2,
          854
        );

        // Stats card
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        drawRoundedRect(ctx, 110, 892, W - 220, 116, 22);
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(
          '🔥 坚持打卡 ' + (opts.streak || 1) + ' 天    ·    ⭐ 累计星星 ' + (opts.stars || 0) + ' 颗    ·    🏅 勋章 ' + (opts.badgeCount || 1) + ' 枚',
          W / 2,
          960
        );

        // Footer date & stamp
        ctx.textAlign = 'left';
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 24px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('毕业日期：' + (opts.dateStr || todayStr()), 116, 1086);
        ctx.fillText('家庭见证：爸爸妈妈共同认证', 116, 1126);

        // Red circular official stamp
        var sx = 700;
        var sy = 1084;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(-0.18);
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.85)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 64, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 54, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(225, 29, 72, 0.9)';
        ctx.textAlign = 'center';
        ctx.font = 'bold 20px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('家宠积分', 0, -10);
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText('★', 0, 14);
        ctx.font = 'bold 17px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('荣誉认证', 0, 36);
        ctx.restore();

        var dataUrl = '';
        try {
          dataUrl = canvas.toDataURL('image/png');
        } catch (e) {}
        resolve({ ok: true, dataUrl: dataUrl });
      }

      if (opts && opts.imageSrc) {
        var img = new Image();
        img.onload = function () { finishDraw(img); };
        img.onerror = function () { finishDraw(null); };
        img.src = opts.imageSrc;
      } else {
        finishDraw(null);
      }
    });
  }

  PetApp.Features = {
    THEMES: THEMES,
    DEFAULT_WHEEL_COST: DEFAULT_WHEEL_COST,
    BADGES: BADGES,
    getTheme: getTheme,
    createDefaultWheelPrizes: createDefaultWheelPrizes,
    getMoodInfo: getMoodInfo,
    checkAndAwardBadges: checkAndAwardBadges,
    buildMonthCalendar: buildMonthCalendar,
    renderCertificateCanvas: renderCertificateCanvas
  };
})(window);
