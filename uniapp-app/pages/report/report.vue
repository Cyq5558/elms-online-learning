<template>
  <view class="page">
    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">暂无学习进度</view>

    <view class="card item" v-for="r in list" :key="r.id">
      <view class="row-between">
        <view class="r-name">{{ r.student }} · {{ r.course }}</view>
        <view class="badge" :class="r.progress >= 60 ? 'green' : 'red'">
          {{ r.progress >= 60 ? "正常" : "滞后预警" }}
        </view>
      </view>
      <view class="progress">
        <view class="bar" :style="{ width: r.progress + '%' }"></view>
      </view>
      <view class="row-between meta">
        <text class="muted">作业完成 {{ r.done }} · 均分 {{ r.avg }}</text>
        <text class="pct">{{ r.progress }}%</text>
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
        this.list = await request("GET", "/api/reports");
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    }
  }
};
</script>

<style scoped>
.item { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.r-name { font-size: 30rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.progress {
  height: 14rpx; background: #eef1f3; border-radius: 8rpx;
  overflow: hidden; margin: 16rpx 0 10rpx;
}
.bar { height: 100%; border-radius: 8rpx; background: #1f6f8b; }
.meta { margin-top: 4rpx; }
.pct { font-weight: 600; color: #1f6f8b; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; }
.green { background: #e6f4ea; color: #2e9e5b; }
.red { background: #fbeaea; color: #d9534f; }
</style>
