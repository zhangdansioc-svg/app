(function (global) {
  'use strict';

  var PetApp = (global.PetApp = global.PetApp || {});
  var svgSeq = 0;

  var STAGES = [
    { index: 0, name: '神秘蛋', minExp: 0, nextExp: 20 },
    { index: 1, name: '破壳幼崽', minExp: 20, nextExp: 60 },
    { index: 2, name: '进阶成长', minExp: 60, nextExp: 120 },
    { index: 3, name: '终极完全体', minExp: 120, nextExp: null }
  ];

  var RARITIES = {
    N: { code: 'N', label: '萌宠', color: '#64748B', bg: '#F1F5F9', border: '#CBD5E1', glow: 'rgba(100,116,139,0.22)' },
    R: { code: 'R', label: '奇趣', color: '#0284C7', bg: '#E0F2FE', border: '#7DD3FC', glow: 'rgba(14,165,233,0.28)' },
    SR: { code: 'SR', label: '梦幻', color: '#9333EA', bg: '#F3E8FF', border: '#D8B4FE', glow: 'rgba(147,51,234,0.32)' },
    SSR: { code: 'SSR', label: '神兽', color: '#B45309', bg: '#FEF3C7', border: '#F59E0B', glow: 'rgba(245,158,11,0.42)' }
  };

  var BASE_PETS = [
    // N 萌宠 (3)
    {
      id: 'dino', name: '小恐龙', emoji: '🦕', rarity: 'N',
      images: [
        './assets/pets/Lv1_baby_dino_plush.png',
        './assets/pets/Lv2_baby_dino_plush.png',
        './assets/pets/Lv3_baby_dino_plush_v2.png',
        './assets/pets/Lv4_baby_dino_plush.png'
      ],
      color: '#34C785', accent: '#38BDF8', bgTint: '#ECFDF5',
      stageTitles: ['翡翠恐龙蛋', '呆萌小恐龙', '星辰披风恐龙', '水晶翼龙王'],
      quotes: ['吼呜～今天也要元气满满哦！', '每吃一颗小草莓，我就更有力量长大啦！', '刷牙、看书、收玩具，我们一起闯关！']
    },
    {
      id: 'shiba', name: '小柴犬', emoji: '🐕', rarity: 'N',
      images: [
        './assets/pets/Lv1_shiba_egg.png',
        './assets/pets/Lv2_shiba_plush.png',
        './assets/pets/Lv3_shiba_growth_v2.png',
        './assets/pets/Lv4_shiba_ultimate.png'
      ],
      color: '#F59E0B', accent: '#F97316', bgTint: '#FFF7ED',
      stageTitles: ['暖暖柴犬蛋', '奶凶小柴柴', '星徽披风柴犬', '圣翼金柴守护神'],
      quotes: ['汪呜！摸摸头，开心转圈圈～', '摇摇尾巴，好习惯让我们一起变强！', '和宝贝一起比赛，绝对不认输！']
    },
    {
      id: 'bunny', name: '草莓垂耳兔', emoji: '🐰', rarity: 'N',
      images: [
        './assets/pets/Lv1_bunny_egg.png',
        './assets/pets/Lv2_bunny_plush.png',
        './assets/pets/Lv3_bunny_growth_v2.png',
        './assets/pets/Lv4_bunny_ultimate.png'
      ],
      color: '#FB7185', accent: '#F43F5E', bgTint: '#FFF1F2',
      stageTitles: ['草莓棉花糖蛋', '垂耳小奶兔', '草莓篮兔宝', '月宫玉兔仙子'],
      quotes: ['蹦蹦跳跳！今天也要像小兔子一样勤快哦～', '草莓味的星星最甜啦，再攒一颗吧！', '乖乖吃饭睡觉，长出软绵绵的大耳朵～']
    },

    // R 奇趣 (3)
    {
      id: 'cat', name: '布偶猫', emoji: '🐱', rarity: 'R',
      images: [
        './assets/pets/Lv1_cat_ragdoll_plush.png',
        './assets/pets/Lv2_cat_ragdoll_plush.png',
        './assets/pets/Lv3_cat_ragdoll_plush_v2.png',
        './assets/pets/Lv4_cat_ragdoll_plush.png'
      ],
      color: '#A78BFA', accent: '#F472B6', bgTint: '#F5F3FF',
      stageTitles: ['梦幻猫咪蛋', '软萌小奶猫', '蝴蝶结优雅猫', '月光星辰猫'],
      quotes: ['喵呜～蹭蹭你，今天表现真棒！', '呼噜呼噜，攒够星星换心愿去喽～', '干净整洁的小朋友最讨喵喜欢啦！']
    },
    {
      id: 'panda', name: '功夫熊猫', emoji: '🐼', rarity: 'R',
      images: [
        './assets/pets/Lv1_panda_plush.png',
        './assets/pets/Lv2_panda_plush.png',
        './assets/pets/Lv3_panda_plush_v2.png',
        './assets/pets/Lv4_panda_plush.png'
      ],
      color: '#10B981', accent: '#34D399', bgTint: '#ECFDF5',
      stageTitles: ['翠竹功夫蛋', '团子小熊猫', '竹林小侠客', '太极熊猫大侠'],
      quotes: ['嘿哈！吃饱睡好，练就自律神功！', '抱抱翠竹，稳稳当当攒星星！', '按时睡觉的小朋友，精神最足啦！']
    },
    {
      id: 'penguin', name: '极地企鹅', emoji: '🐧', rarity: 'R',
      images: [
        './assets/pets/Lv1_penguin_plush.png',
        './assets/pets/Lv2_penguin_plush.png',
        './assets/pets/Lv3_penguin_plush_v2.png',
        './assets/pets/Lv4_penguin_plush.png'
      ],
      color: '#0EA5E9', accent: '#38BDF8', bgTint: '#EFF8FF',
      stageTitles: ['冰晶企鹅蛋', '圆滚滚企鹅仔', '冲浪小企鹅', '极地探险队长'],
      quotes: ['嘎嘎～摇摇摆摆来给你点赞啦！', '小小企鹅不怕难，每天进步一点点！', '准备向终极完全体起飞啦！']
    },

    // SR 梦幻 (3)
    {
      id: 'mermaid', name: '海洋人鱼', emoji: '🧜‍♀️', rarity: 'SR',
      images: [
        './assets/pets/Lv1_mermaid_plush.png',
        './assets/pets/Lv2_mermaid_plush.png',
        './assets/pets/Lv3_mermaid_plush_v2.png',
        './assets/pets/Lv4_mermaid_plush.png'
      ],
      color: '#EC4899', accent: '#38BDF8', bgTint: '#FDF2F8',
      stageTitles: ['深海珍珠蛋', '泡泡小人鱼', '珊瑚公主人鱼', '海洋星辰女神'],
      quotes: ['叮咚～带着深海珍珠的光芒为你加油！', '温柔又勇敢的小宝贝最闪耀！', '收集更多小星星，解锁梦幻终极形态！']
    },
    {
      id: 'unicorn', name: '彩虹独角兽', emoji: '🦄', rarity: 'SR',
      images: [
        './assets/pets/Lv1_unicorn_plush.png',
        './assets/pets/Lv2_unicorn_plush.png',
        './assets/pets/Lv3_unicorn_plush_v2.png',
        './assets/pets/Lv4_unicorn_plush.png'
      ],
      color: '#F472B6', accent: '#A855F7', bgTint: '#FAF5FF',
      stageTitles: ['彩虹魔法蛋', '云朵小角兽', '飞翼独角兽', '极光神圣独角兽'],
      quotes: ['哒哒～彩虹魔法正在为你加油！', '每一颗星星都会变成神奇的魔力哦！', '勇敢和善良是最厉害的魔法！']
    },
    {
      id: 'pegasus', name: '星光飞马', emoji: '🪽', rarity: 'SR',
      images: [
        './assets/pets/Lv1_pegasus_plush.png',
        './assets/pets/Lv2_pegasus_plush.png',
        './assets/pets/Lv3_pegasus_plush_v2.png',
        './assets/pets/Lv4_pegasus_plush.png'
      ],
      color: '#6366F1', accent: '#38BDF8', bgTint: '#EEF2FF',
      stageTitles: ['星辰云纹蛋', '银翼小飞马', '踏云追风马', '苍穹天马骑士'],
      quotes: ['呼——展开星光双翼，带你飞越所有小挑战！', '动作敏捷不拖拉，任务完成得又快又好！', '向着天空奔跑吧！']
    },

    // SSR 神兽 (3)
    {
      id: 'azure_dragon', name: '东方青龙', emoji: '🐲', rarity: 'SSR',
      images: [
        './assets/pets/Lv1_azure_dragon_SSR_plush.png',
        './assets/pets/Lv2_azure_dragon_SSR_plush.png',
        './assets/pets/Lv3_azure_dragon_SSR_plush_v2.png',
        './assets/pets/Lv4_azure_dragon_SSR_plush.png'
      ],
      color: '#10B981', accent: '#F59E0B', bgTint: '#ECFDF5',
      stageTitles: ['苍穹青龙神蛋', '奶萌小青龙', '腾云青龙君', '东方苍龙圣尊'],
      quotes: ['昂呜！SSR 东方青龙前来守护你！', '坚持每天进步，神兽也要惊艳全场！', '祥瑞降临，祝宝贝健康快乐成长！']
    },
    {
      id: 'white_tiger', name: '白虎圣兽', emoji: '🐅', rarity: 'SSR',
      images: [
        './assets/pets/Lv1_white_tiger_SSR_plush.png',
        './assets/pets/Lv2_white_tiger_SSR_plush.png',
        './assets/pets/Lv3_white_tiger_SSR_plush_v2.png',
        './assets/pets/Lv4_white_tiger_SSR_plush.png'
      ],
      color: '#0284C7', accent: '#F59E0B', bgTint: '#F0F9FF',
      stageTitles: ['圣洁白虎神蛋', '软萌小白虎', '踏雪神虎仔', '西方白虎战神'],
      quotes: ['吼呜！帅气又温柔的白虎圣兽报到！', '自律勇敢的小宝贝，配得上 SSR 神兽！', '在 PK 赛里展现真正的实力吧！']
    },
    {
      id: 'nine_tail_fox', name: '九尾灵狐', emoji: '🦊', rarity: 'SSR',
      images: [
        './assets/pets/Lv1_nine_tail_fox_SSR_plush.png',
        './assets/pets/Lv2_nine_tail_fox_SSR_plush.png',
        './assets/pets/Lv3_nine_tail_fox_SSR_plush_v2.png',
        './assets/pets/Lv4_nine_tail_fox_SSR_plush.png'
      ],
      color: '#EC4899', accent: '#F59E0B', bgTint: '#FDF2F8',
      stageTitles: ['仙灵九尾神蛋', '粉雪小灵狐', '流光多尾狐', '青丘九尾仙尊'],
      quotes: ['呀～九条毛茸茸的尾巴为你送上满满福气！', '聪明伶俐又乖巧，简直是完美小主人！', '快喂我吃小零食，一起闪耀进化吧！']
    }
  ];

  var customPetsList = [];
  var PET_MAP = {};

  function rebuildMap() {
    PET_MAP = {};
    var all = BASE_PETS.concat(customPetsList);
    for (var i = 0; i < all.length; i++) {
      PET_MAP[all[i].id] = all[i];
    }
  }
  rebuildMap();

  function setCustomPets(list) {
    customPetsList = Array.isArray(list) ? list : [];
    rebuildMap();
  }

  function listPets() {
    return BASE_PETS.concat(customPetsList);
  }

  function getPet(petId) {
    return PET_MAP[petId] || BASE_PETS[0];
  }

  function getStageInfo(exp) {
    var val = Math.max(0, Number(exp) || 0);
    var stage = STAGES[0];
    for (var i = STAGES.length - 1; i >= 0; i--) {
      if (val >= STAGES[i].minExp) {
        stage = STAGES[i];
        break;
      }
    }
    var progressPercent = 100;
    var expToNext = 0;
    if (stage.nextExp !== null) {
      var span = stage.nextExp - stage.minExp;
      var gained = val - stage.minExp;
      progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
      expToNext = Math.max(0, stage.nextExp - val);
    }
    return {
      stageIndex: stage.index,
      stageName: stage.name,
      minExp: stage.minExp,
      nextThreshold: stage.nextExp,
      progressPercent: progressPercent,
      expToNext: expToNext
    };
  }

  function escAttr(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function resolveStageImage(petId, stageIndex) {
    var pet = getPet(petId);
    var stage = Math.min(3, Math.max(0, Number(stageIndex) || 0));
    var ImgDB = PetApp.ImgDB;
    var lvKey = pet.id + '_lv' + (stage + 1);
    if (ImgDB) {
      var customExact = ImgDB.get(lvKey);
      if (customExact) return customExact;
    }
    if (Array.isArray(pet.images) && pet.images[stage]) {
      return pet.images[stage];
    }
    if (ImgDB && stage > 0) {
      var shared = ImgDB.get(pet.id);
      if (shared) return shared;
    }
    return stage > 0 ? (pet.image || '') : '';
  }

  function hasAnyArt(petId) {
    var pet = getPet(petId);
    if (Array.isArray(pet.images) && pet.images.length > 0) return true;
    if (pet.image) return true;
    var ImgDB = PetApp.ImgDB;
    if (!ImgDB) return false;
    if (ImgDB.get(pet.id)) return true;
    for (var i = 1; i <= 4; i++) {
      if (ImgDB.get(pet.id + '_lv' + i)) return true;
    }
    return false;
  }

  function renderEggCrackOverlay(crackLevel) {
    if (!crackLevel || crackLevel <= 0) return '';
    var lines = '<path d="M92 84 L110 106 L100 124 L120 144" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
    if (crackLevel >= 2) {
      lines += '<path d="M142 78 L124 104 L138 122 L114 150" fill="none" stroke="#FDE047" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    return (
      '<svg class="egg-crack-overlay" viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg">' +
        lines +
      '</svg>'
    );
  }

  function renderMysteryEggOrb(pet, crackLevel) {
    var uid = pet.id + '_' + (++svgSeq);
    var r = RARITIES[pet.rarity] || RARITIES.N;
    var cracks = '';
    if (crackLevel >= 1) {
      cracks += '<path d="M96 98 L112 114 L104 128 L122 142" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>';
    }
    if (crackLevel >= 2) {
      cracks += '<path d="M144 92 L128 112 L140 126 L118 148" fill="none" stroke="#FFE066" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>';
    }

    return (
      '<svg class="egg-orb-svg" viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
        '<radialGradient id="eggShell_' + uid + '" cx="36%" cy="30%" r="70%">' +
          '<stop offset="0%" stop-color="#FFFFFF"/>' +
          '<stop offset="35%" stop-color="' + pet.bgTint + '"/>' +
          '<stop offset="78%" stop-color="' + pet.color + '"/>' +
          '<stop offset="100%" stop-color="' + pet.accent + '"/>' +
        '</radialGradient>' +
        '<radialGradient id="eggHalo_' + uid + '" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="' + pet.color + '" stop-opacity="0.34"/>' +
          '<stop offset="100%" stop-color="' + pet.color + '" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<filter id="eggDrop_' + uid + '" x="-20%" y="-20%" width="140%" height="140%">' +
          '<feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="' + pet.color + '" flood-opacity="0.28"/>' +
        '</filter>' +
      '</defs>' +
      '<circle cx="110" cy="112" r="94" fill="url(#eggHalo_' + uid + ')"/>' +
      '<ellipse cx="110" cy="192" rx="46" ry="9" fill="#0F172A" opacity="0.1"/>' +
      '<g filter="url(#eggDrop_' + uid + ')">' +
        '<path d="M110 34 C150 34 170 98 164 142 C158 176 138 190 110 190 C82 190 62 176 56 142 C50 98 70 34 110 34 Z" fill="url(#eggShell_' + uid + ')" stroke="#FFFFFF" stroke-width="3"/>' +
        '<ellipse cx="88" cy="76" rx="14" ry="26" transform="rotate(-18 88 76)" fill="#FFFFFF" opacity="0.48"/>' +
        '<circle cx="136" cy="128" r="10" fill="#FFFFFF" opacity="0.22"/>' +
        '<circle cx="84" cy="144" r="6" fill="#FFFFFF" opacity="0.24"/>' +
        cracks +
      '</g>' +
      '<text x="110" y="128" text-anchor="middle" font-size="34" opacity="0.22">' + pet.emoji + '</text>' +
      '<rect x="85" y="196" width="50" height="18" rx="9" fill="' + r.bg + '" stroke="' + r.border + '" stroke-width="1.2"/>' +
      '<text x="110" y="209" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + r.color + '">' + r.code + ' 神秘蛋</text>' +
      '</svg>'
    );
  }

  function renderStudioPlaceholder(pet, stageIndex) {
    var r = RARITIES[pet.rarity] || RARITIES.N;
    var stageLabel = STAGES[stageIndex] ? STAGES[stageIndex].name : '立绘槽';
    return (
      '<div class="pet-showcase stage-' + stageIndex + ' rarity-' + escAttr(pet.rarity) + '" style="--pet-color:' + escAttr(pet.color) + ';--pet-accent:' + escAttr(pet.accent) + ';">' +
        '<div class="pet-halo-ring"></div>' +
        '<div class="pet-placeholder-card" style="background:radial-gradient(circle at 35% 30%, #FFFFFF 0%, ' + escAttr(pet.bgTint) + ' 100%);">' +
          '<div class="placeholder-emoji">' + escAttr(pet.emoji) + '</div>' +
          '<div class="placeholder-hint" style="color:' + escAttr(r.color) + ';">待上传 Lv.' + (stageIndex + 1) + ' 精绘</div>' +
          '<div class="placeholder-sub">' + escAttr(stageLabel) + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderPetVisual(petId, stageIndex, opts) {
    var pet = getPet(petId);
    var stage = Math.min(3, Math.max(0, Number(stageIndex) || 0));
    var options = opts || {};
    var crackLevel = Number(options.crackLevel) || 0;
    var imgSrc = resolveStageImage(pet.id, stage);

    if (imgSrc) {
      return (
        '<div class="pet-showcase stage-' + stage + ' rarity-' + escAttr(pet.rarity) + (crackLevel > 0 ? ' egg-crack-' + crackLevel : '') + '" style="--pet-color:' + escAttr(pet.color) + ';--pet-accent:' + escAttr(pet.accent) + ';">' +
          '<div class="pet-halo-ring"></div>' +
          '<div class="pet-frame">' +
            '<img class="pet-hero-img" src="' + escAttr(imgSrc) + '" alt="' + escAttr(pet.name) + '" />' +
            (stage === 0 ? renderEggCrackOverlay(crackLevel) : '') +
          '</div>' +
          (stage === 3 ? '<span class="hero-sparkle hs-1">✦</span><span class="hero-sparkle hs-2">✦</span>' : '') +
        '</div>'
      );
    }

    if (stage === 0) {
      return (
        '<div class="pet-showcase stage-0 rarity-' + escAttr(pet.rarity) + (crackLevel > 0 ? ' egg-crack-' + crackLevel : '') + '" style="--pet-color:' + escAttr(pet.color) + ';--pet-accent:' + escAttr(pet.accent) + ';">' +
          renderMysteryEggOrb(pet, crackLevel) +
        '</div>'
      );
    }

    return renderStudioPlaceholder(pet, stage);
  }

  function renderPetThumb(petId, stageIndex) {
    var pet = getPet(petId);
    var stage = typeof stageIndex === 'number' ? stageIndex : 1;
    var imgSrc = resolveStageImage(pet.id, stage) || resolveStageImage(pet.id, 1) || pet.image;
    if (imgSrc) {
      return '<img class="thumb-img" src="' + escAttr(imgSrc) + '" alt="' + escAttr(pet.name) + '" />';
    }
    return (
      '<div class="thumb-placeholder" style="background:' + escAttr(pet.bgTint) + ';">' +
        '<span>' + escAttr(pet.emoji) + '</span>' +
      '</div>'
    );
  }

  PetApp.Pets = {
    STAGES: STAGES,
    RARITIES: RARITIES,
    setCustomPets: setCustomPets,
    list: listPets,
    get: getPet,
    getRarity: function (code) {
      return RARITIES[code] || RARITIES.N;
    },
    getStageInfo: getStageInfo,
    resolveStageImage: resolveStageImage,
    hasAnyArt: hasAnyArt,
    renderPetVisual: renderPetVisual,
    renderPetThumb: renderPetThumb
  };
})(window);
