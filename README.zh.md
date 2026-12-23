# Gemworks

**让你的 Coding Agent 真正吃一堑、长一智的自进化可视化助手。**

不需要再装另一个 IDE，直接接入你正在用的 Claude Code、Antigravity、Codex、Cursor 或任意 MCP 客户端。这个轻量插件让进度、跨会话拍板和版本化产物一目了然；干活过程中，它只在踩坑的那一步精准提醒（不再把 `CLAUDE.md` 或 `AGENTS.md` 塞成杂物堆），让工作流自己长出来，关键习惯还能一键锁成硬性卡关。更重要的是，一切都在本地运行——我懂，只有本地优先，才让你觉得一切真正尽在掌控。

[English](https://github.com/geml-spec/gemworks/blob/main/README.md) | 中文

## 装上后你会看到

<table>
  <tr>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/zh/overview.png" width="620" alt="输入框上方的状态带和右边的看板"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/zh/items.png" width="320" alt="看板的工作项页"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/zh/flow.png" width="320" alt="看板的流程页"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/zh/artifacts.png" width="320" alt="看板的产物页"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/zh/sessions.png" width="320" alt="看板的会话页"></td>
    <td><img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/zh/tools.png" width="320" alt="看板的工具页"></td>
  </tr>
  <tr>
    <td align="center"><sub>状态带在输入框上方，看板在右边</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>工作项：每件事走到哪一步、还差什么</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>流程：每一步防什么坑、挂着哪些做法</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>产物：做出来的文件、页面、链接，按日期列着</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>会话：每一轮问了什么、做了什么</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
    <td align="center"><sub>工具：这两天用过哪些工具、各用了几次</sub><br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td>
  </tr>
</table>

- **输入框上方多一行**：你在做哪件事、走到哪一步、待你决定什么、接下来模型去做什么。
  轮到你拍板时，选项就是按钮；不点，直接打字回答也行。

  <img src="https://raw.githubusercontent.com/geml-spec/gemworks/main/docs/images/zh/band.png" width="560" alt="输入框上方的状态带">

- **一个看板**，五个页签：
  - **会话**：这个项目所有的会话，每轮问了什么、做了什么。
  - **工作项**：每件事走到哪一步、还差什么。
  - **产物**：做出来的文件、提交、页面、链接，按版本列着，点开就看。
  - **流程**：每条流程有哪几步、每一步防什么坑、上面挂着哪些做法。
  - **工具**：这两天用过哪些工具、各用了几次，放行过哪些对外动作（推送、发布这类）；有工作流时，还能给工具归类，限定它在哪一步能用。
- **新学到几条、有几条提议**：它从你的纠正里学到东西，就在这一行告诉你。

## 三个场景

**开着好几个会话。** 以前：换个会话就得重新交代进度，A 里定的事 B 不知道。
装上后：定下的事所有会话共用，每条提示词自动带上；看板上一眼看到每件事停在哪。

**一个项目做好几周。** 以前：纠正过的错还会再犯，CLAUDE.md 越写越长。
装上后：纠正一次就记成一条做法，挂在那一步上，做到那一步才提醒；
同一类纠正攒多了，它会提议在流程里加一步。

**做内容、做研究。** 以前：稿子改了好几版，图和链接散一地。
装上后：每件事做出来的东西都收进产物页，按版本列着，最新的一眼就能找到。

## 安装

需要 Node 22 以上（用 `node --version` 看一下）。

在 Claude Code 的输入框里逐行输入（Claude Code 2.1.275 以上）：

```text
/plugin marketplace add geml-spec/geml
/plugin install gemworks --marketplace geml-spec/gemworks
```

第一行加上 GEML 的插件市场，gemworks 要用到其中的 geml 插件，装的时候会一并装上；
第二行加上 gemworks 的市场并安装，装的时候选范围。

装完看安装提示的最后一句：写着 `Plugin is now active.` 就能直接用；
要重载的话，Claude Code 会替你运行 `/reload-plugins`，它若提示重载会让提示缓存失效，
就自己输入 `/reload-plugins --force`。

第一次启动时，它会在后台读一遍这个项目以前的会话，状态带上显示
「正在了解这个项目以前的会话（3/120），只存在本机 .geml/ 目录」。
读完以后，看板上就能看到以前的会话和产物。

在 Antigravity 里（它的应用、CLI 和 IDE 共用一次安装），在终端里运行一次：

```sh
agy plugin install https://github.com/geml-spec/gemworks/tree/plugin
```

Antigravity 的插件是这个仓库的 `plugin` 分支，不是 `main`。`main` 上只有源码，没有插件的 hooks 和 MCP 服务要运行的、构建好的
`dist/`；每次发布时由 CI 构建插件并提交到 `plugin` 分支。请用上面这个写明了分支的地址安装。

装好后，对话发第一条消息时，看板会在旁边自己打开；也可以从主窗口「…」菜单的 Plugins → gemworks 打开。
更新时把上面那条命令再运行一次，然后重启 Antigravity，新版本才会生效。

在 Codex 里（桌面端和命令行共用一次安装），在终端里运行，本机要有 Codex 命令行和 npm：

```sh
codex plugin marketplace add geml-spec/gemworks
codex plugin add gemworks@gemworks
```

再在终端里运行一次 `codex`，它提示 Hooks need review 时，选 Trust all and continue。没信任的 hooks 会被跳过：
每轮不会自动带上进度和做法，规定也拦不住调用。Codex 信任的是当时那份插件，所以插件每次更新后都要再信任一次。

桌面端的看板要自己打开：对话发出第一条消息后，点侧面板「…」里的 Gemworks，它就在对话旁边开一个标签页，每个对话各开一次。
装好或更新后找不到 Gemworks，就把 Codex 完全退出（托盘里的也退）再打开。命令行画不出看板，用下面说的那一页 GEML 看板。

## 流程怎么长出来

自带十条起步流程：**新设计**、**新功能**、**bugfix**、**优化**、**线上事故**、**代码审查**、**调研选型**、
**重构**、**文档**、**数据分析**。每一步都写着它防什么坑。
比如新功能里有一步「方案：有界面给样稿，没界面给做法；你看过说行」，防的是「做出来不是你要的，返工最贵」。

用着用着，流程会长，也会减：

1. 你纠正了模型一句，或者这一轮吃了亏：返工、测试没过、你说没修好；
2. 它记成一条**做法**，挂在那一步上，下次做到那一步就提醒；
3. 同一类纠正攒多了，它**提议**在流程里加一步；几件活都套不上现有流程，就提议一类新的活；
   流程里还是 gemworks 改名前的旧步骤名，或者名字看不懂，就起草新名字；
   某一步在最近 5 件里跳过了 4 件，就提议删掉。都要你同意了才改；
4. 你觉得某条做法必须守住，就点「改成规定」：那一步没做到，相关的操作会被拦下。

做法分三层：**个人**的跟着你到每个项目；**项目**的只管这个项目；点「分享给团队」，它就写进仓库的
`.gemworks/`，你提交后同事也用上。别的项目的 `.gemworks/`，或者导出的流程文件，可以导入当参考，
里面的步骤会在流程页上提议给你。

## 做完以后：专家评论

自己做的东西，自己审不出毛病。所以四条起步流程在交给你之前都有一步**评论**：新功能在「验证」之后，
新设计在「出样稿」之后，调研选型在「小实验」之后，文档在「照着做一遍」（照着文档实际操作一遍）之后。
模型为每个专家视角各起一个只读的子代理，让它们从不同角度找问题。找出的问题先合并重复、对照源头核实，
成立的才交回来，每条带严重程度（必须改、建议改、品味之争）和改法。整个评论在后台跑，
不打断对话，也不挡最后要你确认的那一步。

请几个视角，看改动有多大，由模型按规则量：不超过 3 个文件、200 行，或文档不超过 1,500 字，算小档，
只请排第一的视角；超过 15 个文件或 1,000 行算大档，全请；其余是中档，请前两三个。量出的档写在看板和验收单上。

问题交回后，状态带右边会出现「评论：N 条待处理」。在看板的工作项页，这件活下面列出全部问题，按严重程度分组，
每条后面是「采纳」「不采纳」「以后」「已改」，推荐的已经选好；点问题本身能看到为什么、在哪、怎么改。改完不同意的几条，
按一次「确定」：采纳的和「以后」的都挂在这件活下面，算它的功能点，不另建工作项；「不采纳」的记在验收单上，算你的决定；
「已改」是你已经顺手改掉了，验收单上记成已改。有采纳的，这件活退回实现，要改的都改完才能再到验收。
每条都有了去向，评论这一步就算过了；在那之前，完成的工作项，验收单的差距里会有一条「评论尚未处理完」。

看板上这件活下面有一行「评论 N 条：要改 · 以后再说 · 已改」，展开逐条列出。「以后再说」的要做时，勾几条按「拿出来做」，
合成一件新工作项，需求只答一次。验收单在项目主检出的
`.geml/signoffs/<编号>.geml`，工作项完成后，看板上它的产物里也有。

评论花的 token 按项目、按天算，缓存读取按 1/10 计。一个项目当天花满 100 万，就不再起新的评论，
已经在跑的照样跑完；状态带显示「评论：今天评论额度用完了」，没评的第二天接着评。看板工具页的「评论花费」
列出今天和前几天各花了多少。

不想要评论，就在看板设置里关掉「后台评论」，它默认开着。关着的时候，走到评论这一步的工作项记为
「评论已关闭，未评论」，过程审计不把它算成差距；以后再打开，也不会回头补评这些工作项。

流程是后来才加上评论这一步的（文档 2026-11-29，另外三条 2026-12-01）。在那之前就走过前一步的工作项不补评，
也不算差距，验收单上这一步写「此步加入流程前已通过」。

每条流程自带一组视角，排在前面的更要紧，小档只请第一个：

| 流程 | 视角（只看成品 / 还读源头核对） |
|---|---|
| 新功能 | 意图一致（源头）、安全（源头，用 `security-review` 技能）、交互（成品） |
| 新设计 | 意图一致（源头）、交互与视觉（成品）、可访问性（成品） |
| 调研选型 | 论证漏洞（成品）、来源可不可靠（源头） |
| 文档 | 目标读者（成品）、文风遣词（成品）、事实与上手路径（源头） |

看界面的视角（交互、交互与视觉、可访问性）看的是产物里的截图；没有截图，会报一条「没截图，看不了界面」。
文档三个视角的 `id` 是 `docs-audience`、`docs-style`、`docs-facts`，其余同理以流程名开头，完整的在插件的
`flows/lenses.geml` 里。

视角分三层：自带的、个人的 `~/.gemworks/lenses.geml`、项目主检出的 `.geml/lenses.geml`。项目这一层和
`.geml/` 里别的东西一样不进 git，只在你这台机器上生效（见[你的数据在哪](#隐私你的数据在哪)）。同一个 `id`，
后一层的整条替换前一层的，不是按字段合并：只想改自带视角的一个字段，也要把整条抄过来再改。

比如项目里想给文档加一个术语视角，再去掉文风视角，就在 `.geml/lenses.geml` 里写：

```
=== meta
title = "评论视角"
===

=== data {#lenses format=jsonl}
{"id":"docs-terms","flow":"docs","name":"术语一致","sees":"source","checks":"文中的术语和代码、界面里的叫法是否一致；同一个东西有没有两种叫法。"}
{"id":"docs-style","deleted":true}
===
```

去掉一个视角，只要写它的 `id` 和 `"deleted":true`。把一条流程的视角都去掉，它就不再起子代理，评论这一步直接算过。

新加一个视角，`id`、`flow`、`name`、`checks`、`sees` 都要写。`flow` 是流程名，比如 `docs`，写 `*` 就是所有流程。
`sees` 决定视角看什么：`work` 只看成品，像读者那样读；`source` 还能读源头去核对。块头那行照抄。
写错的行会被直接跳过，不报错，写完值得再核对一遍字段。

另外几个字段可选：`skill` 指定用哪个技能，比如安全视角用 `security-review`；`model` 给这个视角的子代理
指定模型，不写就用会话的模型；`severity` 用一句话说这个视角眼里必须改、建议改、品味之争各指什么。

## 隐私：你的数据在哪

- Gemworks 自己不收集任何东西：没有遥测，没有账号，也没有自己的服务器。哪些东西会离开你的电脑、发到哪里，见下面
  「发出什么，发到哪里」。
- 记录、做法、产物都在项目主检出的 `.geml/` 目录里，留在你自己的电脑上。
- 为了从你的纠正里学，一个小模型会读你的每条提示词。它用的是你自己的 Claude Code 账号，
  不经过第三方。这项默认开着；不想要，就在看板设置里关掉「从你的纠正里提议做法和流程步骤」，
  关掉后它不再读你的提示词。
- 你的每次工具调用都会经过它，但它自己出了错一律放行，不会把你卡住。

## 插件会运行什么、发出什么、改动什么

Claude Code 插件由两部分组成：一个 hooks 模块（`hooks/register.tsx`），以及它运行的程序
`dist/gemworks.mjs`。这个程序就是本包自己的代码，构建好后随插件一起发布。它不下载任何东西，也不安装任何东西。

**运行的程序。** 每个程序都用一组参数启动，带时间限制，不经过 shell。钩子模块用 `process.run` 启动它们；下面每一条都
写了是哪个程序、为什么运行。
- `node`，版本 22 或更高。插件先对 PATH、nvm 目录和 Program Files 里的 Node 跑 `node --version`，找到可用的那个；
  再运行 `node dist/gemworks.mjs hook`：每个会话常开一个进程，有些请求会另起一个。这个程序读写项目的 `.geml/`
  文件夹。
- `git`，用来读项目：`rev-parse`、`status`、`symbolic-ref`、`for-each-ref`、`merge-base`、`show`、`worktree list`。
  这些结果用来判断一次调用属于哪个检出、哪个工作项，以及工作项做了哪些提交。为了给工作区算指纹，它会对暂存区的一份
  临时副本运行 `git add -A` 和 `git write-tree`。这一步会往 `.git/objects` 里加对象，但不会动你的暂存区、分支和文件。
- `gh`（装了并且已登录时），用来读 GitHub：`gh pr list` 和 `gh run list`，看板上的 PR 和检查结果就从这里来。
  `gh pr comment --body <文本>` 只在你选择把导出内容发到当前分支的 PR、并在对话框里确认之后才运行；对话框会提醒你
  评论是公开的。
- 打开你要的文件、文件夹或页面：macOS 用 `open`，Linux 用 `xdg-open`，Windows 用 PowerShell 的 `Start-Process`，
  路径放在一个环境变量里传过去。在 Windows 上还会用 `reg query` 查默认浏览器是哪个。
- 截图按钮：macOS 用 `screencapture -i -c`，Windows 用 `explorer.exe ms-screenclip:`，Linux 用 `flameshot`、
  `gnome-screenshot`、`spectacle` 中第一个装了的。

**发出什么，发到哪里。** gemworks 自己没有服务器。
- 除了下面说的模型调用，数据只经 `process.run` 离开钩子模块：它按运行时拼出的参数启动「运行的程序」里列的那几个
  程序，所以目录读不到写死的文字。`fs.read` 从文件读到的、`session.messages` 从对话读到的，都经标准输入交给本机的
  `dist/gemworks.mjs`；这些程序里只有 `gh pr comment` 会把其中的内容带出本机，而且只带你选定并确认过的那份导出。
- 用你自己的 Claude Code 账号调用模型，做这些事：给提示起标签；判断一轮回答有没有留下没答的问题；从你的提示里读出
  纠正，再提议实践和流程步骤；给流程起名。每次调用都带上它要处理的那段提示或回答。读纠正这一项默认开启，关掉的办法见
  「隐私：你的数据在哪」。后台评论以会话子代理的方式运行，每个项目每天最多 100 万 token，可以在看板设置里关掉。
- GitHub：经由 `gh`，见上面。
- 你在浏览器里打开的可视化页面，会从 `cdn.jsdelivr.net` 加载图标字体。

**读什么，读到的去哪。**
- 文件：项目的 `.geml/` 目录（会话记录、提议、规则、流程、context 文件），仓库里的 `.gemworks/`（团队的流程和规则），
  提议接着某个导出的会话往下做时读那些会话导出，你指定要从中导入流程或参考资料的文件或目录，以及插件自带的流程、
  `CHANGELOG.md` 和 `.claude-plugin/plugin.json`。
- 会话内容：你随提示附上的图片和文档，存进 `.geml/` 里工作项的产物；应用从另一个会话分出新会话（回退、分叉）时，
  读你各条提示的文字，用来认出接着的是哪个会话的记录。
- 去向：交给它在你电脑上运行的程序 `dist/gemworks.mjs`，经标准输入传过去。这个程序写 `.geml/`，联网只经由
  `gh pr list` 和 `gh run list`，发给 GitHub 的只是要查的仓库和分支。上面那些程序里，只有 `gh pr comment`
  会把读到的内容带出电脑：你选了要发、并且确认过的那份导出。`git` 和打开文件的程序拿到的只是路径和提交范围，从不拿
  文件内容。读到的文字还会进入你自己 Claude Code 账号上的提示，见下一段。

**往提示里加什么。**
- 系统提示末尾加几节：怎样报告工作项和产物，怎样向你提问，以及项目各个流程的步骤。
- 你的提示前面加提醒：正在做的工作项、当前步骤和它的实践、到期的评论、没答的问题；每个项目还会问一次，要不要把
  Claude Code 的记忆移到步骤上。
- 你在状态带或看板上点的按钮，会以你的名义直接发出，比如一个回答、某一步的文字、拆分会话的步骤；在记录里显示为你发的。
  Claude Code 不让它直接发时（比如远程连接），文字留在输入框里，等你按回车。要你接着补的草稿，比如「接着会话……往下做」
  或简报，放进输入框。
- 它自己不运行斜杠命令。插件更新后，状态带或看板上的「重载插件」按钮把 `/reload-plugins` 放进输入框，由你按回车运行。
- 一轮里改了文件却没有报告工作项时，它会在这轮结束时请模型补报一次。

**改动什么。**
- 工具调用：只在一种情况下改动工具的输入：项目的工具词典（`.geml/tools.geml`）给某个工具的参数定了默认值，而模型
  没有填这个参数，这时把默认值填进去。只在两种情况下拒绝一次调用：一是你定的规则要求的步骤还没完成；二是这次调用要做
  对外的事（`git push`、`gh`、`npm publish`、部署），而你还没放行，这时它会先问你。它自己的检查出错时，调用照常放行。
- 文件：项目的 `.geml/` 文件夹（记录、实践、产物、提议、规则、导出、工作项简报、看板页面、可视化页面）。仓库里的 `.gemworks/`
  只在你把流程或规则升级给团队用时才写，提交由你决定。`~/.gemworks/exports` 只在你把会话导出到那里时才写。这个项目
  的 Claude Code 记忆文件，只在你在看板上编辑或删除一条记忆时才改，改之前旧的一份先移进 gemworks 的回收站。会话的
  记录文件，只在你对它运行 split-session 技能时才改。
- 钩子：`tool.call` 记下用了哪些工具，并按上面说的拦下调用；gemworks 自己的工具也在这里应答。`prompt.compose` 和
  `prompt.submit` 加上面说的文字。`classic.Stop` 在缺报告时请模型补报一次。`agent.spawn` 和 `turn.complete`
  统计评论子代理的数量和花费，事件原样传下去。`session.append` 记下你那条提示在记录里的编号。`Bash` 调用之后的钩子
  读一下命令，看有没有提交、有没有重新加载本插件。`ui.render` 画输入框上方那一行和看板，不碰 AskUserQuestion。
  `command.run` 应答 `/gemworks`。`session.start`、`.end`、`.compact` 载入和保存会话状态。
- 构建、启动、设置和说明文件：它会改两种，都只在下面说的时候。这个项目的 Claude Code 记忆文件是 Claude Code 会载入的
  说明，只在你在看板上编辑或删除那条记忆时才改。`.geml/sessions/.gitignore` 是 git 遵守的设置文件，这个文件夹没有时
  写一份，内容是 `*`，让会话日志在任何分支上都不进 git。别的这类文件它一个都不写（不写 CLAUDE.md，不写
  settings.json，不写构建或启动脚本）。它写的其余文件都是它自己的数据，放在上面列的文件夹里；这些路径要从运行时找到
  的项目文件夹和主目录拼出来，没法写成固定文字。
- 读取的环境变量：`HOME`、`USERPROFILE`、`LOCALAPPDATA`、`ProgramFiles`、`NVM_SYMLINK`，用来找 Node 和主目录；
  `LANG`，用来定显示语言。不读任何密钥或令牌。

## 别的宿主

不用 Claude Code 也能用。各家拿到的不完全一样：

| | 工作台 | 进度、产物、做法 | 每轮自动带上进度和做法 | 小模型从纠正里学 |
|---|---|---|---|---|
| Claude Code | 输入框上方一行 + 看板 | 有 | 有 | 有 |
| Antigravity | 对话旁边的看板，和 Claude Code 的是同一个 | 有 | 有 | 没有，靠模型自己记做法 |
| Pi | 编辑框上方一行，`/gemworks` 打开看板 | 有 | 有 | 有（用你当前的模型） |
| DeepSeek Harness | 网页侧栏 | 有 | 有 | 还没接，靠模型自己记做法 |
| Codex | 桌面端：对话旁边的看板，和 Claude Code 的是同一个；命令行：一页 GEML 看板 | 有 | 有 | 没有，靠模型自己记做法 |
| Cursor | 一页 GEML 看板 | 有 | 有，随这一轮第一次工具调用的结果送到 | 没有，靠模型自己记做法 |
| Qwen Code | 一页 GEML 看板 | 有 | 有 | 没有，靠模型自己记做法 |
| OpenCode | 一页 GEML 看板 | 有 | 有 | 没有，靠模型自己记做法 |
| Devin（原 Windsurf） | 一页 GEML 看板 | 有 | 有 | 没有，靠模型自己记做法 |
| TRAE | 一页 GEML 看板 | 有 | 有 | 没有，靠模型自己记做法 |
| Kiro | 一页 GEML 看板 | 有 | 有 | 没有，靠模型自己记做法 |
| 其他接 MCP 的 | 一页 GEML 看板 | 有 | 模型调用它的工具时才带上 | 没有，靠模型自己记做法 |

「改成规定」、提议删掉一步、导入参考，目前只有 Claude Code、Antigravity 和 Codex 桌面端有（都是同一个看板）。

**一页 GEML 看板**：每轮都会重写项目里的 `.geml/board.geml`，上面有待你决定的事、
工作项、产物、流程，还有别的会话定下的事。在 VS Code 一类的编辑器里
（Cursor、Antigravity IDE 也行）装上 GEML 扩展，侧边打开就能看，文件一改自动刷新；
也可以用 Chrome 的 GEML Viewer 看，不过要手动刷新。这页上没有按钮，
要你定的事直接在对话里回答。

各宿主的安装方法见 [docs/hosts.zh.md](https://github.com/geml-spec/gemworks/blob/main/docs/hosts.zh.md)。

## 要一步都不能跳：固化流程

起步流程只提醒、不拦人，你点了「改成规定」的那几步除外。有些活必须按顺序来，
比如没真跑过测试就不许说做完、没你批准就不许上线，这时就加一条**固化流程**：
模型只能一段一段往下走；某一段不该用的工具，它一用就会被拦下，并被告知为什么。

自带四条，挑一条加进来：

| 流程 | 分几段 | 管住什么 |
|---|---|---|
| `coding` | 探索 → 计划 → 实现 → 验证 → 评审 | 计划好之前不许改文件；没有真实的测试结果不许说做完；最后要你批准 |
| `dev` | 构建 → 评审 → 部署 → 上线 | 上线要你批准 |
| `matter` | 记下 → 待你定 → 实施 → 待验收 | 开工、验收都要你点头 |
| `video` | 剧本 → 素材 → 剪辑 → 出片 → 审片 → 发布 | 一段做完才进下一段 |

**怎么加**：在输入框里输入 `/gemworks add coding`（换成你要的那条的名字）。
它会把这条流程复制进项目的 `.geml/workflows/`。项目里还没有固化流程的话，
这条就成了默认流程，之后新开的工作项都按它走。

**怎么限定工具**：哪个工具算"改文件"、哪个算"跑测试"，写在 `.geml/tools.geml` 里。
自带的已经按 Claude Code 的工具写好了，比如 `Edit`、`Write` 算改文件，
`Bash(npm test)` 算跑测试。要改的话，打开看板的「工具」页签就地改。
没写进去的工具，从来不拦。

想改段落、改顺序，或者自己写一条，看 [docs/advanced.zh.md](https://github.com/geml-spec/gemworks/blob/main/docs/advanced.zh.md)；
另外三条的详细说明在 [docs/workflows.zh.md](https://github.com/geml-spec/gemworks/blob/main/docs/workflows.zh.md)。

## 命令行 · 开发 · 许可证

- **命令行**：`gemworks`（简写 `gwx`）在终端里看状态、推进阶段、导出记录，见 [docs/cli.zh.md](https://github.com/geml-spec/gemworks/blob/main/docs/cli.zh.md)。
- **开发**：项目布局、怎么构建和测试，见 [docs/development.zh.md](https://github.com/geml-spec/gemworks/blob/main/docs/development.zh.md)；
  现在有哪些功能、各在哪实现、为什么这样做，见 [docs/design.zh.md](https://github.com/geml-spec/gemworks/blob/main/docs/design.zh.md)。
- **许可证**：AGPL-3.0-only。只是使用，不用做任何事；改了代码再分发，
  或者让别人通过网络使用你改过的版本，就要按 AGPL 公开改过的源码。
