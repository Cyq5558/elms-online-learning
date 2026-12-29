<template>
  <view class="page">
    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">暂无成绩记录</view>

    <view class="card item" v-for="a in list" :key="a.no">
      <view class="row-between">
        <view class="a-name">{{ a.student }} · {{ a.exam }}</view>
        <view class="grade" :class="gradeClass(a.score)">{{ grade(a.score) }}</view>
      </view>
      <view class="muted meta">答卷号 {{ a.no }} · {{ a.time }}</view>
      <view class="row-between score-row">
        <text class="muted">总分</text>
        <text class="score">{{ a.status === "已批改" ? a.score : "—" }}</text>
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
        const all = await request("GET", "/api/answers");
        this.list = all.filter((a) => a.status === "已批改");
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    },
    grade(score) {
      if (score >= 90) return "优秀";
      if (score >= 80) return "良好";
      if (score >= 60) return "合格";
      return "不合格";
    },
    gradeClass(s) {
      if (s >= 90) return "green";
      if (s >= 80) return "blue";
      if (s >= 60) return "amber";
      return "red";
    }
  }
};
</script>

<style scoped>
.item { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.a-name { font-size: 30rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.meta { margin-top: 8rpx; }
.score-row { margin-top: 12rpx; }
.score { font-size: 40rpx; font-weight: 700; color: #1f6f8b; }
.grade { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; }
.green { background: #e6f4ea; color: #2e9e5b; }
.blue { background: #e8f1fb; color: #3a7bd5; }
.amber { background: #fdf3e3; color: #d99a2b; }
.red { background: #fbeaea; color: #d9534f; }
</style>
