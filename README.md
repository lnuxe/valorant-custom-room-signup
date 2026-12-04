# 自定义房间报名 · 中文版（共享）

填写游戏 ID 与房间号，选择攻防、段位和位置；名单共享保存，刷新后其他人也能看到。

在线地址：https://lnuxe.github.io/valorant-custom-room-signup/

源码仓库：https://github.com/lnuxe/valorant-custom-room-signup

## 页面预览

![桌面端预览](preview.png)

移动端预览见 [preview-mobile.png](preview-mobile.png)。

## 使用

1. 房间号填 3–12 位数字；链接带 ?room=2049 时自动预填。
2. 游戏 ID 格式为「昵称#数字标签」，例如 Jett#1024。
3. 选择攻防（自动补位 / 进攻方 / 防守方）、段位和位置。
4. 保存后写入共享主题；刷新或等待 10 秒自动同步，也可点「刷新」立即同步。
5. 选手卡片可直接切换攻防、修改段位与位置、删除；可清空本房间。
6. 选择开局日期与时间，点击「设置开局时间」，全员同步显示最终开局时间。

## 共享存储

- 名单通过 ntfy.sh 公共主题以事件日志方式同步，无需后端与账号。
- 事件按发布时间顺序回放，自动处理报名、修改、删除、清空、自动补位与并发。
- 消息缓存约保留 12 小时，超时后旧事件会被清空，需要重新报名。
- 浏览器 localStorage 仅做离线缓存与记住上次房间号，不是权威数据。

## 本地运行

~~~bash
python3 -m http.server 8080
~~~

打开 http://localhost:8080 即可。无构建步骤，无运行时依赖。

## 文件

- index.html：中文报名与 10 人名单页
- styles.css：深色角形面板与响应式攻防布局
- app.js：报名、共享同步、自动补位、段位/位置编辑、删除、清空
- favicon.svg：V 形图标
- preview.png / preview-mobile.png：验收截图
- .nojekyll：GitHub Pages 静态站点标记

## 视觉参考

[Interface In Game 自定义房间截图](https://interfaceingame.com/screenshots/valorant-custom-game/) · [Esports.net 自定义房间指南](https://www.esports.net/news/valorant/how-to-make-custom-valorant-games-with-friends/)

## 验收

Chrome + Playwright 双浏览器验证：A 报名后 B 刷新可见、B 报名后 A 刷新可见、卡片内改段位跨端同步、开局时间跨端同步、删除与清空跨端同步、默认房间 2049 展示 10 人；移动端无横向溢出，页面无 JS 异常。

## 部署

GitHub Pages 使用 main 分支根目录，推送后自动发布。
