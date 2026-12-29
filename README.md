[![臭猫小助手 · 从视频提取 MP3，按节目顺序放音乐](docs/banner.png)](https://cozy-cannoli-9432e5.netlify.app/)

<p align="center">
  <strong><a href="https://cozy-cannoli-9432e5.netlify.app/">打开臭猫小助手</a></strong>
  &nbsp; · &nbsp; <a href="#从手机到舞台">使用指南</a>
  &nbsp; · &nbsp; <a href="#换到-ipad-演出">备份与恢复</a>
  &nbsp; · &nbsp; <a href="#本地开发">本地开发</a>
  &nbsp; · &nbsp; <a href="https://github.com/cblks/choumao-helper/issues">反馈问题</a>
</p>

# 臭猫小助手

<a href="https://cozy-cannoli-9432e5.netlify.app/"><img align="right" width="138" src="docs/qr.png" alt="扫码打开臭猫小助手"></a>

**一份可以边收音乐、边排顺序的节目单。**

班级汇演前，家长发来的有视频、有音频，还有几个节目连配乐都没定。先把节目名按演出顺序排好，收到哪首就补到哪一行。临时加节目，也不用重新排整张单子。

用手机扫码或点上方链接就能开始。无需注册，视频和音乐在设备上处理。推荐使用 iPhone 或 iPad 的 Safari 浏览器。

<br clear="right">

## 从手机到舞台

### 01　把视频里的声音存下来

将视频存到「照片」或「文件」，打开 **视频转音频**，点 **选择视频**。轻点默认名称「臭猫」就能改名，再点 **转换为 MP3**。

转换完成后可以试听，点 **保存或分享** 存到「文件」，也可以直接 **加入节目音乐单**。如果只想排节目，在音乐单里直接导入视频就能自动提取声音。

### 02　先排节目，音乐慢慢补

在 **节目音乐单** 顶部点名称，给不同场次分别建单。比如，舞蹈和谢幕的音乐先到了，情景剧还在排练。

| 顺序 | 节目 | 现在可以做什么 |
| :---: | --- | --- |
| 01 | 开场舞 | 点「导入音乐或视频」，可一次多选 |
| 02 | 森林里的早晨 | 点「先占位」填节目名，收到文件后点「补音乐」 |
| 03 | 谢幕 | 如果要加一个节目，点本行「···」→「在前面插入节目」 |

按住左侧六个点就能拖动排序。节目多时，点该行的 **··· → 移动到指定位置**，编号会自动更新。

### 03　每个节目提前选好播放模式

点节目名下方的模式即可设置，空位也能先选。点底部播放器的模式只会修改当前节目。

| 节目 | 提前设置 | 现场怎么放 |
| --- | --- | --- |
| 开场舞 | 播完停止 | 等主持人报幕结束，点「下一首」开播 |
| 亲子游戏 | 单曲循环 | 游戏进行多久就循环多久，结束时点「下一首」 |
| 转场音乐 | 顺序播放 | 播完自动接到下一个有音乐的节目，接着按新节目的设置播放 |

**底部「下一首」会跳过空位，直接开播**，即使上一首已暂停或已结束。最后一首顺序播放结束后会停止。调序、替换或补音乐都保留原节目的模式。旧节目沿用之前的全局设置，新增节目默认播完停止。

> [!TIP]
> 演出前用现场设备连好音箱，断网试播一次。演出时保持页面在前台，留意自动锁屏、通知和电量。

## 换到 iPad 演出

1. **在 iPhone 上备份**　点节目单名称旁的 **··· → 备份节目单和音乐**，保存 ZIP。每次备份的是当前这一份节目单。
2. **把 ZIP 传过去**　用隔空投送或 iCloud 云盘传到 iPad，保留原文件，无需解压。
3. **在 iPad 上恢复**　打开小助手，点 **节目音乐单 → ··· → 从备份恢复**，选择 ZIP。恢复会新建一份节目单，保留音乐、节目名、顺序、空位和每个节目的播放模式。建议两台设备都先联网更新到最新版。

> [!IMPORTANT]
> 节目单保存在当前设备的浏览器或主屏幕应用里，不会自动跨设备同步。微信、Safari 和主屏幕应用的数据可能彼此独立。切换入口、清理网站数据或卸载前，请先备份。ZIP 含有实际音频，请妥善保管。

## 给小助手点个赞

点右上角的爱心即可支持项目，无需登录。数字是累计赞数，同一浏览器只计一次。换设备、换浏览器或清除网站数据后可能重复计数，赞数仅供参考。

打开页面时会读取公共总数，点爱心后才会发送一个随机编号。服务端保存该编号的摘要来去重，不接收节目单和音视频。离线时可以查看上次读到的总数，联网后才能点赞。

## 常见问题

<details>
<summary><b>怎样放到 iPhone 或 iPad 主屏幕？没有网络也能用吗？</b></summary>

用 Safari 打开 [网站](https://cozy-cannoli-9432e5.netlify.app/)，点「分享」→「添加到主屏幕」。如果有「作为 Web App 打开」，请开启。第一次从桌面图标启动时保持联网，等页面下方显示「已可离线使用」。以后固定从这个图标打开。系统清掉缓存后需要重新联网加载。

</details>

<details>
<summary><b>微信里打开链接，或分享菜单没有微信怎么办？</b></summary>

从微信右上角「···」选择在浏览器中打开，或将网址复制到 Safari。分享菜单里找不到微信时，先把 MP3 存到「文件」，再回到微信聊天点「＋」→「文件」发送。

</details>

<details>
<summary><b>哪些文件能用？为什么长视频可能转换失败？</b></summary>

视频建议使用 MP4、MOV 或 M4V，节目音乐建议使用 MP3 或 M4A。能否解码还取决于设备和文件内部的音频编码。转换时需要把声音解码到内存，长视频可以先剪出需要的片段。请确认视频有音轨，并保持页面在前台。

</details>

## 本地开发

准备 **Node.js 22.12 或更高版本** 和 npm。音频转换、节目单和备份都在浏览器完成。可选的点赞统计使用 Netlify Functions 和 Blobs，本地预览无需配置密钥。

```sh
git clone https://github.com/cblks/choumao-helper.git
cd choumao-helper
npm ci
npm start
```

打开 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)。`npm start` 会先构建，再启动本机预览。改动源码后重新运行，刷新页面即可。若仍显示旧版本，关闭旧标签页后再打开。

| 命令 | 用途 |
| --- | --- |
| `npm test` | 用静音 MP3 和模拟 IndexedDB 验证备份、恢复、存储和冲突处理，并验证点赞去重 |
| `npm run build` | 生成可部署的 `dist/` 目录，包含离线缓存清单与第三方许可 |
| `npm run format` | 使用 Prettier 格式化前端代码、构建脚本和测试 |

### 代码地图

| 路径 | 职责 |
| --- | --- |
| [public/](public/) | 页面、样式、图标、插画与 PWA 清单 |
| [src/app.js](src/app.js) | 视频选择、改名、试听、保存与分享 |
| [src/convert.js](src/convert.js) · [audio-worker.js](src/audio-worker.js) | 提取音轨、Web Audio 解码、分块编码为 MP3 |
| [src/shows.js](src/shows.js) · [playback.js](src/playback.js) | 节目单编辑、拖动排序、批量导入和播放控制 |
| [src/library.js](src/library.js) · [backup.js](src/backup.js) | IndexedDB 事务、ZIP 导出与恢复 |
| [src/offline.js](src/offline.js) · [scripts/](scripts/) | Service Worker、版本化缓存、构建与本机预览 |
| [src/likes.js](src/likes.js) · [server/likes.mjs](server/likes.mjs) | 爱心按钮与匿名计数，写入冲突时读取最新版本重试 |

### 部署自己的站点

执行 `npm ci` 和 `npm run build`，将 **`dist/` 里的文件** 发布到支持 HTTPS 的静态托管服务。使用 Netlify 时，构建命令填 `npm run build`，发布目录填 `dist`。不要直接双击 HTML 文件，离线缓存需要 HTTPS 或本机开发环境。

如果需要公共点赞统计，在 Netlify 上从仓库构建，或用 Netlify CLI 部署，保留 [netlify.toml](netlify.toml) 以及 `netlify/functions/`。只上传静态目录时没有计数接口，收到 404 后爱心会隐藏。线上计数存放在站点级的 `choumao-likes-v1` 中，后续部署沿用。本地 `npm start` 的计数文件位于 `node_modules/.cache/choumao/`，与线上相互独立。预览和正式部署应使用不同的存储空间。

如需公开部署，请先确认插画授权或替换 `public/kittens.webp`。本页二维码指向原站点，制作自己的说明页时记得同步替换链接和二维码。

## 参与项目

欢迎提交 [Issue](https://github.com/cblks/choumao-helper/issues) 或 Pull Request。反馈时请写明设备、系统版本、打开方式和复现步骤。**请勿上传孩子的照片、视频、真实节目单或私人备份。**

## 许可与致谢

原创代码和文档文字使用 [MIT 许可证](LICENSE)。双猫插画及封面中的插画部分单独保留权利。感谢 Mediabunny、LAME、wasm-media-encoders 和 zip.js，详见 [第三方组件与素材说明](docs/NOTICE.md)。
