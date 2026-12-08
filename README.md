# Noël · 3D Christmas Tree

Vue 3 + Vite + Three.js 构建的纯前端圣诞树页面。

## 运行

```bash
npm install
npm run dev
```

打开终端提示的本地地址即可预览。生产构建：

```bash
npm run build
npm run preview
```

## 功能

- 由发光粒子、光圈和螺旋灯带构成的 3D 圣诞树，整棵树围绕 Y 轴持续旋转。
- 通过底部滑块实时调节树体转速，最低可完全静止。
- 使用 `挂件.jpg` 制作的 8 张照片卡片悬挂在树体周围；每张卡片可独立自转，支持一键暂停，并可通过滑块调节自转速度。
- 背景音乐提供两种可随时切换的版本：
  - **乐器版**：使用 Web Audio API 实时合成 Jingle Bells 旋律，无需外部音频文件。
  - **人声版**：播放 `Jingle Bells (Album Version) - Children's Christmas Favorites.mp3`。
  - 默认选择人声版并尝试自动播放；若浏览器拦截有声自动播放，首次点击页面后会自动开始，也可用右上角按钮手动开启/关闭。
- 鼠标悬停/移动时，会在指针附近随机浮现「那个那个」「噻」「喔」「额」，并伴随淡出与下落动画。
- 自适应桌面与移动端布局，附带飘雪、星空、金色星光与景深氛围。
