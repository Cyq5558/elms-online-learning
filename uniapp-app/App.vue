<script>
import { getToken, getUser, BASE_URL } from "./common/request";

export default {
  onLaunch() {
    // 已登录则直接进工作台，未登录留在登录页
    if (getToken() && getUser()) {
      uni.reLaunch({ url: "/pages/home/home" });
    } else {
      uni.reLaunch({ url: "/pages/login/login" });
    }
    this.checkAppUpdate();
  },
  methods: {
    checkAppUpdate() {
      // #ifdef APP-PLUS
      try {
        plus.runtime.getProperty(plus.runtime.appid, (info) => {
          const localCode = parseInt(info.versionCode || "0", 10);
          uni.request({
            url: BASE_URL + "/api/app/version",
            timeout: 8000,
            success: (res) => {
              const v = res.data && res.data.data;
              if (!v || !v.versionCode) return;
              if (parseInt(v.versionCode, 10) > localCode) {
                uni.showModal({
                  title: "发现新版本 " + v.versionName,
                  content: v.note || "是否立即更新？",
                  confirmText: "立即更新",
                  cancelText: "稍后",
                  success: (r) => {
                    if (r.confirm) this.downloadAndInstall(v.apkUrl);
                  }
                });
              }
            }
          });
        });
      } catch (e) {}
      // #endif
    },
    downloadAndInstall(url) {
      // #ifdef APP-PLUS
      if (!url) return;
      uni.showLoading({ title: "下载更新包…", mask: true });
      uni.downloadFile({
        url,
        success: (res) => {
          if (res.statusCode !== 200) {
            uni.hideLoading();
            return uni.showToast({ title: "下载失败", icon: "none" });
          }
          plus.runtime.install(res.tempFilePath, { force: false }, () => {
            uni.hideLoading();
            uni.showToast({ title: "更新完成", icon: "success" });
            setTimeout(() => plus.runtime.restart(), 800);
          }, () => {
            uni.hideLoading();
            uni.showToast({ title: "安装失败，请允许安装未知来源应用", icon: "none" });
          });
        },
        fail: () => {
          uni.hideLoading();
          uni.showToast({ title: "下载失败，请检查网络", icon: "none" });
        }
      });
      // #endif
    }
  }
};
</script>

<style>
/* 全局基础样式 */
page {
  background: #f4f7f8;
  color: #16363f;
  font-size: 14px;
}

.card {
  background: #fff;
  border-radius: 14px;
  padding: 16px;
  margin: 12px;
  box-shadow: 0 4px 14px rgba(20, 60, 74, 0.06);
}

.row {
  display: flex;
  align-items: center;
}

.muted {
  color: #7a8a92;
  font-size: 12px;
}

.btn-primary {
  background: #1f6f8b;
  color: #fff;
  border-radius: 10px;
  text-align: center;
  padding: 12px 0;
  font-size: 15px;
}

.empty {
  text-align: center;
  color: #9fb2ba;
  padding: 40px 0;
  font-size: 13px;
}
</style>
