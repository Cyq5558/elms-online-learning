<template>
  <view class="page">
    <view class="summary">
      <view class="sum-card"><view class="muted">课程总数</view><view class="num">{{ courses.length }}</view></view>
      <view class="sum-card"><view class="muted">学员总人次</view><view class="num">{{ totalStudents }}</view></view>
      <view class="sum-card"><view class="muted">已批改平均分</view><view class="num">{{ avgScore }}</view></view>
      <view class="sum-card"><view class="muted">累计发证</view><view class="num">{{ certs.length }}</view></view>
    </view>

    <view class="card">
      <view class="panel-title">课程学员分布</view>
      <view v-if="!courses.length" class="empty">暂无课程</view>
      <view class="bar-row" v-for="c in courses" :key="c.id">
        <view class="bar-head">
          <text class="bar-name">{{ c.name }}</text>
          <text class="muted">{{ c.students }} 人</text>
        </view>
        <view class="bar"><view class="bar-fill" :style="{ width: studentPercent(c.students) + '%' }"></view></view>
      </view>
    </view>

    <view class="card">
      <view class="panel-title">成绩等级分布</view>
      <view class="bar-row" v-for="g in gradeDist" :key="g.label">
        <view class="bar-head">
          <text class="bar-name">{{ g.label }}</text>
          <text class="muted">{{ g.count }} 人</text>
        </view>
        <view class="bar"><view class="bar-fill" :class="g.color" :style="{ width: gradePercent(g.count) + '%' }"></view></view>
      </view>
    </view>
  </view>
</template>

<script>
import { request } from "../../common/request";

export default {
  data() {
    return { courses: [], answers: [], certs: [] };
  },
  computed: {
    totalStudents() {
      return this.courses.reduce((s, c) => s + Number(c.students || 0), 0);
    },
    graded() {
      return this.answers.filter((a) => a.status === "已批改");
    },
    avgScore() {
      if (!this.graded.length) return 0;
      const sum = this.graded.reduce((s, a) => s + Number(a.score || 0), 0);
      return Math.round(sum / this.graded.length);
    },
    gradeDist() {
      const def = [
        { label: "优秀", color: "green", min: 90 },
        { label: "良好", color: "blue", min: 80 },
        { label: "合格", color: "amber", min: 60 },
        { label: "不合格", color: "red", min: 0 }
      ];
      return def.map((d) => ({
        label: d.label,
        color: d.color,
        count: this.graded.filter((a) => this.grade(a.score) === d.label).length
      }));
    }
  },
  onShow() {
    this.load();
  },
  methods: {
    grade(score) {
      if (score >= 90) return "优秀";
      if (score >= 80) return "良好";
      if (score >= 60) return "合格";
      return "不合格";
    },
    maxStudents() {
      return Math.max(1, ...this.courses.map((c) => Number(c.students || 0)));
    },
    studentPercent(n) {
      return Math.round((Number(n || 0) / this.maxStudents()) * 100);
    },
    gradePercent(n) {
      return Math.round((n / Math.max(1, this.answers.length)) * 100);
    },
    async load() {
      try {
        const [courses, answers, certs] = await Promise.all([
          request("GET", "/api/courses"),
          request("GET", "/api/answers"),
          request("GET", "/api/certs")
        ]);
        this.courses = courses;
        this.answers = answers;
        this.certs = certs;
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    }
  }
};
</script>

<style scoped>
.summary { display: flex; flex-wrap: wrap; gap: 14rpx; padding: 16rpx 28rpx 0; }
.sum-card {
  flex: 1 1 40%; background: #fff; border-radius: 14rpx; padding: 20rpx;
  box-shadow: 0 4px 14px rgba(20, 60, 74, 0.06);
}
.num { font-size: 52rpx; font-weight: 700; margin-top: 8rpx; color: #1f6f8b; }
.panel-title { font-size: 30rpx; font-weight: 600; margin-bottom: 18rpx; }
.bar-row { margin-bottom: 18rpx; }
.bar-head { display: flex; justify-content: space-between; font-size: 26rpx; margin-bottom: 8rpx; }
.bar-name { flex: 1; padding-right: 14rpx; }
.bar { height: 14rpx; background: #eef1f3; border-radius: 8rpx; overflow: hidden; }
.bar-fill { height: 100%; border-radius: 8rpx; background: #1f6f8b; }
.bar-fill.green { background: #2e9e5b; }
.bar-fill.blue { background: #3a7bd5; }
.bar-fill.amber { background: #d99a2b; }
.bar-fill.red { background: #d9534f; }
</style>
