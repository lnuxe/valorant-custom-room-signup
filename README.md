# 自定义房间报名 · 中文版（实时共享）

填写游戏 ID 与房间号，选择攻防、段位和位置；可设置最终开局时间，名单实时同步给其他人。

在线地址：https://lnuxe.github.io/valorant-custom-room-signup/

源码仓库：https://github.com/lnuxe/valorant-custom-room-signup

## 页面预览

![桌面端预览](preview.png)

移动端预览见 [preview-mobile.png](preview-mobile.png)。

## 使用

1. 房间号填 3–12 位数字；链接带 ?room=2049 时自动预填。
2. 游戏 ID 格式为「昵称#数字标签」，标签只能是数字，例如 Jett#1024。
3. 选择攻防（自动补位 / 进攻方 / 防守方）、段位和位置，攻防各 5 席自动补位。
4. 保存后立即写入共享主题，其他人无需刷新即可看到。
5. 选手卡片可直接切换攻防、修改段位与位置、删除；可清空本房间。
6. 选择开局日期与时间，点击「设置开局时间」，全员同步看到最终开局时间。

## 共享存储

- 名单以「整份 JSON 状态」发布到公共 MQTT Broker 的 retained 主题，无需自建后端与账号。
- 页面同时连接 hivemq / mosquitto / emqx 三条线路：发布时多线路写入，任一条可用即可同步，状态按版本号取最新。
- 订阅后立即拿到 retained 最新状态，其他人的改动实时推送，不再依赖轮询。
- 公共 Broker 完全公开、无鉴权，因此只放低敏感信息：游戏昵称#标签、房间号、段位、位置、开局时间。
- 浏览器 localStorage 只做离线缓存与记住上次房间号，不是权威数据。
- 公共 Broker 可能清理 retained 或短暂不可用，页面会显示在线线路数并自动重连。

## 本地运行

~~~bash
python3 -m http.server 8080
~~~

打开 http://localhost:8080 即可。无构建步骤，无运行时依赖，不需要安装任何 Broker。

## 文件

- index.html：中文报名与 10 人名单页
- styles.css：深色角形面板与响应式攻防布局
- app.js：内置精简 MQTT 客户端、多线路同步、自动补位、段位/位置编辑、开局时间、删除与清空
- favicon.svg：V 形图标
- preview.png / preview-mobile.png：验收截图
- .nojekyll：GitHub Pages 静态站点标记

## 视觉参考

[Interface In Game 自定义房间截图](https://interfaceingame.com/screenshots/valorant-custom-game/) · [Esports.net 自定义房间指南](https://www.esports.net/news/valorant/how-to-make-custom-valorant-games-with-friends/)

## 验收

Chrome + Playwright 双浏览器验证：A 报名后 B 打开即见、B 报名/改段位/设开局时间/删除/清空时 A 不刷新即实时更新、默认房间 2049 展示 10 人（5 攻 5 防）与开局时间、移动端无横向溢出、页面无 JS 异常。

## 部署

GitHub Pages 使用 main 分支根目录，推送后自动发布。
