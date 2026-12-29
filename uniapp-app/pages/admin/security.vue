<template>
  <view class="page">
    <view class="summary">
      <view class="sum-card">
        <view class="muted">审计日志总数</view>
        <view class="num">{{ list.length }}</view>
      </view>
      <view class="sum-card">
        <view class="muted">告警事件</view>
        <view class="num red">{{ alarmCount }}</view>
      </view>
    </view>

    <view class="card tip-bar">
      <button class="act-btn ghost" @click="fakeLog">模拟异常告警</button>
    </view>

    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">暂无日志</view>

    <view class="card item" v-for="(l, i) in list" :key="i">
      <view class="row-between">
        <view class="l-account">{{ l.account }}</view>
        <view class="badge" :class="l.level === '告警' ? 'red' : 'blue'">{{ l.level }}</view>
      </view>
      <view class="l-event">{{ l.event }}</view>
      <view class="row-between foot">
        <text class="muted">{{ l.time }}</text>
        <text class="muted">来源：{{ l.src || "localhost" }}</text>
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
  computed: {
    alarmCount() {
      return this.list.filter((l) => l.level === "告警").length;
    }
  },
  onShow() {
    this.load();
  },
  methods: {
    async load() {
      this.loading = true;
      try {
        this.list = await request("GET", "/api/logs");
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    },
    async fakeLog() {
      try {
        await request("POST", "/api/logs", {
          account: "stu07",
          event: "模拟触发切屏告警，账号临时锁定",
          level: "告警"
        });
        uni.showToast({ title: "已记录告警", icon: "success" });
        this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    }
  }
};
</script>

<style scoped>
.summary { display: flex; gap: 14rpx; padding: 16rpx 28rpx 0; }
.sum-card {
  flex: 1; background: #fff; border-radius: 14rpx; padding: 20rpx;
  box-shadow: 0 4px 14px rgba(20, 60, 74, 0.06);
}
.num { font-size: 56rpx; font-weight: 700; margin-top: 8rpx; }
.tip-bar { display: flex; align-items: center; justify-content: space-between; gap: 14rpx; }
.item { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.l-account { font-size: 30rpx; font-weight: 600; }
.l-event { margin-top: 10rpx; color: #4a626b; line-height: 1.6; }
.foot { margin-top: 12rpx; }
.act-btn { font-size: 26rpx; padding: 10rpx 24rpx; border-radius: 10rpx; line-height: 1.4; }
.act-btn.ghost { background: #f0f4f6; color: #4a626b; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; }
.red { background: #fbeaea; color: #d9534f; }
.blue { background: #e8f1fb; color: #3a7bd5; }
</style>
