# 装饰画动态九图

两个 Codex Skill 共用同一套场景选尺寸规则。需要有此私有仓库的读取权限才能下载。

| 版本 | 安装包 | 说明和代码 |
| --- | --- | --- |
| 布纹画布 | [下载 ZIP](https://github.com/f1638/wall-art-skills/raw/refs/heads/main/packages/wall-art-adaptive-scenes.zip) | [wall-art-adaptive-scenes](skills/wall-art-adaptive-scenes/) |
| 无布纹哑面 | [下载 ZIP](https://github.com/f1638/wall-art-skills/raw/refs/heads/main/packages/wall-art-adaptive-scenes-smooth.zip) | [wall-art-adaptive-scenes-smooth](skills/wall-art-adaptive-scenes-smooth/) |

## 安装

在已登录 GitHub 的浏览器中打开 [安装包目录](packages/)，选择需要的 ZIP 并下载。也可以两个都装。

把下载的 ZIP 拖进 Codex，再发送下面这句话。

> 请把附件中的装饰画 Skill 解压并安装到我的 Codex 用户技能目录。保留各自的文件夹、白底模板和依赖。如果已经安装过，先备份旧版。检查 SKILL.md 所在层级，验证 Node.js、Sharp 和内置测试。

也可以手动解压到 `~/.codex/skills/`。每个版本的目录下应直接看到 `SKILL.md`、`agents`、`assets`、`references`、`scripts` 和 `node_modules`。安装后重新打开 Codex。

## 使用

附上完整的 2∶1 横版原画，用实际 SKU 和输出目录替换示例。

**布纹版**

```text
用 $wall-art-adaptive-scenes 做一套九图，SKU 261207-2001CVS1I，输出到 F:\效果图\布纹。
```

**无布纹版**

```text
用 $wall-art-adaptive-scenes-smooth 做一套九图，SKU 261207-2001CVS1I，输出到 F:\效果图\无布纹。
```

## 输出与运行条件

每个 SKU 输出 9 张 2000 × 2000 JPG。两个版本使用相同的原画保护、3 cm 包边、光影和透视校准规则。

- 01 使用随包的斜视白底模板，默认大号。
- 02–08 由 Codex 检查每张空场景，标记家具和需避开的物品，再由脚本按可用墙面比较大号和 46 × 23 英寸。第 08 张按墙面透视居中。
- 09 用同一张 84 英寸沙发对比三个尺寸。大号按 60 × 30 英寸合成，商品标注为 58 × 28。原画保持完整。

生成新房间需要可用的图像生成工具。合成需要 Node.js 和 Sharp，仓库已包含白底 PSD 及其解析依赖。试跑环境为 Node.js 22 和 Sharp 0.35。仓库不含产品原画、客户资料、场景成品或本地运行缓存。
