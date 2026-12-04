# 自定义房间报名 · 中文版

填写游戏 ID 与房间号，选择攻防、段位和位置，查看 10 人房间名单。

在线地址：https://lnuxe.github.io/valorant-custom-room-signup/

源码仓库：https://github.com/lnuxe/valorant-custom-room-signup

## 页面预览

![桌面端预览](preview.png)

移动端预览见 [preview-mobile.png](preview-mobile.png)。

## 使用

1. 房间号填 3–12 位数字；链接带 ?room=2049 时自动预填。
2. 游戏 ID 格式为「昵称#数字标签」，例如 Jett#1024。
3. 选择攻防（自动补位 / 进攻方 / 防守方）、段位和位置。
4. 点击「保存报名」，10 个席位按进攻方 5 人、防守方 5 人展示。
5. 选手卡片可直接切换攻防、修改段位与位置、删除；也可清空本房间。

## 本地运行

~~~bash
python3 -m http.server 8080
~~~

打开 http://localhost:8080 即可。无构建步骤，无运行时依赖。

## 文件

- index.html：中文报名与 10 人名单页
- styles.css：深色角形面板与响应式攻防布局
- app.js：报名、自动补位、段位/位置编辑、删除、清空
- favicon.svg：V 形图标
- preview.png / preview-mobile.png：验收截图
- .nojekyll：GitHub Pages 静态站点标记

## 视觉参考

[Interface In Game 自定义房间截图](https://interfaceingame.com/screenshots/valorant-custom-game/) · [Esports.net 自定义房间指南](https://www.esports.net/news/valorant/how-to-make-custom-valorant-games-with-friends/)

## 验收

Chrome + Playwright 验证：10 人报名、自动补位、满员提示、重复提示、格式校验、攻防切换、段位与位置修改、删除、清空、桌面与移动端布局均通过；页面无 JS 异常。

## 部署

GitHub Pages 使用 main 分支根目录，推送后自动发布。
