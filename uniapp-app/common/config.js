/**
 * 接口环境配置
 * 换电脑只需修改下面 LAN_ORIGIN 的 IP：
 * - H5：自动使用当前浏览器访问地址，无需修改。
 * - 微信开发者工具：自动使用 127.0.0.1，无需修改。
 * - 手机真机 / APP：使用 LAN_ORIGIN，需改成新电脑的局域网 IPv4。
 * 注意：正式发布需要使用已配置到小程序后台的 HTTPS 后端域名。
 */
// 云端部署地址（Railway）：App 默认连接云端，任何网络都可用；本地演示可在 App 内「服务器设置」改回局域网地址
const LAN_ORIGIN = "https://elms-web-production.up.railway.app";

// 自定义服务器（内网穿透/公网地址）：登录页「服务器设置」保存后优先使用
const CUSTOM_SERVER = uni.getStorageSync("elms_server") || "";

// 默认供手机真机、APP 及其他端使用。
let BASE_URL = CUSTOM_SERVER || LAN_ORIGIN;

// H5：无论通过 localhost 还是局域网 IP 打开，都自动连接同一主机的 3000 端口。
// #ifdef H5
BASE_URL = `${window.location.protocol}//${window.location.hostname}:3000`;
// #endif

// 微信小程序：开发者工具访问本机；真机预览使用自定义服务器或电脑局域网 IP。
// #ifdef MP-WEIXIN
const systemInfo = uni.getSystemInfoSync();
BASE_URL = CUSTOM_SERVER || (systemInfo.platform === "devtools"
  ? "http://127.0.0.1:3000"
  : LAN_ORIGIN);
// #endif

export { BASE_URL };
