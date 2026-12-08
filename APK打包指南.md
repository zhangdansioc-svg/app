# 家宠积分 · 安卓 APK 云端免费打包指南

你的项目已经升级为 **Capacitor 6 + GitHub Actions** 自动编译工程。  
**电脑上不需要安装 Node.js、Java 或 Android Studio**，只需把文件夹上传到 GitHub，云端会自动把全部代码与 48 张宠物精绘立绘编译为一个现成的 `.apk` 安装包。

---

## 第一步：把项目上传到 GitHub（推荐用 GitHub Desktop）

> ⚠️ **重要提醒**：`assets/pets/` 下有 48 张高清图片，且自动打包脚本位于隐藏文件夹 `.github/workflows/` 中。  
> **强烈推荐使用免费的 GitHub Desktop**（桌面客户端），一次点击即可把隐藏文件夹和全部图片完整传上去；如果直接用浏览器网页拖拽上传，Windows 默认容易漏掉 `.github` 文件夹。

1. 下载并安装 [GitHub Desktop](https://desktop.github.com/)，登录你的 GitHub 账号（没有的话免费注册一个）。
2. 在 GitHub Desktop 菜单选择 **File → Add local repository...**，选择本文件夹：  
   `c:\Users\TangTang\Desktop\app`
   - 如果提示不是 Git 仓库，点蓝色文字 **create a repository** 创建即可（直接点 **Create Repository**）。
3. 左下角填写任意提交说明（例如 `init apk build`），点击 **Commit to main**。
4. 点击右上角 **Publish repository**，可勾选 **Keep this code private**（私有仓库，一样免费运行 GitHub Actions），再点 **Publish Repository** 上传完成！

> 如果你坚持用**网页端上传**：上传后请务必点进仓库里的 `.github/workflows/` 目录，确认能看到 `build-android-apk.yml` 文件；如果没看到，可以在 GitHub 网页点 **Add file → Create new file**，路径填 `.github/workflows/build-android-apk.yml`，把本项目中同名文件的内容复制粘贴保存。

---

## 第二步：在 GitHub Actions 查看与触发编译

1. 打开你在 GitHub 上的仓库页面，点击顶部菜单栏的 **Actions**。
2. 你会看到一条正在运行的工作流：**Build Android APK**（首次上传到 `main` / `master` 分支时会自动启动；如果没有自动跑，点左侧 **Build Android APK**，再点右侧 **Run workflow** 手动触发一次）。
3. 等待约 **3～5 分钟**，左侧圆点变成绿色对勾 **✅** 即代表编译成功。

---

## 第三步：下载 APK 并安装到安卓手机

1. 点进刚才变绿的 **Build Android APK** 任务详情页。
2. 向下滚动到底部的 **Artifacts** 区域，点击下载 **`JiaChongJiFen-Android-APK`**（下载下来是一个 `.zip` 压缩包）。
3. 解压 `.zip`，里面就是安卓安装包：**`JiaChongJiFen-Android.apk`**。
4. 把 `JiaChongJiFen-Android.apk` 通过微信文件传输助手 / QQ / 数据线发到安卓手机上点击安装：
   - 若系统提示「禁止安装未知来源应用」或「风险提示」，按手机提示允许本应用/浏览器安装未知来源应用即可（华为/小米/OPPO/vivo 可在安全提示中选择“继续安装”或暂时关闭纯净模式）。
   - 该 `.apk` 已附带标准调试签名，**永久有效，不会过期**，家里所有安卓手机和平板都能直接安装使用。

---

## 其他使用方式依然 100% 保留

- **电脑本地预览**：直接双击根目录的 `index.html` 即可在浏览器运行，不依赖编译流程。
- **网页版 / 苹果 iPhone（PWA）**：把本仓库开启 **GitHub Pages**，iPhone 用 Safari 打开网址点击「分享 → 添加到主屏幕」即可永久使用。
- **全家多设备同步**：安卓端、电脑端、iPhone 端只需在「我的 → 多设备云同步」里填写同一套免费的 Supabase 地址和家庭口令，就能实时共享和同步进度。
