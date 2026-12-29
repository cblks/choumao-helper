# 臭猫小助手 · 授权与致谢

本项目的原创代码和文档文字按 MIT 许可证发布。双猫插画（public/kittens.webp）及展示图中使用的插画不在 MIT 许可范围内。插画权利由原权利人保留，另行分发或公开部署时请先取得授权，或替换为自己的图片。

## 随网页分发的组件

- Mediabunny · MPL 2.0 · https://www.npmjs.com/package/mediabunny/v/1.66.8
- @zip.js/zip.js · BSD-3-Clause · https://github.com/gildas-lormeau/zip.js
- wasm-media-encoders · MIT · https://github.com/arseneyr/wasm-media-encoders/tree/v0.7.0
- @swc/helpers · Apache-2.0 · https://github.com/swc-project/swc
- LAME MP3 encoder · GNU Library GPL v2 · https://lame.sourceforge.io/

MP3 编码器以独立的 mp3.wasm 文件加载。构建时原样复制 wasm-media-encoders 的二进制文件。上游对应的 LAME 源码和编译脚本见下方链接。可以使用兼容的自编译版本替换 node_modules/wasm-media-encoders/wasm/mp3.wasm，再执行 npm run build 更新离线缓存。

- LAME source · https://github.com/arseneyr/lame/tree/98db548e8e851defbba3184125ce10725355c332
- Build instructions · https://github.com/arseneyr/wasm-media-encoders/blob/v0.7.0/Makefile

构建产物中的 licenses.txt 包含以上组件的许可文本。发布站点时请一并保留。
