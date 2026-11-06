# FPGAOL 批量提交助手

适用于 [FPGAOL](https://fpgaol.420labs.org/problems) 的 Tampermonkey 用户脚本，内置 Problem50 分类 Q3～Q47 的45题参考答案，支持按平台容量并发评测、暂停继续和进度恢复。

安装后只显示预检及操作面板，**点击“开始提交45题”才会产生真实提交记录**。

## 安装与使用

1. 在 Chrome 中安装并启用 Tampermonkey。
2. 从 [Greasy Fork 脚本页](https://greasyfork.org/zh-CN/scripts/603850-fpgaol-batch-submit-helper) 安装；也可使用 [GitHub 原始脚本](https://raw.githubusercontent.com/quantai1314/fpgaol-batch-submit/main/FPGAOL-Batch-Submit.user.js)。
3. 登录并打开 [FPGAOL 题目页](https://fpgaol.420labs.org/problems)。
4. 等待45题预检完成，核对账户与清单，再点击“开始提交45题”。
5. 如需中途停止，点击“暂停后续提交”。所有已提交任务收尾后，队列会停止。

刷新后会读取同一浏览器、同一账户和同一答案版本的保存进度。点击“继续未完成项”会先查询已有任务，再处理尚未提交的题目，不会重复提交本批已完成项。

并发数依据平台报告的空闲数和总容量动态调整，提交请求仍按题号发出。前一题正在判题时，可以继续提交其他题目；平台满载时自动等空位。点击暂停或发生限流、提交响应不明确等异常后停止新增提交，已取得任务 ID 的题目继续收尾。恢复时先查询全部已知任务，不会重提已完成项。

判题任务结束后，脚本会直接读取最新结果；结果暂未完整时，每秒自动重读，最多30秒。只有完整用例及明确的 PASS 都一致才记为通过。用例顺序差异不影响核对；持续缺项或矛盾仍会暂停并保留原任务 ID。45题完成后直接显示结束，官方列表刷新较慢不会阻塞已确认的判题结果。

## 功能

- 内置完整顶层及所需子模块，无需导入答案文件。
- 提交前核对当前官方接口及测试用例，使用正式评测模式和 Verilator。
- 一次点击启动整批：按平台实时空闲容量提交，多题同时评测，空出工作位后自动补下一题。
- 区分任务完成、PASS/FAIL、用例结果及平台官方通过状态。
- 支持暂停、继续和 JSON 结果导出，按账户及答案指纹保存进度。
- 同一账户的多个标签页不会并行启动两条队列。
- 登录失效、限流、后端不可用、请求或判题超时时暂停；提交响应丢失时先核查，避免直接重发。

## 覆盖范围与验证

仅覆盖 `problem50-p103`～`problem50-p147`，对应 Q3～Q47。答案与工具源码均公开，不会修改题目或官方测试用例，也不会自动生成或反复修改答案。

45份答案已分别通过本地 Icarus Verilog 编译；寄存器链、进位选择、同步复位、反馈触发器及边沿检测做过重点仿真。用户已反馈45题全部通过。脚本回归测试使用模拟接口，不会向 OJ 提交，运行命令为 `node --test tests/batch.test.cjs`。

## 数据与运行方式

- 仅匹配 `https://fpgaol.420labs.org/problems`，不加载第三方依赖，不发送分析统计数据。
- 代码仅在手动开始后提交给 FPGAOL。脚本不保存密码、Cookie 或 CSRF 凭证。
- 进度保存在该站点的浏览器本地存储中；不会上传至 GitHub 或 Greasy Fork。
- 页面关闭或电脑休眠后不会在浏览器后台继续队列；服务器可能继续完成已接收的当前任务。
- 如遇“提交状态待确认”，先核对提交记录，再绑定已创建的任务 ID，或确认该次未创建任务后恢复待提交。

## 维护与发布

`FPGAOL-Batch-Submit.user.js` 是脚本发布源文件。更新代码时同时增加元信息中的 `@version` 和运行时 `VERSION`。

GitHub `main` 分支用于同步 Greasy Fork，[GitHub Release](https://github.com/quantai1314/fpgaol-batch-submit/releases) 提供对应版本的用户脚本下载。仓库 webhook 指向 Greasy Fork 的同步接口，密钥只放在 GitHub webhook 配置中，不写入代码或文档。

许可证：[MIT](LICENSE)。
