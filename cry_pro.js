const crypto = require('crypto');
const axios = require("axios");
const fs = require('fs');
const path = require('path');

// 日志配置
const logFile = path.join(__dirname, 'score_submission.log');

/**
 * 写入日志到文件和控制台
 * @param {string} message 日志消息
 * @param {string} level 日志级别 (info, warn, error)
 */
function log(message, level = 'info') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}\n`;

    // 输出到控制台
    if (level === 'error') {
        console.error(logMessage.trim());
    } else if (level === 'warn') {
        console.warn(logMessage.trim());
    } else {
        console.log(logMessage.trim());
    }

    // 写入文件
    fs.appendFileSync(logFile, logMessage);
}

/**
 * 循环左移 (32位)
 */
function rotl32(value, shift) {
    return ((value << shift) | (value >>> (32 - shift))) >>> 0;
}

/**
 * st 加密函数（HMAC-SHA1 + 混淆）
 */
function st(data, key) {
    const hmac = crypto.createHmac('sha1', Buffer.from(key));
    hmac.update(Buffer.from(data));
    let signatureHex = hmac.digest('hex');

    const chunks = signatureHex.match(/.{8}/g) || [];
    const xorKey = 23100;

    const mixed = chunks.map(chunk => {
        let val = parseInt(chunk, 16);
        val ^= xorKey;
        val = rotl32(val, 3);
        return val.toString(16).padStart(8, '0');
    });

    return mixed.join('');
}

/**
 * 完全模仿 worker 逻辑
 */
function atWorkerLike(input) {
    const [r, c] = input.split(" ");
    const i = "x0_";
    const s = 7;
    const g = [90, 79, 72, 52, 56];
    const p = [79, 84, 72, 74];
    const d = g.map(t => String.fromCharCode(t - s)).join("");
    const a = p.map(t => String.fromCharCode(t - s)).join("");

    const l = r + c.split("").reverse().join("");

    const hmac = crypto.createHmac("sha1", Buffer.from(i));
    hmac.update(Buffer.from(l));
    let n = hmac.digest("hex");

    n = (n.match(/.{2}/g) || []).map( (t, h) => ((parseInt(t, 16) ^ h + 63) & 255).toString(16).padStart(2, "0")).join("");

    return n;
}

/**
 * 提交分数
 */
async function submitScore(finger, atResult, timestamp, jwt, score, nickname) {
    try {
        const url = "https://api.xiaommx.cn/no-use/library-itch/submit-score";

        const headers = {
            "Host": "api.xiaommx.cn",
            "Connection": "keep-alive",
            "ly-ueqqvpudbna3mm": finger,
            "sec-ch-ua-platform": "\"macOS\"",
            "sec-ch-ua": "\"Not;A=Brand\";v=\"99\", \"Google Chrome\";v=\"139\", \"Chromium\";v=\"139\"",
            "sec-ch-ua-mobile": "?0",
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36",
            "content-type": "application/json",
            "zk-bcid-rrqm0kb": atResult,
            "ev-fbmlgocvf57s": timestamp,
            "Accept": "*/*",
            "Origin": "https://xiaommx.cn",
            "Sec-Fetch-Site": "same-site",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Dest": "empty",
            "Referer": "https://xiaommx.cn/",
            "Accept-Encoding": "gzip, deflate, br, zstd",
            "Accept-Language": "zh-CN,zh;q=0.9"
        };

        // 最高分为99999
        if (score > 99999) {
            score = 99999;
        }

        const data = {
            score: score,
            token: jwt,
            nickname: nickname,
            clientGameTime: "0x957a86e1_x70"
        };

        const response = await axios.post(url, data, { headers });

        if (response.data && response.data.score !== undefined) {
            return {
                success: true,
                currentScore: response.data.score,
                data: response.data
            };
        } else {
            return {
                success: false,
                error: "响应中没有分数信息",
                data: response.data
            };
        }
    } catch (err) {
        return {
            success: false,
            error: err.message,
            response: err.response ? err.response.data : null
        };
    }
}

/**
 * 发起 start-session 请求并获取 token
 */
async function startSession(finger, atResult, timestamp) {
    try {
        const url = "https://api.xiaommx.cn/no-use/library-itch/start-session";

        const headers = {
            "Host": "api.xiaommx.cn",
            "Connection": "keep-alive",
            "ly-ueqqvpudbna3mm": finger,
            "sec-ch-ua-platform": "\"macOS\"",
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36",
            "sec-ch-ua": "\"Not;A=Brand\";v=\"99\", \"Google Chrome\";v=\"139\", \"Chromium\";v=\"139\"",
            "zk-bcid-rrqm0kb": atResult,
            "ev-fbmlgocvf57s": timestamp,
            "sec-ch-ua-mobile": "?0",
            "Accept": "*/*",
            "Origin": "https://xiaommx.cn",
            "Sec-Fetch-Site": "same-site",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Dest": "empty",
            "Referer": "https://xiaommx.cn/",
            "Accept-Encoding": "gzip, deflate, br, zstd",
            "Accept-Language": "zh-CN,zh;q=0.9"
        };

        const response = await axios.post(url, null, { headers });
        return {
            success: true,
            token: response.data.token
        };
    } catch (err) {
        return {
            success: false,
            error: err.message,
            response: err.response ? err.response.data : null
        };
    }
}

/**
 * 解析JWT获取payload
 */
function parseJwt(token) {
    try {
        const base64Payload = token.split('.')[1];
        const payload = Buffer.from(base64Payload, 'base64').toString();
        return JSON.parse(payload);
    } catch (e) {
        return null;
    }
}

/**
 * 生成加密参数
 */
function generateAuthParams(finger, jwt) {
    const timestamp = Math.floor(Date.now() / 1000);
    const stResult = st(timestamp + finger, "_0x");
    const atResult = atWorkerLike(stResult + " " + finger);

    return {
        timestamp,
        stResult,
        atResult
    };
}

/**
 * 主循环函数
 */
async function mainLoop() {
    const finger = "3417765822"; // 浏览器指纹
    let jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdGFydFRpbWUiOjE3NTYzMTEwOTl9.U1pkGqI_4ubdg8l6IEZ0tkgeHg0ofGmLNy9U1z3G8Lw"; // 初始JWT
    const nickname = "痒警员我策你马"; // 昵称

    let highestScore = 0;
    let consecutiveFailures = 0;
    let jwtPayload = parseJwt(jwt);

    if (!jwtPayload) {
        log("初始JWT无效，请检查", "error");
        return;
    }

    log(`程序启动，初始JWT开始时间: ${new Date(jwtPayload.startTime * 1000).toLocaleString()}`);
    log(`浏览器指纹: ${finger}`);
    log(`昵称: ${nickname}`);

    // 无限循环，每5秒提交一次
    while (true) {
        try {
            // 生成认证参数
            const authParams = generateAuthParams(finger, jwt);

            // 计算分数 (当前时间戳 - jwt开始时间) * 10 + 固定小数
            const timeDiff = Math.floor(Date.now() / 1000) - jwtPayload.startTime;
            const score = (timeDiff-1) * 10 + 0.1145141919810;

            log(`准备提交分数: ${score.toFixed(6)} (时间差: ${timeDiff}s)`);

            // 提交分数
            const submitResult = await submitScore(
                finger,
                authParams.atResult,
                authParams.timestamp,
                jwt,
                score,
                nickname
            );

            if (submitResult.success) {
                consecutiveFailures = 0; // 重置失败计数

                // 更新最高分
                if (submitResult.currentScore > highestScore) {
                    highestScore = submitResult.currentScore;
                    log(`新高分达成: ${highestScore}`, 'warn');
                } else {
                    log(`提交成功，当前分数: ${submitResult.currentScore}, 最高分: ${highestScore}`);
                }
            } else {
                consecutiveFailures++;
                log(`提交失败 (${consecutiveFailures}/3): ${submitResult.error}`, 'error');

                // 如果连续失败3次，尝试获取新token
                if (consecutiveFailures >= 3) {
                    log("连续3次提交失败，尝试获取新token...", 'warn');

                    const sessionResult = await startSession(finger, authParams.atResult, authParams.timestamp);

                    if (sessionResult.success) {
                        jwt = sessionResult.token;
                        jwtPayload = parseJwt(jwt);

                        if (jwtPayload) {
                            log(`获取新token成功，开始时间: ${new Date(jwtPayload.startTime * 1000).toLocaleString()}`);
                            consecutiveFailures = 0; // 重置失败计数
                        } else {
                            log("新token解析失败", 'error');
                        }
                    } else {
                        log(`获取新token失败: ${sessionResult.error}`, 'error');
                    }
                }
            }

            // 等待5秒
            await new Promise(resolve => setTimeout(resolve, 5000));
        } catch (error) {
            log(`主循环发生未知错误: ${error.message}`, 'error');
            // 等待5秒后继续
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }
}

// 启动程序
log("分数提交系统启动");
mainLoop().catch(error => {
    log(`程序异常退出: ${error.message}`, 'error');
});
