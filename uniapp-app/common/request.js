import { BASE_URL } from "./config";

const TOKEN_KEY = "elms_token";
const USER_KEY = "elms_user";

function getToken() {
  return uni.getStorageSync(TOKEN_KEY) || "";
}

function setToken(token) {
  if (token) uni.setStorageSync(TOKEN_KEY, token);
}

function getUser() {
  return uni.getStorageSync(USER_KEY) || null;
}

function setUser(user) {
  if (user) uni.setStorageSync(USER_KEY, user);
}

function clearSession() {
  uni.removeStorageSync(TOKEN_KEY);
  uni.removeStorageSync(USER_KEY);
}

/**
 * 统一请求封装：对齐后端 { code: 0, data } / { code, msg } 结构
 * @param {string} method GET/POST/PUT/DELETE
 * @param {string} url    以 /api 开头的路径
 * @param {object} body   请求体
 */
function request(method, url, body) {
  return new Promise((resolve, reject) => {
    const header = { "Content-Type": "application/json" };
    const token = getToken();
    if (token) header["Authorization"] = "Bearer " + token;

    uni.request({
      url: BASE_URL + url,
      method: method || "GET",
      data: body || {},
      header,
      timeout: 15000,
      success: (res) => {
        const j = res.data || {};
        if (res.statusCode === 401) {
          clearSession();
          uni.showToast({ title: "登录已失效，请重新登录", icon: "none" });
          uni.reLaunch({ url: "/pages/login/login" });
          return reject(new Error(j.msg || "未登录"));
        }
        if (res.statusCode < 200 || res.statusCode >= 300 || j.code !== 0) {
          return reject(new Error(j.msg || "请求失败 " + res.statusCode));
        }
        resolve(j.data);
      },
      fail: (err) => {
        reject(new Error(err.errMsg || "网络连接失败，请检查后端是否启动"));
      }
    });
  });
}

/**
 * 文件上传（兼容小程序与 APP）
 * @param {string} url  上传接口
 * @param {string} filePath 本地文件路径
 * @param {string} name 表单字段名，后端 multer 用 "file"
 */
function uploadFile(url, filePath, name) {
  return new Promise((resolve, reject) => {
    const token = getToken();
    uni.uploadFile({
      url: BASE_URL + url,
      filePath,
      name: name || "file",
      header: token ? { Authorization: "Bearer " + token } : {},
      success: (res) => {
        let j = {};
        try { j = JSON.parse(res.data); } catch (e) { j = { code: res.statusCode, msg: "上传返回解析失败" }; }
        if (res.statusCode < 200 || res.statusCode >= 300 || j.code !== 0) {
          return reject(new Error(j.msg || "上传失败"));
        }
        resolve(j.data);
      },
      fail: (err) => reject(new Error(err.errMsg || "上传失败"))
    });
  });
}

/** 把后端相对路径 /uploads/xxx 拼成可访问完整地址 */
function fullUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  return BASE_URL + (path.startsWith("/") ? path : "/" + path);
}

export {
  BASE_URL,
  getToken,
  setToken,
  getUser,
  setUser,
  clearSession,
  request,
  uploadFile,
  fullUrl
};
