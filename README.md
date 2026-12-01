# luo-dsh001-restart

> 版权：luosedebai · 本地定制插件。

Windows 通知区图标 + 会话标题栏按钮，用来一键重启 DeepSeek Harness（应用 + Host）。改完插件、改完配置、界面卡住的时候，不必手动找进程关掉再打开。

## 功能

- **标题栏重启按钮**：注册在 `conversation.session.header.utilities`，点一下重启。
- **通知区图标**：右键菜单里同样有重启项；图标由插件自己拉的 `tray.ps1` 绘制。
- **重启方式**：走应用自己的启动器重新拉起，先退 Host 再退应用，避免半截进程。

## 安装

1. 把本目录放到 `~/.dsh/local-plugins/luo-dsh001-restart/`。
2. 在 `~/.dsh/profiles/desktop/package.json` 的 `dependencies` 里加一行：

   ```json
   "luo-dsh001-restart": "file:../../local-plugins/luo-dsh001-restart"
   ```

3. 把整个目录复制到 `~/.dsh/profiles/desktop/node_modules/luo-dsh001-restart/`（不是软链，是真目录）。
4. 重启 DSH，打开任意会话确认标题栏出现重启按钮。

## 结构

| 文件 | 作用 |
| --- | --- |
| `index.js` | 宿主侧：路由 `/luo-dsh001-restart`、拉起托盘、执行重启 |
| `client.js` | 客户端侧：手写 CJS，`__ModuleLoader__.load({ id })` 的 id 必须等于包名 |
| `cordis.patch.yml` | bundle patch，把自己插进 profile 的插件列表 |
| `assets/*.ps1` | 托盘、重启、隐藏进程用的 PowerShell 脚本 |
| `locale/*.json` | 中英文文案 |

## 限制

- 仅 Windows：托盘与重启都依赖 PowerShell 和任务栏 API。
- 重启会结束当前会话进程，未保存的输入会丢。
- 插件目录改名时，`package.json` 的 `name`、依赖行、`client.js` 的 loader id 要一起改。

## 说明

本项目部分代码由 AI 生成，经作者审阅、修改和维护。

## 关于 Star

这个插件最初只是给自己的 DSH 加个小功能，后来一直在用、也一直在改。如果它替你省了几分钟，去仓库右上角点个 Star，我大概会因为多一个人在用而继续修它。
## 许可

MIT。随便改、随便发，保留版权声明即可。