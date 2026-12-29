<template>
  <view class="page">
    <view class="header">
      <view class="hello">hi~{{ user.name || "访客" }}</view>
      <button class="logout" @click="doLogout">退出</button>
    </view>

    <!-- 轮播图 -->
    <swiper
      class="banner"
      :autoplay="true"
      :interval="3500"
      :circular="true"
      indicator-dots
      indicator-color="rgba(255,255,255,0.5)"
      indicator-active-color="#ffffff"
    >
      <swiper-item v-for="(b, i) in banners" :key="i" @click="onBanner(b)">
        <image class="banner-img" :src="b.img" mode="aspectFill" />
      </swiper-item>
    </swiper>

    <!-- 教师端统计 -->
    <view v-if="isTeacher" class="stat-line">
      <text v-for="s in stats" :key="s.label" class="stat-item">{{ s.label }} <text class="stat-num">{{ s.value }}</text></text>
    </view>

  </view>
</template>

<script>
import { request, getUser, clearSession, fullUrl } from "../../common/request";

export default {
  data() {
    return {
      user: {},
      overview: { openCourses: 0, totalCourses: 0, students: 0, pending: 0, certCount: 0 },
      productBanners: []
    };
  },
  computed: {
    isAdmin() {
      return this.user.role === "管理员" || this.user.portal === "admin";
    },
    isTeacher() {
      return ["教师", "教秘", "企业导师", "企业教秘", "管理员"].includes(this.user.role);
    },
    banners() {
      const list = [];
      this.productBanners.slice(0, 3).forEach((p) => {
        list.push({ img: fullUrl(p.cover), productId: p.id, title: p.title, sub: p.teacher || "精品课程" });
      });
      if (!list.length) {
        list.push({ img: "/static/banners/banner1.png", title: "在线学习平台", sub: "精品课程 · 随时随地学" });
        list.push({ img: "/static/banners/banner2.png", title: "直播课堂", sub: "实时互动 · 边学边问" });
        list.push({ img: "/static/banners/banner3.png", title: "课程商城", sub: "精选课程 · 学以致用" });
      }
      return list;
    },
    stats() {
      const o = this.overview;
      if (this.isAdmin) {
        return [
          { label: "课程总数", value: o.totalCourses },
          { label: "学员人次", value: o.students },
          { label: "待批改", value: o.pending },
          { label: "已颁证书", value: o.certCount }
        ];
      }
      return [
        { label: "在开课程", value: o.openCourses },
        { label: "课程总数", value: o.totalCourses },
        { label: "在读学员", value: o.students },
        { label: "待批改", value: o.pending },
        { label: "已颁证书", value: o.certCount }
      ];
    }
  },
  onShow() {
    this.user = getUser() || {};
    if (this.isTeacher) this.loadOverview();
    this.loadBanners();
  },
  methods: {
    async loadOverview() {
      try {
        this.overview = await request("GET", "/api/overview");
      } catch (e) {}
    },
    async loadBanners() {
      try {
        const list = await request("GET", "/api/products");
        this.productBanners = (list || []).filter((p) => p.cover);
      } catch (e) {}
    },
    onBanner(b) {
      if (b.productId) uni.navigateTo({ url: "/pages/course-detail/course-detail?id=" + b.productId });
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
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 34rpx 28rpx 10rpx;
}
.hello { font-size: 46rpx; font-weight: 700; }
.logout {
  font-size: 24rpx;
  color: #7a8a92;
  background: #fff;
  border: 1rpx solid #dde7ea;
  border-radius: 20rpx;
  padding: 8rpx 22rpx;
  line-height: 1.4;
}
.banner {
  height: 300rpx;
  margin: 18rpx 24rpx 0;
  border-radius: 20rpx;
  overflow: hidden;
}
.banner-img { width: 100%; height: 100%; }
.stat-line {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 22rpx;
  padding: 18rpx 28rpx 0;
  font-size: 24rpx;
  color: #7a8a92;
}
.stat-item { font-size: 24rpx; }
.stat-num { color: #1f6f8b; font-weight: 700; font-size: 28rpx; }
.entries-card { margin-top: 18rpx; }
.entry-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 18rpx;
}
.entry {
  flex: 1 1 28%;
  text-align: center;
  padding: 22rpx 0;
  border-radius: 14rpx;
  background: #f4f9fa;
}
.entry-icon {
  width: 64rpx;
  height: 64rpx;
  line-height: 64rpx;
  margin: 0 auto 12rpx;
  border-radius: 18rpx;
  background: #1f6f8b;
  color: #fff;
  font-size: 44rpx;
}
.entry-label { font-size: 26rpx; color: #16363f; }
</style>
