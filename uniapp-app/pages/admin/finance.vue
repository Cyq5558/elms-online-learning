<template>
  <view class="page">
    <view class="summary">
      <view class="sum-card">
        <view class="muted">总收入</view>
        <view class="num green">{{ fmt(summary.income) }}</view>
      </view>
      <view class="sum-card">
        <view class="muted">总支出</view>
        <view class="num red">{{ fmt(summary.expense) }}</view>
      </view>
      <view class="sum-card">
        <view class="muted">结余</view>
        <view class="num">{{ fmt(summary.balance) }}</view>
      </view>
      <view class="sum-card">
        <view class="muted">收支笔数</view>
        <view class="num">{{ summary.count }}</view>
      </view>
    </view>

    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">暂无财务记录</view>

    <view class="card item" v-for="(r, i) in list" :key="i">
      <view class="row-between">
        <view class="f-item">{{ r.item }}</view>
        <view class="badge" :class="r.type === '收入' ? 'green' : 'red'">{{ r.type }}</view>
      </view>
      <view class="meta-row">
        <text class="muted">{{ r.category }}</text>
        <text class="muted">{{ r.date }}</text>
      </view>
      <view class="row-between foot">
        <text class="muted">关联：{{ r.related || "—" }} · {{ r.status }}</text>
        <text class="amount" :class="r.type === '收入' ? 'green' : 'red'">{{ fmt(Number(r.amount || 0)) }}</text>
      </view>
    </view>
  </view>
</template>

<script>
import { request } from "../../common/request";

export default {
  data() {
    return {
      list: [],
      loading: true,
      summary: { income: 0, expense: 0, balance: 0, count: 0 }
    };
  },
  onShow() {
    this.load();
  },
  methods: {
    fmt(n) {
      return "¥" + Number(n || 0).toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    },
    async load() {
      this.loading = true;
      try {
        const [rows, sum] = await Promise.all([
          request("GET", "/api/finance"),
          request("GET", "/api/finance/summary")
        ]);
        this.list = rows;
        this.summary = sum;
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
.summary {
  display: flex; flex-wrap: wrap; gap: 14rpx; padding: 16rpx 28rpx 0;
}
.sum-card {
  flex: 1 1 40%; background: #fff; border-radius: 14rpx; padding: 20rpx;
  box-shadow: 0 4px 14px rgba(20, 60, 74, 0.06);
}
.num { font-size: 52rpx; font-weight: 700; margin-top: 8rpx; }
.item { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.f-item { font-size: 30rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.meta-row { display: flex; justify-content: space-between; margin-top: 10rpx; }
.foot { margin-top: 12rpx; }
.amount { font-weight: 700; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; }
.green { background: #e6f4ea; color: #2e9e5b; }
.red { background: #fbeaea; color: #d9534f; }
</style>
