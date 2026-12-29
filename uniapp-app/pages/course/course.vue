<template>
  <view class="page">
    <view class="card head">
      <view class="row-between">
        <view class="section-title">课程</view>
        <button v-if="isTeacher" class="mini-btn" @click="openCreate">＋ 新建课程</button>
      </view>
    </view>

    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">暂无课程</view>

    <view class="card item" v-for="c in list" :key="c.key" @click="openDetail(c)">
      <image v-if="c.cover" class="cover" :src="fullUrl(c.cover)" mode="aspectFill" />
      <view v-else class="cover placeholder">{{ (c.title || "课").slice(0, 1) }}</view>
      <view class="info">
        <view class="c-name">{{ c.title }}</view>
        <view class="muted meta">{{ c.teacher }} · {{ c.form }}</view>
        <view v-if="c.schedule" class="muted meta">{{ c.schedule }}</view>
        <view v-else-if="c.start_time" class="muted meta">直播：{{ c.start_time }}</view>
        <view v-else-if="c.duration" class="muted meta">时长：{{ c.duration }}</view>
      </view>
      <view class="badge">{{ c.status || "课程" }}</view>
    </view>

    <!-- 新建课程 -->
    <view v-if="showCreate" class="mask" @click="showCreate = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>新建课程</text>
          <text class="close" @click="showCreate = false">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="field">
            <text class="label">课程名称</text>
            <input v-model="createForm.name" class="input" placeholder="请输入课程名称" placeholder-class="ph" />
          </view>
          <view class="field">
            <text class="label">授课教师</text>
            <input v-model="createForm.teacher" class="input" placeholder="教师姓名" placeholder-class="ph" />
          </view>
          <view class="row2">
            <view class="field half">
              <text class="label">课时</text>
              <input v-model="createForm.lessons" type="number" class="input" placeholder="0" placeholder-class="ph" />
            </view>
            <view class="field half">
              <text class="label">学员数</text>
              <input v-model="createForm.students" type="number" class="input" placeholder="0" placeholder-class="ph" />
            </view>
          </view>
          <view class="field">
            <text class="label">状态</text>
            <picker :range="statuses" @change="onStatusChange">
              <view class="input">{{ createForm.status }}</view>
            </picker>
          </view>
          <button class="btn-primary" :loading="creating" @click="createCourse">创建课程</button>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script>
import { request, getUser, fullUrl } from "../../common/request";

export default {
  data() {
    return {
      user: {},
      list: [],
      loading: true,
      showCreate: false,
      creating: false,
      statuses: ["进行中", "备课中", "已结课"],
      createForm: { name: "", teacher: "", lessons: "", students: "", status: "进行中" }
    };
  },
  computed: {
    isTeacher() {
      return ["教师", "教秘", "企业导师", "企业教秘", "管理员"].includes(this.user.role);
    }
  },
  onShow() {
    this.user = getUser() || {};
    this.load();
  },
  methods: {
    async load() {
      this.loading = true;
      try {
        if (this.isTeacher) {
          const courses = await request("GET", "/api/courses");
          this.list = (courses || []).map((c) => ({
            key: "c-" + c.id,
            name: c.name,
            title: c.name,
            teacher: c.teacher,
            form: "课程",
            status: c.status || "",
            duration: c.lessons ? c.lessons + " 课时" : "",
            video_url: c.video_url || ""
          }));
        } else {
          const bought = await request("GET", "/api/products/bought?name=" + encodeURIComponent(this.user.name || ""));
          this.list = (bought || []).map((p) => ({
            key: "p-" + p.id,
            id: p.id,
            title: p.title,
            teacher: p.teacher,
            form: p.form,
            status: p.status || "",
            start_time: p.start_time || "",
            duration: p.duration || "",
            cover: p.cover || "",
            schedule: this.scheduleText(p)
          }));
        }
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    },
    scheduleText(p) {
      if (!p) return "";
      const parts = [];
      if (p.date_from || p.date_to) parts.push(`${p.date_from || "?"} 至 ${p.date_to || "?"}`);
      if (p.weekdays) parts.push(p.weekdays);
      if (p.time_from || p.time_to) parts.push(`每天 ${p.time_from || "?"}-${p.time_to || "?"}`);
      return parts.join(" · ");
    },
    openCreate() {
      this.createForm = { name: "", teacher: this.user.name || "", lessons: "", students: "", status: "进行中" };
      this.showCreate = true;
    },
    onStatusChange(e) {
      this.createForm.status = this.statuses[Number(e.detail.value)] || "进行中";
    },
    async createCourse() {
      if (!this.createForm.name.trim()) return uni.showToast({ title: "请填写课程名称", icon: "none" });
      this.creating = true;
      try {
        await request("POST", "/api/courses", {
          name: this.createForm.name.trim(),
          teacher: this.createForm.teacher.trim() || this.user.name || "教师",
          lessons: this.createForm.lessons,
          students: this.createForm.students,
          status: this.createForm.status
        });
        uni.showToast({ title: "课程已创建", icon: "success" });
        this.showCreate = false;
        await this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.creating = false;
      }
    },
    openDetail(c) {
      if (c.id) {
        uni.navigateTo({ url: "/pages/course-detail/course-detail?id=" + c.id });
      } else {
        uni.navigateTo({ url: "/pages/course-detail/course-detail?name=" + encodeURIComponent(c.title) });
      }
    }
  }
};
</script>

<style scoped>
.head { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.section-title { font-size: 34rpx; font-weight: 700; }
.mini-btn {
  font-size: 24rpx;
  color: #1f6f8b;
  background: #e8f2f6;
  border-radius: 30rpx;
  padding: 8rpx 24rpx;
  line-height: 1.6;
  margin: 0;
}
.item { display: flex; align-items: center; gap: 18rpx; margin-top: 12rpx; }
.cover { width: 150rpx; height: 110rpx; border-radius: 12rpx; background: #eef3f5; flex-shrink: 0; }
.cover.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 40rpx;
  font-weight: 700;
  background: linear-gradient(135deg, #1f6f8b, #2e9e5b);
}
.info { flex: 1; min-width: 0; }
.c-name { font-size: 30rpx; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta { margin-top: 6rpx; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; background: #eef3f5; color: #5b6b7a; flex-shrink: 0; }
.mask {
  position: fixed;
  inset: 0;
  background: rgba(16, 42, 54, 0.45);
  z-index: 50;
  display: flex;
  align-items: flex-end;
}
.sheet {
  width: 100%;
  background: #fff;
  border-radius: 22rpx 22rpx 0 0;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}
.sheet-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx;
  font-weight: 600;
}
.close { font-size: 40rpx; color: #7a8a92; }
.sheet-body { padding: 0 24rpx 30rpx; box-sizing: border-box; }
.field { margin-bottom: 22rpx; }
.label { font-size: 26rpx; color: #4a626b; display: block; margin-bottom: 10rpx; }
.input {
  height: 84rpx;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 0 20rpx;
  background: #fafcfd;
  font-size: 28rpx;
  display: flex;
  align-items: center;
}
.ph { color: #a9bcc3; }
.row2 { display: flex; gap: 20rpx; }
.half { flex: 1; }
</style>
