# 微信小程序课表与日程管理

一个基于微信小程序的轻量级校园日程管理项目，当前包含待办日历、课表管理、公告查看、打卡记录和基础设置等功能。

## 项目概览

- 待办日历：按日期管理任务，支持历史记录。
- 课表管理：支持手动添加课程、按周查看课表、按科目汇总课程安排。
- 课表导入：支持文本粘贴导入，支持 `txt / csv / tsv / json / html` 文件导入。
- 云端文件解析：在启用云开发后，可解析 `xls / xlsx / pdf / docx` 文件并导入课表。
- 公告模块：包含公告展示与公告管理页面。
- 打卡模块：用于记录日常打卡。
- 设置模块：管理应用内基础配置。

## 页面结构

项目当前页面路由定义见 [app.json](./app.json)：

- `pages/index/index`：待办与日历主页
- `pages/course/course`：课表页
- `pages/announcements/announcements`：公告列表
- `pages/announcement-admin/announcement-admin`：公告管理
- `pages/task-history/task-history`：任务历史
- `pages/checkin/checkin`：打卡页
- `pages/settings/settings`：设置页

## 运行环境

- 微信开发者工具
- 小程序基础库支持 `wx.cloud`
- 已开通云开发时，可使用高级文件导入能力

## 本地运行

1. 使用微信开发者工具打开项目目录。
2. 确认 `project.config.json` 配置正常，`appid` 使用你自己的小程序应用。
3. 直接编译运行。

项目启动时会在本地存储中初始化部分数据，入口逻辑见 [app.js](./app.js)。

## 课表导入说明

### 1. 直接粘贴导入

推荐格式示例：

```text
课程名: 高等数学
星期: 周一
时间: 08:00-10:00
周次: 1-16周
地点: A-302
教师: 张老师
```

也支持紧凑格式：

```text
高等数学 周一 08:00-10:00 1-16周 A-302 张老师
大学英语 星期三 第3-4节 第2-18周双周 文C201 李老师
```

### 2. 文件导入

本地直接支持：

- `txt`
- `csv`
- `tsv`
- `json`
- `html`

启用云开发后额外支持：

- `xls`
- `xlsx`
- `pdf`
- `docx`

### 3. 导入预览

课表导入会先进入预览区，支持：

- 编辑课程名
- 修改星期、时间、周次、单双周
- 补充地点和教师
- 移除错误识别项
- 确认后批量写入课表

## 云函数部署

课表文件导入依赖云函数 [cloudfunctions/courseImport](./cloudfunctions/courseImport)。

部署步骤：

1. 在微信开发者工具中开启云开发环境。
2. 进入 `cloudfunctions/courseImport`。
3. 安装依赖并上传部署。

依赖列表见 [cloudfunctions/courseImport/package.json](./cloudfunctions/courseImport/package.json)：

- `mammoth`
- `pdf-parse`
- `xlsx`
- `wx-server-sdk`

如果不部署云函数，普通文本和表格类导入中的本地可解析格式仍可使用，但 `xls / xlsx / pdf / docx` 无法导入。

## 目录结构

```text
.
├─assets/
├─cloudfunctions/
│  ├─announcement/
│  ├─courseImport/
│  ├─feedback/
│  ├─flower/
│  ├─user/
│  └─users/
├─pages/
│  ├─announcement-admin/
│  ├─announcements/
│  ├─checkin/
│  ├─course/
│  ├─index/
│  ├─settings/
│  └─task-history/
├─app.js
├─app.json
└─app.wxss
```

## 版本记录

版本迭代记录见 [CHANGELOG.md](./CHANGELOG.md)。

## 当前已知事项

- 项目内部分旧页面文案存在编码乱码，需要后续统一清理。
- `pdf / docx / xls / xlsx` 导入依赖云环境，未部署时不可用。
- 课表模块当前已恢复核心功能，但复杂的教务系统导出格式仍可能需要继续补规则。
