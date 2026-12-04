# 自定义房间报名 · 中文版

填写游戏 ID 与房间号，本地保存报名记录。页面只保留报名表单和已保存列表。

在线地址：https://lnuxe.github.io/valorant-custom-room-signup/

源码仓库：https://github.com/lnuxe/valorant-custom-room-signup

## 页面预览

![桌面端预览](preview.png)

移动端预览见 [preview-mobile.png](preview-mobile.png)。

## 使用

1. 房间号填 3–12 位数字；链接带 ?room=2049 时自动预填。
2. 游戏 ID 格式为「昵称#数字标签」，例如 Jett#1024。
3. 点击「保存报名」，记录写入浏览器 localStorage。
4. 支持删除单条、清空全部；同一游戏 ID 与房间号重复会提示。

## 本地运行

~~~bash
python3 -m http.server 8080
~~~

打开 http://localhost:8080 即可。无构建步骤，无运行时依赖。

## 文件

- index.html：中文极简报名页
- styles.css：深色角形面板与响应式样式
- app.js：校验、保存、删除、清空
- favicon.svg：V 形图标
- preview.png / preview-mobile.png：验收截图
- .nojekyll：GitHub Pages 静态站点标记

## 视觉参考

[Interface In Game 自定义房间截图](https://interfaceingame.com/screenshots/valorant-custom-game/) · [Esports.net 自定义房间指南](https://www.esports.net/news/valorant/how-to-make-custom-valorant-games-with-friends/)

## 验收

Chrome + Playwright 验证：保存、重复提示、格式校验、删除、清空、桌面与移动端布局均通过；页面无 JS 异常。

## 部署

GitHub Pages 使用 main 分支根目录，推送后自动发布。
