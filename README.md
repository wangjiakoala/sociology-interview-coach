# 社会学访谈智能体

使用 Node.js 24、pnpm 9 和可写的持久磁盘。两个终端分别从项目根目录启动。

## 本地 AI
将完整版中的 Qwen3 模型放在 work/local-ai/qwen.gguf，源码包和 Git 仓库不含权重。
SHA256 为 061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a。

```sh
cd work/local-ai
pnpm install --frozen-lockfile
node server.mjs
```

## 学生端和教师端
先在 work/preview/.env.local 设置 TEACHER_LOGIN_CODE 为自选六位数字。打包版关闭了默认教师验证码。

```sh
cd work/preview
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

打开 http://127.0.0.1:3187/login 。首次使用建立空数据库。账号、照片、课堂材料和部署注意事项见 [登录说明](work/preview/登录说明.md)。仅供本机测试。
