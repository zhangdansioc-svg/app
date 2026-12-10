# 家宠积分 2.0 · 安卓 APK 云端免费打包指南

你的项目已经升级为 **「家宠积分 2.0」**（含满级毕业证书、全家总览、一键批量打卡、萌宠专注计时器、心愿幸运大转盘、12 枚成就勋章墙、月度打卡日历、6 套舞台场景皮肤、真机触感震动），并继续使用 **Capacitor 6 + GitHub Actions** 全自动云端打包。  
**电脑上不需要安装 Node.js、Java 或 Android Studio**。

---

## 第一步：把最新代码推送到 GitHub（用 GitHub Desktop）

1. 打开你电脑上的 **GitHub Desktop**，当前仓库 `app` 左侧会自动列出本次 2.0 升级的所有改动文件。
2. 左下角填个备注（例如 `upgrade to v2.0`），点击蓝色按钮 **Commit to main**。
3. 点击右上角 **Push origin** 上传到 GitHub！

---

## 第二步：等待云端编译完成并下载 APK

1. 在 GitHub Desktop 点击 **View on GitHub**，打开网页后点顶部的 **`Actions`**。
2. 等待 **`Build Android APK`** 变成绿色对勾 ✅（约 3 分钟）。
3. 点进这条记录，滑到最底部 **Artifacts**，下载 **`JiaChongJiFen-Android-APK`**，解压出 **`JiaChongJiFen-Android.apk`** 发到手机安装。

---

## 第三步（强烈推荐，只需配置一次）：开启「固定签名」，以后升级覆盖安装不丢数据！

> 为什么建议配置？  
> 默认情况下使用的是调试签名（Debug APK）。如果换了账号/不同工作流签名或要发布正式版，手机可能要求先卸载旧版；**配置固定签名后，以后你每次改代码推送，编出的都是同一套正式签名的 Release APK，在安卓手机上直接覆盖安装升级，宝宝的星星、图鉴、毕业证书 100% 保留！**

*(前提：仅建议在 **Private 私有仓库** 中执行以下操作)*

1. 打开 GitHub 仓库的 **`Actions`**，点击左侧 **`Generate Android Signing Key`** → 点击右侧 **`Run workflow`** → 点绿色 **`Run workflow`**。
2. 等约 20 秒变绿 ✅，点进去下载底部的 **`android-signing-key-setup`** 压缩包，解压打开 **`signing-secrets-to-copy.txt`**。
3. 打开 GitHub 仓库顶部的 **`Settings`** → 左侧 **`Secrets and variables`** → **`Actions`** → 点右上角 **`New repository secret`**，把文本里给出的 4 个名字和对应值依次保存进去：
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
4. 保存好后，回到刚才 `Generate Android Signing Key` 的运行记录页面，把底部的 `android-signing-key-setup` 垃圾桶图标点一下删掉即可。
5. 此后每次运行 **`Build Android APK`** 都会自动识别你的固定签名，输出正式版 Release APK！

---

## 温馨提示

- **全家多设备云同步**：在 App 底部「⚙️ 我的 → 多设备云同步」配置好免费的 Supabase 地址与同一个家庭房间码，哪怕换手机或重装，数据也能一键拉回。
- **电脑与苹果端**：双击 `index.html` 或开启 GitHub Pages 供 iPhone「添加到主屏幕」依然完全兼容 2.0 全部功能。
