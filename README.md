# 智慧自习室预约与管理系统

**Smart Study Room Reservation and Management System**

当前版本：`v1.0.0-postgresql`（见 [VERSION](VERSION)）

面向高校自习空间的预约与管理系统，由学生、教职工与管理员共同使用。系统把「找座 → 预约 → 扫码签到 → 使用结算 → 异常求助 → 核实处置 → 违规与申诉 → 记录与统计」串成一个可追踪的闭环：前端为 Vue 3 单页应用，后端为 Java 17 / Spring Boot 服务，数据库使用 PostgreSQL 17，Redis 承担限流与令牌撤销；前端构建产物直接打进后端 JAR，运行时只需一个 Java 进程。

| | |
|---|---|
| 后端 | Java 17 · Spring Boot 2.7.18 · Spring JDBC |
| 前端 | Vue 3 · Vite · Pinia · ECharts · Three.js |
| 存储 | PostgreSQL 17（Flyway 增量迁移）· Redis 7.2 |
| 入口 | <http://127.0.0.1:8080>（默认仅监听本机回环，可显式开启局域网监听） |
| 许可 | [MIT](LICENSE) |

## 目录

- [项目简介](#项目简介)
- [功能一览](#功能一览)
- [技术栈](#技术栈)
- [系统架构](#系统架构)
- [目录结构](#目录结构)
- [快速开始](#快速开始)
- [数据库](#数据库)
- [测试与验证](#测试与验证)
- [文档索引](#文档索引)
- [团队分工](#团队分工)

## 项目简介

自习空间是高校里最紧张的资源之一，实际使用中存在三类典型问题：满座时难以判断哪里还能约、座位图信息密集难以快速看清可约状态、预约权益与现场就座之间缺少衔接。本系统围绕这三类问题设计：

- **找得到**：按开始时间和学习时长筛选从所选时刻起连续可用的座位，并可在满足时间的座位中优先查看靠窗或插座座位；平面图、逐段列表与 3D 视图读取同一份计算结果。
- **看得懂**：座位编号、位置与可约时段在图上和列表中都可见，状态不依赖颜色单一表达。
- **管得住**：预约、签到、使用记录、资源变更、投诉、违规、限制与申诉各有明确状态与失败反馈；关键动作与操作理由留痕，越权与冲突在服务端拒绝。

时间规则统一以校园时区 `Asia/Shanghai` 为准：可预约日期为校园自然日当天及后两天（D、D+1、D+2），起止取整分钟、单次至少 30 分钟，`24:00` 表示所选日的右开边界。开始时间可手动输入或下拉选择（08:00—22:00）；筛查要求从所选开始时间起连续满足学习时长；可选靠窗/插座偏好，偏好只做次级排序、不隐藏仍满足时间的座位。座位提示仍可查看全部空闲片段。系统不设单次或每日累计时长上限，也不提供自动分配与新增候补入口。

## 功能一览

| 编号 | 模块 | 主要内容 |
|---|---|---|
| F01 | 校园账号与权限 | 学生 / 教职工 / 管理员三种角色；账号维护与 CSV 批量导入；本人联系方式维护；JWT 登录、登录限流与服务端权限强制；关键动作审计 |
| F02 | 资源与开放安排 | 楼栋、楼层、空间与座位的维护和启停；星期分段开放窗口、日期整日例外与临时停用共同决定合法开放区间；容量按实际可用座位计算 |
| F03 | 预约生命周期 | 创建、开始前取消、本人扫码签到、提前结束与到期自动结算；未签到与主动放弃的统一处理；每预约唯一使用记录 |
| F04 | 预约选座 | 先选图书馆、楼层、区域与日期，再输入开始时间（08:00—22:00）与学习时长；只保留从所选开始时间起连续满足时长的座位，冲突或不连续座位灰显不可点；靠窗/插座偏好次级优先；查询为快照，提交时服务端重新校验 |
| F05 | 资源变更善后 | 管理端修改资源前先看影响清单，确认后按管理原因取消受影响预约；使用中预约按确认时刻结算，操作幂等且不记用户违规 |
| F06 | 投诉核实反馈 | 座位被占求助与一般服务投诉；设施报修由系统按影响范围和安全风险自动定1—5级，管理端按级别查看；最多三张受控图片材料；不可覆盖的核实记录、正式反馈与确认期，逾期自动结案；受理与首次反馈有处理目标 |
| F07 | 信誉分与预约限制 | 每条有效违规扣 10 分。首条满 15 天恢复。首条到期前出现第二条，将从第二条登记起限制新预约 15 天。支持到期恢复、申诉重算及历史查询 |
| F08 | 申诉与签到纠错 | 本人在真实违规通知后 7 天内提交申诉；管理员只读预览后审核，同意时撤销原违规并按原批次重算；异常情况下的核实补签 |
| F09 | 使用评价 | 本人对已结算的真实使用评价 1—5 星；管理员回复或有理由隐藏；登录角色可查看服务端白名单过滤后的匿名公开内容 |
| F10 | 记录与消息查询 | 本人与管理记录的服务端条件筛选与稳定分页；站内消息分类筛选、已读标记与真实业务跳转；管理审计只读安全投影 |
| F11 | 统计与整体验收 | 统一统计快照与近七日趋势、热力图；页面可见时每 10 秒刷新且失败保留上次数据；S01—S31 整体工程验收 |
| F12 | 局域网接入与共同预约 | 一台设备作主机、同一局域网其他设备经内网地址登录同一系统；共享同一份座位与预约数据；管理端展示接入地址/二维码、最近在线设备与各空间占座聚合；可选 HTTPS + 本地 CA 让手机摄像头扫码可用；预约规则与权限不变 |
| F13 | 批量生成座位二维码 | 管理员一次为所有缺少座位码的座位补齐当前二维码，已有码座位跳过且不改写；与单座位首次生成同格式，可重复执行且幂等 |

各功能的规则边界、状态模型与验证记录见 `docs/features/Fxx-*/` 下的两份方案。

## 技术栈

| 层次 | 选型 | 说明 |
|---|---|---|
| 后端 | Java 17、Spring Boot 2.7.18、Spring JDBC、Validation、Spring Data Redis | REST 接口、业务规则与数据访问；`Store` 是唯一 SQL 入口 |
| 数据库 | PostgreSQL 17（`postgres:17-alpine`），JDBC 驱动 42.7.14 | 开发库与测试库分离，`127.0.0.1:5433` |
| 结构管理 | Flyway 10.20.1（`flyway-core` + `flyway-database-postgresql`） | V1—V32 增量迁移；校验开启、禁止 clean |
| 缓存与限流 | Redis 7.2 | 登录限流、预约限流与注销令牌撤销；3 号库、键前缀 `studyroom-java:` |
| 认证与口令 | `com.auth0:java-jwt` 4.4.0（HMAC256，有效期 7 天）、BCrypt | 令牌签发与校验、口令哈希 |
| 二维码 | ZXing core 3.5.4（后端生成 PNG）、`@zxing/browser` 0.2.1（图片解码）、`qr-scanner` 1.4.2（移动端摄像头） | 每座位当前码，用于签到核验座位身份；摄像头优先使用浏览器 BarcodeDetector，回退 Worker+ZXing |
| 数据导入 | Apache Commons CSV 1.14.1 | 校园用户批量导入的模板、预览与确认 |
| 前端 | Vue 3.5、vue-router 5、Pinia 4、Axios、ECharts 6、Three.js、GSAP | 单页应用、角色路由守卫、2D/3D 座位图与统计图表 |
| 构建与测试 | Maven 3.6+、Vite 8、Node 24+、Python 3.12+ | 后端 JUnit + 真实 PostgreSQL/Redis 集成测试；前端 `node --test`；脚本自测 |

## 系统架构

应用分为四层，业务规则只在业务层实现一次，查询与提交共用同一套判定：

1. **表现层**：`frontend/` 的 Vue 3 单页应用，vue-router 负责路由与角色守卫，Pinia 管理状态，Axios 统一封装请求（`baseURL='/api'`、注入 Bearer 令牌、统一拆包与错误提示，401 注销并跳转登录）。构建产物 `frontend/dist` 打包进 JAR 的 `static/`，运行时无需另起 Node 服务。
2. **接口层**：`backend/src/main/java/cn/studyroom/` 下 22 个 `*Controller`，统一前缀 `/api`，返回 `{code, message, data}` 信封；参数类异常 400、上传超限 413、唯一键与外键冲突按 SQLState 转 409，其余 500 并记日志。
3. **业务层**：`AuthService`、`UserService`、`UserImportService`、`ResourceService`、`OpeningScheduleService`、`BookingService`、`UsageService`、`AvailabilityService`、`ResourceChangeService`、`Complaint*Service`、`RestrictionPolicy` / `RestrictionWorkflow`、`ViolationService`、`AppealService` / `AppealReviewService`、`ReviewService`、`SeatCodeService`、`AttachmentService`、`NotificationService`、`AuditService`、`StatsService` 等，集中承载时长、日期、开放、冲突、资格与时限规则。
4. **数据访问与存储层**：`Store.java` 封装 `JdbcTemplate`，是 SQL 与行映射的唯一入口（并对 PostgreSQL `TIME` 的 `24:00:00` 做保真读取）；结构由 Flyway 管理，Redis 用于限流与令牌撤销，审计与通知随原业务事务一起提交。

```text
┌──────────────────────────────────────────────────────────────────────┐
│ 浏览器：Vue 3 单页应用（frontend/dist 已装入 JAR 的 static/）           │
│ vue-router 路由与角色守卫 · Pinia · Axios(/api) · ECharts · Three.js   │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ HTTP JSON（snake_case 字段，Bearer 令牌）
┌──────────────────────────────▼───────────────────────────────────────┐
│ Spring Boot 2.7.18（Java 17），默认监听 127.0.0.1:8080，可按需开启局域网监听 │
│ WebSecurity 拦截器：health/OPTIONS 放行；登录按 IP 限 10 次/60 秒；     │
│ 其余需 Bearer 令牌；/api/admin/** 与 /api/stats/** 强制 admin；        │
│ 预约写操作限 2 次/秒                                                   │
│ 22 个 Controller · Service 层业务规则 · Store 唯一 SQL 入口            │
│ 定时任务：预约生命周期 10s · 投诉目标 60s · 确认期 60s · 材料清理 600s  │
│ 时区统一 Asia/Shanghai                                                │
└───────┬───────────────────────────────────────┬──────────────────────┘
        │ JDBC（PostgreSQL JDBC 42.7.14）        │ Redis（3 号库）
┌───────▼──────────────────────────────┐ ┌──────▼───────────────────────┐
│ PostgreSQL 17（postgres:17-alpine）   │ │ Redis 7.2                    │
│ 127.0.0.1:5433                       │ │ 键前缀 studyroom-java:       │
│ 开发库 studyroom_java                 │ │ · 登录 / 预约限流            │
│ 测试库 studyroom_java_test            │ │ · 注销令牌撤销标记           │
│ Flyway V1—V32 增量迁移                │ └──────────────────────────────┘
│ 写事务先锁定 booking_mutex 固定行      │
└──────────────────────────────────────┘
```

写事务串行化：所有预约、状态流转与资源写事务先对 `booking_mutex` 固定行执行 `SELECT ... FOR UPDATE`，再校验冲突并写入；失败时预约、流水与通知同事务回滚。该设计适应单机教学与验收场景，不作为高并发容量结论。

## 目录结构

```text
Smart-Study-Room/
├── backend/                     # Java 17 / Spring Boot 服务端
│   ├── src/main/java/cn/studyroom/     # 71 个类：Controller / Service / Policy / Store
│   ├── src/main/resources/
│   │   └── db/migration/               # Flyway V1—V32 增量迁移
│   └── src/test/java/cn/studyroom/     # 单元与真实 PostgreSQL / Redis 集成测试
├── frontend/                    # Vue 3 单页应用
│   ├── src/{api,components,composables,config,layouts,router,stores,styles,views}/
│   ├── tests/                          # node --test 前端测试
│   └── vite.config.js
├── database/init/               # 容器首次初始化脚本（创建测试库）
├── scripts/                     # 环境部署、构建启停、仓库检查、HTTP 联调与性能采样
├── docs/                        # 需求、功能方案、验证记录与证据
│   ├── features/Fxx-*/                 # 每项功能一份架构方案 + 一份代码实施方案
│   ├── requirements/  reports/  evidence/
│   └── README.md                       # 文档索引与唯一来源
├── .github/                     # CI 工作流与仓库规则
├── docker-compose.yml           # PostgreSQL 17（可选 Redis 实例）
├── AGENTS.md  CONTRIBUTING.md   # 开发与协作约定
└── VERSION
```

## 快速开始

### 环境要求

| 软件 | 版本 | 用途 |
|---|---|---|
| JDK | 17 | 后端编译与运行 |
| Maven | 3.6+ | 后端依赖解析、测试与打包 |
| Node.js | 24+ | 前端依赖安装、构建与测试 |
| Python | 3.12+ | 仓库检查、HTTP 联调与性能脚本（仅用标准库） |
| Docker Desktop | 能运行 Linux 容器 | PostgreSQL 17 容器（Redis 可选） |
| 浏览器 | 支持 ES2020+ | 页面访问与验收 |

### 首次部署

```powershell
git clone https://github.com/1xiaoyueryuer/Smart-Study-Room.git
cd Smart-Study-Room

# 1. 生成数据库随机口令与本地配置，并启动 PostgreSQL 容器（可重复运行，不清空数据、不轮换口令）
./scripts/SetupPostgres.ps1

# 2. 构建前端与后端并启动（首次会自动构建，产物位于 .local/server.jar）
./scripts/Start.ps1
```

打开 <http://127.0.0.1:8080> 即可使用。应用默认仅监听本机回环地址，这是有意的安全默认设置。

### 局域网多设备访问（可选，F12）

需要让同一局域网内的其他设备（手机、平板、另一台电脑）共同使用同一套系统时：

1. 在主机 `.local/application-local.properties` 增加 `server.address=0.0.0.0`，或启动前设置环境变量 `STUDYROOM_SERVER_ADDRESS=0.0.0.0`；重启服务。
2. 主机登录后打开“局域网”页，页面会显示可访问的内网地址、二维码、最近在线设备与共享座位看板；其他设备连接同一 Wi‑Fi 后扫码或输入该地址，使用各自校园账号登录。
3. 所有设备共用同一份座位与预约数据；同一座位同一时段并发提交时，只有一方成功，另一方会看到冲突提示。撤回该配置并重启即恢复仅本机访问。

### 手机摄像头与可选 HTTPS

手机浏览器只在 **HTTPS 或 localhost** 下允许 `getUserMedia` 摄像头权限；用 `http://局域网IP` 打开时不会弹权限框。默认的 HTTP 模式仍可上传座位码图片；需要使用手机摄像头时：

1. 生成一张包含局域网 IP 的本地 CA 与服务器证书（SAN 例：`IP:192.168.43.111,IP:127.0.0.1,DNS:localhost`），导出 PKCS12。
2. 在 `.local/application-local.properties` 或环境变量中开启：

   ```properties
   server.ssl.enabled=true
   server.ssl.key-store=file:C:/absolute/path/server.p12
   server.ssl.key-store-password=CHANGE_ME
   server.ssl.key-store-type=PKCS12
   server.ssl.key-alias=studyroom
   ```

   或使用 `STUDYROOM_SSL_ENABLED`、`STUDYROOM_SSL_KEY_STORE`、`STUDYROOM_SSL_KEY_STORE_PASSWORD`、`STUDYROOM_SSL_KEY_STORE_TYPE`、`STUDYROOM_SSL_KEY_ALIAS`。

   如果手机 HTTPS 是另一个实例（例如桌面管理页在 HTTP 8081、手机端在 HTTPS 8443），在桌面实例的本地配置增加 `studyroom.mobile-url=https://192.168.43.111:8443`（或环境变量 `STUDYROOM_MOBILE_URL`），局域网页的“手机端扫码地址”和二维码就会指向该 HTTPS 地址；不配置时仍使用当前服务自身地址。

3. 重启后使用 `https://主机IP:端口` 打开；管理端“局域网”页的接入地址和二维码会自动变为 https（独立手机端实例见上条 `studyroom.mobile-url`）。
4. 手机安装并信任本地 CA 后再打开 HTTPS 地址：Android 在“设置 → 安全 → 加密与凭据 → 安装证书 → CA 证书”；iOS 安装描述文件后在“关于 → 证书信任设置”启用完全信任。建议使用 Chrome/Safari，微信内置浏览器可能不支持摄像头。摄像头扫码使用 GitHub 项目 [qr-scanner](https://github.com/nimiq/qr-scanner)（移动端优先 BarcodeDetector，回退 Worker+ZXing）；图片上传仍由既有 ZXing 在本机解码。

公共 CA 不能为私有 IP 签发证书，所以局域网场景需要本地 CA 手动信任；CA 私钥只放 `.local/` 或独立 secrets 目录，不提交、不外传。该模式面向教学演示，不替代正式证书、反向代理、HTTPS 公网防护或校园统一认证。

本机凭据（数据库口令、JWT 密钥）只保存在被 `.gitignore` 忽略的 `.local/` 目录中，不随仓库提交；如需手工调整，可复制 `application-local.example.properties` 到 `.local/application-local.properties` 后修改。

### 内置账号与演示数据

| 角色 | 账号 | 口令 |
|---|---|---|
| 模拟管理员 | `202630001` | `admin123` |
| 模拟学生 | `202600001`—`202600040` | `123456` |

学生与教职工校园编号按本项目当前规则校验，并同时作为登录名。内置演示管理员编号为 `202630001`；演示账号仅用于本机教学运行，不代表真实校园身份。真实账号应由管理员根据可靠校园资料建立。

首次启动时，种子数据会写入示例图书馆3层×A/B/C/D共12个模拟空间、288个座位及近14天的模拟历史记录（带 `demo_seed` 来源标记，仅用于演示与验收）。可通过 `STUDYROOM_SEED=false` 关闭。

### 日常开发

```powershell
./scripts/Build.ps1        # 前端 npm ci + build，后端 mvn test package
./scripts/Stop.ps1         # 停止 Java 进程（不关闭共享的数据库与 Redis）
./scripts/Start.ps1        # 重新启动
```

前端热更新（可选）：在 `frontend/` 执行 `npm ci` 与 `npm run dev`，访问 <http://127.0.0.1:5173>，`/api` 自动代理到后端 8080 端口。

常用环境变量：`STUDYROOM_HOST_PORT`（应用端口，默认 8080）、`STUDYROOM_SERVER_ADDRESS`（监听地址，默认 127.0.0.1；局域网访问改为 0.0.0.0）、`STUDYROOM_DB_URL` / `_USERNAME` / `_PASSWORD`、`STUDYROOM_REDIS_HOST` / `_PORT` / `_PASSWORD` / `_DATABASE`、`STUDYROOM_JWT_SECRET`（必填，≥32 字符随机串）、`STUDYROOM_SEED`、`STUDYROOM_SCHEDULER_ENABLED`、`STUDYROOM_SSL_ENABLED` / `STUDYROOM_SSL_KEY_STORE` / `STUDYROOM_SSL_KEY_STORE_PASSWORD` / `STUDYROOM_SSL_KEY_STORE_TYPE` / `STUDYROOM_SSL_KEY_ALIAS`（可选 HTTPS）、`STUDYROOM_MOBILE_URL`（可选，管理页二维码/接入地址指向独立手机端地址）、`STUDYROOM_MAVEN`（指定 `mvn.cmd` 路径）。

若本机没有名为 `my-redis` 的 Redis 容器，可改用 `docker compose --profile extra-redis up -d redis` 另起 6380 实例并同步修改本地配置，或连接自行管理的 Redis 7.x；`./scripts/Start.ps1 -SkipContainers` 可跳过容器启动。

## 数据库

| 项目 | 配置 |
|---|---|
| 容器编排 | `docker-compose.yml`，项目名 `studyroom-java`，服务 `db` |
| 镜像 / 实际版本 | `postgres:17-alpine` / PostgreSQL 17.11 |
| 地址 | `127.0.0.1:5433`（容器内 5432） |
| 开发库 / 测试库 | `studyroom_java` / `studyroom_java_test` |
| 持久化卷 | `studyroom-java_studyroom-postgres` |
| 连接池 | HikariCP，最大 12 连接，超时 10 秒 |
| 上传限制 | 单文件 6 MB、单请求 7 MB |
| 时区 | `Asia/Shanghai`（Jackson 与业务规则一致） |

数据库结构由 Flyway 增量迁移管理，当前仓库包含 V1—V32 共 32 个迁移脚本，覆盖账号与权限、资源与开放安排、预约与使用、通知与审计、投诉与受控材料、自动报修分级与规则版本、违规、信誉分与预约限制、申诉、评价等业务。迁移策略为 `baseline-on-migrate=false`、`clean-disabled=true`、`validate-on-migrate=true`；若需接管一个结构已存在但没有迁移历史的非空数据库，默认拒绝启动，需在停服务并备份后由操作人显式使用 `--studyroom.migration.adopt-legacy=true` 一次性接管（程序核对结构与 V1 一致后才建立基线）。

测试与联调只使用 `studyroom_java_test`：集成测试、HTTP 联调与性能脚本都会先核对健康响应中的实际库名，不允许指向开发库或清空全局 Redis。

## 测试与验证

```powershell
# 后端全量：单元测试 + 真实 PostgreSQL / Redis 集成测试 + 迁移测试 + 打包
./scripts/Build.ps1 -Integration

# 前端单元测试与构建
node --experimental-vm-modules --test frontend/tests/*.test.js
npm run build            # 在 frontend/ 目录

# 仓库规范检查
python scripts/check_repository.py
python -m unittest discover -s scripts/tests -v

# HTTP 联调（先在 8081 启动一个明确连接测试库的独立服务）
python scripts/api_smoke.py

# 教学性能采样
python scripts/teaching_performance.py
```

最近一次整体验收（2026-11-20，v0.27）的实际结果：

| 范围 | 结果 |
|---|---|
| 后端 | 单次完整 `package` 594 项通过、0 失败/0 错误/0 跳过 |
| 前端 | Node 291 / 291 通过，Vite production build 通过 |
| 脚本 | 20 / 20 通过 |
| 真实 HTTP 联调 | 93 / 93 通过（8081 独立 `studyroom_java_test`） |
| 真实浏览器 | 预约成功、报修自动3级、管理合并列表/级别筛选/三段式弹窗、受理转处理中、权限与异常提示通过 |
| 教学性能（S31历史批次） | 1000 座地图查询 20/20，p95 ≈ 208 ms；预约提交 20/20，p95 ≈ 119 ms，均在 2 秒目标内 |

S31 的 565/319/94 是历史批次，不与本轮 594/291/93 相加。批次、失败样本、环境与脱敏证据见 [验证记录](docs/VALIDATION.md) 与 `docs/evidence/`。上述数字为单机、单客户端、教学规模下的实测结果，不代表校园高并发容量；真实校园身份接入与部署、手机实扫到场、真实网络故障与现场排班协调等仍需另行验证。

## 文档索引

| 位置 | 用途 |
|---|---|
| [docs/README.md](docs/README.md) | 文档索引与唯一来源说明 |
| [docs/requirements/01_需求规格说明书.md](docs/requirements/01_需求规格说明书.md) | 正式需求规格说明书（FR / BR / AC 编号来源） |
| [F12 局域网接入与共同预约](docs/features/F12-局域网共同预约/局域网共同预约功能架构方案.md) | 局域网多设备接入、在线设备与共享看板的规则、接口与验证记录 |
| [F13 批量生成座位二维码](docs/features/F13-批量生成座位二维码/批量生成座位二维码功能架构方案.md) | 批量补齐缺失座位码的接口、幂等、审计与验证记录 |
| [docs/features/](docs/features/) | 每项功能的架构方案与代码实施方案 |
| [docs/VALIDATION.md](docs/VALIDATION.md) | 工程验证记录与实际批次 |
| [docs/evidence/](docs/evidence/) | 脱敏验证证据与索引 |
| [docs/BASELINE-v1.0.0-postgresql.md](docs/BASELINE-v1.0.0-postgresql.md) | 首个 PostgreSQL 基线的范围与验证 |
| [docs/reports/](docs/reports/) | 需求分析质量验证报告与 AI 智能体使用验证报告 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 分支、提交与审核流程 |
| [AGENTS.md](AGENTS.md) | 团队协作与开发约定 |

## 团队分工

本组 4 人，各自一个固定分支，详见 [团队分工](docs/团队分工.md)：

| 角色 | 成员 | 固定分支 | 主责方向 |
|---|---|---|---|
| A | 吴妍萱 | `member/a` | 前端、原型与页面交互 |
| B | 潘烨东 | `member/b` | 预约核心、权限与业务接口 |
| C | 张连君 | `member/c` | 配套业务与数据规则 |
| D | 潘煜（[@1xiaoyueryuer](https://github.com/1xiaoyueryuer)） | `member/d` | 工程、测试集成、仓库协调与第一审核 |

## 许可

本项目采用 MIT 许可证，详见 [LICENSE](LICENSE)。
