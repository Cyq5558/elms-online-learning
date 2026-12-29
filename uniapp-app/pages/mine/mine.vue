<template>
  <view class="page">
    <view class="profile card">
      <view class="avatar">{{ (user.name || "访").slice(0, 1) }}</view>
      <view class="p-info">
        <view class="p-name">{{ user.name || "访客" }}</view>
        <view class="muted">{{ user.role || "" }}<text v-if="user.dept"> · {{ user.dept }}</text></view>
      </view>
    </view>

    <view class="card">
      <view class="section-title">我的学习</view>
      <view class="row" v-for="e in learnEntries" :key="e.path" @click="go(e.path)">
        <view class="row-icon">{{ e.icon }}</view>
        <view class="row-label">{{ e.label }}</view>
        <view class="arrow">›</view>
      </view>
    </view>

    <view class="card">
      <view class="section-title">互动与服务</view>
      <view class="row" v-for="e in serviceEntries" :key="e.path" @click="go(e.path)">
        <view class="row-icon">{{ e.icon }}</view>
        <view class="row-label">{{ e.label }}</view>
        <view class="arrow">›</view>
      </view>
    </view>

    <button class="logout-btn" @click="doLogout">退出登录</button>
  </view>
</template>

<script>
import { request, getUser, clearSession } from "../../common/request";

export default {
  data() {
    return { user: {} };
  },
  computed: {
    isTeacher() {
      return ["教师", "教秘", "企业导师", "企业教秘", "管理员"].includes(this.user.role);
    },
    isAdmin() {
      return this.user.role === "管理员" || this.user.portal === "admin";
    },
    learnEntries() {
      if (this.isAdmin) {
        return [
          { label: "账号权限", icon: "账", path: "/pages/admin/users" },
          { label: "运营报表", icon: "报", path: "/pages/admin/ops" },
          { label: "财务报表", icon: "财", path: "/pages/admin/finance" },
          { label: "安全监控", icon: "安", path: "/pages/admin/security" }
        ];
      }
      if (this.user.role === "家长") {
        return [
          { label: "成绩档案", icon: "绩", path: "/pages/score/score" },
          { label: "学习进度", icon: "进", path: "/pages/report/report" },
          { label: "我的证书", icon: "证", path: "/pages/cert/cert" }
        ];
      }
      const list = [
        { label: this.isTeacher ? "作业批阅" : "我的作业", icon: "作", path: "/pages/answer/answer" },
        { label: "成绩档案", icon: "绩", path: "/pages/score/score" },
        { label: "学习进度", icon: "进", path: "/pages/report/report" },
        { label: this.isTeacher ? "证书台账" : "我的证书", icon: "证", path: "/pages/cert/cert" }
      ];
      return list;
    },
    serviceEntries() {
      if (this.isAdmin) return [];
      if (this.user.role === "家长") {
        return [
          { label: "家校群聊", icon: "群", path: "/pages/chat/chat" },
          { label: "直播课堂", icon: "播", path: "/pages/live/live" }
        ];
      }
      const list = [
        { label: "我的班级", icon: "班", path: "/pages/my-class/my-class" },
        { label: "家校群聊", icon: "群", path: "/pages/chat/chat" },
        { label: this.isTeacher ? "商品管理" : "课程商城", icon: "商", path: "/pages/products/products" }
      ];
      if (!this.isTeacher) {
        list.push({ label: "提交作业", icon: "交", path: "/pages/submit/submit" });
      }
      return list;
    }
  },
  onShow() {
    this.user = getUser() || {};
  },
  methods: {
    go(path) {
      uni.navigateTo({ url: path });
    },
    doLogout() {
      uni.showModal({
        title: "退出登录",
        content: "确定退出当前账号吗？",
        success: (r) => {
          if (r.confirm) {
            request("POST", "/api/logout").catch(() => {});
            clearSession();
            uni.reLaunch({ url: "/pages/login/login" });
          }
        }
      });
    }
  }
};
</script>

<style scoped>
.profile {
  display: flex;
  align-items: center;
  gap: 22rpx;
  margin-top: 24rpx;
}
.avatar {
  width: 96rpx;
  height: 96rpx;
  line-height: 96rpx;
  text-align: center;
  border-radius: 50%;
  background: #1f6f8b;
  color: #fff;
  font-size: 40rpx;
  font-weight: 600;
}
.p-name { font-size: 36rpx; font-weight: 700; }
.section-title { font-size: 30rpx; font-weight: 600; margin-bottom: 10rpx; }
.row {
  display: flex;
  align-items: center;
  padding: 22rpx 0;
  border-bottom: 1rpx solid #f0f4f6;
}
.row:last-child { border-bottom: none; }
.row-icon {
  width: 54rpx;
  height: 54rpx;
  line-height: 54rpx;
  text-align: center;
  border-radius: 14rpx;
  background: #e8f2f6;
  color: #1f6f8b;
  font-size: 28rpx;
  margin-right: 18rpx;
}
.row-label { flex: 1; font-size: 29rpx; color: #16363f; }
.arrow { color: #b9c9d0; font-size: 34rpx; }
.logout-btn {
  margin: 28rpx 24rpx 40rpx;
  background: #fff;
  color: #c0392b;
  border-radius: 14rpx;
  font-size: 29rpx;
  padding: 18rpx 0;
}
</style>
