const crypto = require('crypto');
const axios = require("axios");

/**
 * 循环左移 (32位)
 */
function rotl32(value, shift) {
    return ((value << shift) | (value >>> (32 - shift))) >>> 0;
}

/**
 * st 加密函数（HMAC-SHA1 + 混淆）
 * @param {string} data 待签名数据
 * @param {string} key 密钥
 * @returns {string} 加密后的签名字符串
 */
function st(data, key) {
    // === 1. HMAC-SHA1 签名 ===
    const hmac = crypto.createHmac('sha1', Buffer.from(key));
    hmac.update(Buffer.from(data));
    let signatureHex = hmac.digest('hex'); // 40位hex字符串

    // === 2. 每8字符分组 ===
    const chunks = signatureHex.match(/.{8}/g) || [];
    const xorKey = 23100;

    // === 3. 每组做 异或 + 循环左移 处理 ===
    const mixed = chunks.map(chunk => {
        let val = parseInt(chunk, 16);
        val ^= xorKey;              // 异或
        val = rotl32(val, 3);       // 循环左移3位
        return val.toString(16).padStart(8, '0');
    });

    // === 4. 拼接结果 ===
    return mixed.join('');
}

/**
 * 完全模仿 worker 逻辑
 * @param {string} input 输入字符串，例如 "hello world"
 * @returns {string} 输出加密结果
 */
function atWorkerLike(input) {
    // === 1. 拆分参数 ===
    const [r, c] = input.split(" ");
    const i = "x0_";
    const s = 7;
    const g = [90, 79, 72, 52, 56]; // 解码成 "SHA1"
    const p = [79, 84, 72, 74];     // 解码成 "HMAC"
    const d = g.map(t => String.fromCharCode(t - s)).join(""); // "SHA1"
    const a = p.map(t => String.fromCharCode(t - s)).join(""); // "HMAC"

    // === 2. 拼接明文 ===
    const l = r + c.split("").reverse().join("");

    // === 3. HMAC-SHA1 签名 ===
    const hmac = crypto.createHmac("sha1", Buffer.from(i));
    hmac.update(Buffer.from(l));
    let n = hmac.digest("hex");

    // console.log(n);

    // === 4. 每字节二次混淆 ===
    n = (n.match(/.{2}/g) || []).map( (t, h) => ((parseInt(t, 16) ^ h + 63) & 255).toString(16).padStart(2, "0")).join("");

    return n;
}

/**
 * 提交分数
 * @param {string} finger - ly-ueqqvpudbna3mm 头部参数
 * @param {string} atResult - zk-bcid-rrqm0kb 头部参数
 * @param {string|number} timestamp - ev-fbmlgocvf57s 头部参数
 * @param {string} jwt - token
 * @param {number} score - 分数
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

        const data = {
            score: score,
            token: jwt,
            nickname: nickname,
            clientGameTime: "0x957a86e1_x70"
        };

        const response = await axios.post(url, data, { headers });
        console.log("响应状态:", response.status);
        console.log("响应数据:", response.data);
    } catch (err) {
        console.error("请求出错:", err.message);
    }
}

/**
 * 发起 start-session 请求并获取 token
 * @returns {Promise<string>} 返回响应中的 token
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

        // POST 请求，body 为空
        const response = await axios.post(url, null, { headers });

        // 返回 token
        return response.data.token;
    } catch (err) {
        console.error("请求出错:", err.message);
        return null;
    }
}


// 配置
// 指纹固定获取自己浏览器的
// jwt需要自己手动获取某个时间开始的时间戳（因为虽然jwt可以复用但有时间限制）
const finger = "565934085"
const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdGFydFRpbWUiOjE3NTYzMTEwOTl9.U1pkGqI_4ubdg8l6IEZ0tkgeHg0ofGmLNy9U1z3G8Lw"
const jwtPayload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64").toString());

// 当前浏览器指纹
console.log("当前浏览器指纹：" + finger);
// 当前jwt payload
console.log("当前jwt payload：", jwtPayload);

// 获取时间戳
const timestamp = Math.floor(Date.now() / 1000);
console.log("当前时间戳：" + timestamp);
// 获取时间差
const timeDiff = timestamp - jwtPayload.startTime;
console.log("时间差：" + timeDiff + "s(分数保持在10倍左右，否则会触发反作弊)");
// 获取st加密结果
const stResult = st(timestamp + finger, "_0x");
console.log("第一层加密结果(st)：" + stResult);
// 获取at加密结果
const atResult = atWorkerLike(stResult + " " + finger);
console.log("第二层加密结果(at)：" + atResult);

// ==== 测试 ====
startSession(finger, atResult, timestamp).then(token => {
    console.log("获取到的 token:", token);
});

// submitScore(finger, atResult, timestamp, jwt, 66666.1145141919810, "Y5neKO114514").then(r => console.log(r));
submitScore(finger, atResult, timestamp, jwt, 43210.1145141919810, "B站_Y5neKO").then(r => console.log(r));

