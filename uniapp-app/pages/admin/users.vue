<template>
  <view class="page">
    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">暂无账号</view>

    <view class="card item" v-for="u in list" :key="u.account">
      <view class="row-between">
        <view class="u-name">{{ u.name }}</view>
        <view class="badge" :class="u.status === '启用' ? 'green' : 'gray'">{{ u.status }}</view>
      </view>
      <view class="muted meta">账号：{{ u.account }}</view>
      <view class="meta-row">
        <view class="role">{{ u.role }}</view>
        <view class="muted">{{ u.dept || "—" }}</view>
      </view>
      <view class="muted last">最近登录：{{ u.last || "暂无记录" }}</view>
      <view class="actions">
        <button class="act-btn" :class="u.status === '启用' ? 'warn' : 'ok'" @click="toggle(u)">
          {{ u.status === "启用" ? "停用" : "启用" }}
        </button>
        <button class="act-btn ghost" @click="resetPass(u)">重置密码</button>
      </view>
    </view>
  </view>
</template>

<script>
import { request } from "../../common/request";

export default {
  data() {
    return { list: [], loading: true };
  },
  onShow() {
    this.load();
  },
  methods: {
    async load() {
      this.loading = true;
      try {
        this.list = await request("GET", "/api/users");
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    },
    toggle(u) {
      uni.showModal({
        title: "账号状态",
        content: `确定${u.status === "启用" ? "停用" : "启用"}账号 ${u.name}（${u.account}）吗？`,
        success: async (r) => {
          if (!r.confirm) return;
          try {
            await request("PUT", `/api/users/${u.account}/toggle`);
            uni.showToast({ title: "状态已更新", icon: "success" });
            this.load();
          } catch (e) {
            uni.showToast({ title: e.message, icon: "none" });
          }
        }
      });
    },
    resetPass(u) {
      uni.showModal({
        title: "重置密码",
        content: `确定将 ${u.name} 的密码重置为 123456 吗？`,
        success: async (r) => {
          if (!r.confirm) return;
          try {
            await request("PUT", `/api/users/${u.account}/reset-pass`);
            uni.showToast({ title: "密码已重置为 123456", icon: "success" });
          } catch (e) {
            uni.showToast({ title: e.message, icon: "none" });
          }
        }
      });
    }
  }
};
</script>

<style scoped>
.item { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.u-name { font-size: 32rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.meta { margin-top: 8rpx; }
.meta-row { display: flex; align-items: center; gap: 14rpx; margin-top: 10rpx; }
.role {
  font-size: 22rpx; color: #3a7bd5; background: #e8f1fb;
  padding: 4rpx 14rpx; border-radius: 16rpx;
}
.last { margin-top: 10rpx; }
.actions { display: flex; gap: 16rpx; margin-top: 18rpx; }
.act-btn {
  font-size: 26rpx; padding: 12rpx 28rpx; border-radius: 10rpx; line-height: 1.4;
}
.act-btn.ok { background: #2e9e5b; color: #fff; }
.act-btn.warn { background: #d99a2b; color: #fff; }
.act-btn.ghost { background: #f0f4f6; color: #4a626b; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; }
.green { background: #e6f4ea; color: #2e9e5b; }
.gray { background: #eef1f3; color: #7a8a92; }
</style>
