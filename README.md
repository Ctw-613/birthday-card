# 星夜生日祝福网页（Birthday Wishes）

一个纯静态的「星空烟花浪漫风」生日祝福网页，无需任何构建工具或后端，直接部署到 **GitHub Pages** 即可通过手机或电脑访问。

## 主要功能

- **互动星空烟花画布**：闪烁星海、偶尔划过的流星，点击夜空任意位置都能放飞烟花。
- **八音盒《生日快乐》旋律**：纯浏览器 Web Audio 合成，无需外部音频文件，支持一键开关。
- **许愿吹蜡烛蛋糕**：输入或默念生日愿望，吹灭摇曳烛光，愿望化作星光升空并触发烟花秀。
- **火漆信封 & 打字机生日信**：点击金色火漆拆开信封，专属祝福语逐字浮现。

## 快速修改祝福内容

只需打开 [`config.js`](./config.js)，修改里面的：
- `recipientName`：寿星昵称
- `heroSubtitle`：首页副标题
- `letter.paragraphs`：生日信件正文段落
- `letter.signature` 与 `letter.date`：落款与日期

> 💡 **小彩蛋**：访问网址时在末尾加上 `?name=小明` 可以临时替换寿星昵称，方便快速定制！

## 部署到 GitHub Pages

1. 在 GitHub 上创建一个新的公开仓库（例如 `birthday-wishes`）。
2. 将本目录内所有文件推送到仓库的 `main` 分支。
3. 打开仓库的 **Settings → Pages**，在 **Build and deployment** 中选择 `Deploy from a branch`，分支选择 `main` 和 `/ (root)`，点击 **Save**。
4. 等待约 1 分钟，即可通过 `https://<你的GitHub用户名>.github.io/<仓库名>/` 访问并分享给寿星！
