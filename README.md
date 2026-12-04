# 无畏契约自定义房间模拟报名网站

一个纯静态的单页报名终端。视觉语言参考网络上公开索引的 VALORANT Custom Game / Lobby 界面截图，用 HTML、CSS 与原生 JavaScript 重新绘制；支持输入「昵称」和「#数字标签」，自动写入 5v5 队伍席位。

在线地址：https://lnuxe.github.io/valorant-custom-room-signup/

源码仓库：https://github.com/lnuxe/valorant-custom-room-signup

## 页面预览

![桌面端页面预览](preview.png)

移动端采用单列布局，截图见 [preview-mobile.png](preview-mobile.png)。

## 视觉参考

- [Interface In Game · Custom game screenshot](https://interfaceingame.com/screenshots/valorant-custom-game/)
- [Interface In Game · Lobby screenshot](https://interfaceingame.com/screenshots/valorant-lobby/)
- [Esports.net · How to create a custom game in VALORANT](https://www.esports.net/news/valorant/how-to-make-custom-valorant-games-with-friends/)
- [India Today Gaming · Custom VALORANT games guide](https://www.indiatodaygaming.com/news/story/how-to-make-custom-valorant-games-with-friends-8268)
- [VALORANT Wiki · Game Modes](https://wiki.playvalorant.com/en-us/Game_Modes)

参考截图中的关键界面元素：顶部 HOME / COLLECTION / CAREER / STORE / SOCIAL 导航，红色 PLAY 标签，UNRATED / SPIKE RUSH / CUSTOM GAME / DEATHMATCH / ESCALATION / TEAM DEATHMATCH 模式条，ATTACKERS 与 DEFENDERS 双队伍席位，PARTY CODE，FRIENDS / OFFLINE 列表，CHEATS、AUTOBALANCE、LEAVE PARTY 等控件。本站使用深海军蓝底色、VALORANT 风格高对比红、青色状态色、斜切角面板和压缩体大写英文标签还原这套结构；图形与背景均为 CSS / SVG 重绘，没有直接使用参考截图文件。

## 功能

1. 昵称与 #数字标签分别输入；标签仅接受 1–5 位数字。
2. 支持把完整 Riot ID（例如 Jett#1024）直接粘贴到昵称或标签输入框，自动拆分并预览。
3. 昵称支持中文、英文字母、数字、空格、下划线与连字符，长度 2–16。
4. 可选「自动补位 / 进攻方 / 防守方」，队伍各 5 席，房间共 10 席。
5. 重复 Riot ID、满员、目标队伍已满、标签格式错误均有即时提示。
6. 点击空席位会预选对应队伍；选手卡片可单独移除。
7. 房间配置包含模式、地图、服务器、CHEATS、AUTOBALANCE，并即时反映在导出名单中。
8. 报名数据保存在浏览器 localStorage；可导出 TXT 名单、载入演示数据、清空名单。
9. 房间代码、邀请信息一键复制；分享链接带 room 参数，打开后显示同一房间代码。
10. 满 10 人时触发 MATCH READY 模拟对阵动效。

## 本地运行

~~~bash
python3 -m http.server 8080
~~~

然后打开 http://localhost:8080 。项目没有构建步骤，也没有运行时依赖。

## 目录

- index.html：页面结构与语义标签
- styles.css：视觉系统、桌面三栏与响应式布局
- app.js：表单校验、队伍分配、localStorage、复制与导出
- favicon.svg：角形 V 标记
- preview.png / preview-mobile.png：桌面与移动端验收截图
- .nojekyll：GitHub Pages 静态站点标记

## 验收

使用 Playwright Core 驱动本机 Chrome，以 1600×1000 与 390×844 两种视口验收：

- 初始演示名单 6 人，房间容量显示 6 / 10
- 完整 Riot ID 自动拆分为 TestUser + 1234，预览为 TestUser#1234
- 报名成功后容量变为 7 / 10，选手写入队伍卡片，成功提示保留
- 重复 ID、非数字标签被拦截并显示对应提示
- 空席位点击、房间代码复制、TXT 导出均通过
- 移动端横向溢出为 0，页面无 JS 异常与控制台错误

## 部署

GitHub Pages 使用 main 分支根目录。推送后由 Pages 直接托管静态文件；.nojekyll 保证下划线目录与静态资源按原样发布。
