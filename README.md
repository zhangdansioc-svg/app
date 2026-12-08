# 家宠积分 (Family Pet Points)

专为 **3–9 岁家庭带娃场景** 定制的零付费墙、零广告、支持 iPhone / iPad 全屏安装的 PWA 萌宠积分激励应用。

## 核心特点
- **精绘立绘工坊（4 阶段独立上传）**：彻底告别简陋贴纸，支持为每只宠物的 **Lv.1 神秘蛋 / Lv.2 破壳幼崽 / Lv.3 进阶成长 / Lv.4 终极完全体** 分别上传你的 3D / 二次元高清精绘立绘（IndexedDB 大容量存储），支持导出/导入立绘素材包并在图鉴中无限新增自定义宠物。
- **仪式感游戏动效**：支持 **3 次敲蛋破壳**、**抛物线飞草莓喂食（🍓）**、**神秘盲盒抽宠（🎰）** 与全屏 Canvas 彩带礼花特效。
- **🏆 爸爸 vs 宝贝 PK 赛**：爸爸和小宝贝各自领养宠物同台竞赛，支持爸爸榜样习惯与一键切换视角。
- **儿童模式 + 家长 PIN 锁**：默认家长 PIN 码为 `1234`。一键切换「儿童模式」后可放心把手机/iPad 交给孩子自己互动、敲蛋、喂零食或申请心愿，所有加减分与审批均需家长确认。
- **星星与经验分离**：兑换心愿只会消耗「可用星星」，**绝不会让已经长大的宠物降级**。
- **儿童模式 + 家长 PIN 锁**：默认家长 PIN 码为 `1234`。一键切换「儿童模式」后可放心把手机/iPad 交给孩子自己看宠物、打卡申请或申请心愿，所有加减分与审批均需家长确认。
- **多孩管理与一键撤回**：支持同时管理多名宝贝的独立宠物和积分，家长打分支持即时撤回。
- **免费云端多设备同步**：支持纯本地离线使用，也内置免费的 **Supabase** 家庭房间同步。

---

## 一、 本地直接打开体验
无需安装 Node 或 Python，直接在文件管理器中**双击 `index.html`** 即可在浏览器中完整体验全部功能。

---

## 二、 3 分钟免费部署到 iPhone / iPad（像原生 App 一样使用）
1. 将本文件夹上传到一个免费的 GitHub 仓库（或拖入 **Cloudflare Pages** / **Vercel**）。
2. 如果使用 **GitHub Pages**：打开仓库 `Settings` → `Pages` → Source 选择 `Deploy from a branch`（`main` 分支 `/ (root)`）并保存，1 分钟后即可获得专属 HTTPS 网址。
3. 在 iPhone 或 iPad 的 **Safari 浏览器** 打开这个 HTTPS 网址，点击底部分享按钮 `⬆️` → **「添加到主屏幕」**，桌面就会出现独立图标，打开后全屏无浏览器地址栏，体验与原生 App 一致。

---

## 三、 5 分钟开启多设备免费云同步（爸妈手机 + iPad 实时同步）
1. 前往 [Supabase](https://supabase.com) 免费注册并创建一个 Project（免费额度对家庭使用绰绰有余）。
2. 在 Supabase 左侧打开 **SQL Editor**，运行以下建表语句（也可在 App 内的「配置同步」弹窗里一键复制）：
   ```sql
   create table if not exists public.family_rooms (
     room_code text primary key,
     data jsonb not null,
     updated_at bigint not null
   );

   alter table public.family_rooms enable row level security;

   create policy "Allow anon read write" on public.family_rooms
     for all using (true) with check (true);
   ```
3. 在 Supabase 的 `Project Settings` → `API` 中复制 **Project URL** 和 **anon public key**。
4. 在爸爸、妈妈的 iPhone 和孩子的 iPad 上打开「家宠积分」→「记录」→「配置同步」，填入相同的 URL、Key 和一个自定义的**家庭房间码**（例如 `tang-family-2026`），点击「保存并立即同步」即可。

---

## 四、 备份与安全提示
- 建议首次进入后，在「记录」页修改默认家长 PIN 码（默认 `1234`）。
- 即使不配置云同步，也可以随时在「记录」页点击「导出」保存 `.json` 备份文件。
