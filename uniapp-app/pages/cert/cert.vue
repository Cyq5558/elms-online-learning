<template>
  <view class="page">
    <view class="card head">
      <view class="row-between">
        <view>
          <view class="section-title">{{ isManager ? "证书台账" : "我的证书" }}</view>
        </view>
        <view class="count">
          <text class="num">{{ list.length }}</text>
          <text class="muted">张</text>
        </view>
      </view>
    </view>

    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!list.length" class="empty">暂无证书</view>

    <view class="card cert" v-for="c in list" :key="c.no">
      <view class="row-between">
        <view class="cert-type">{{ c.type }}</view>
        <view class="badge">已颁发</view>
      </view>
      <view class="muted meta">证书编号：{{ c.no }}</view>
      <view v-if="isManager" class="muted meta">学员：{{ c.student }}</view>
      <view class="muted meta">颁发时间：{{ c.time }}</view>
      <view class="seal">✓</view>
    </view>
  </view>
</template>

<script>
import { request, getUser } from "../../common/request";

export default {
  data() {
    return { list: [], loading: true, user: {} };
  },
  computed: {
    isManager() {
      return ["教师", "教秘", "企业导师", "管理员"].includes(this.user.role);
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
        const all = await request("GET", "/api/certs");
        this.list = this.isManager ? all : all.filter((c) => c.student === this.user.name);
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
.head { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.section-title { font-size: 34rpx; font-weight: 700; }
.count { display: flex; align-items: baseline; gap: 6rpx; }
.num { font-size: 52rpx; font-weight: 700; color: #1f6f8b; }
.cert { position: relative; margin-top: 12rpx; overflow: hidden; }
.cert-type { font-size: 32rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.meta { margin-top: 8rpx; }
.badge {
  font-size: 22rpx;
  padding: 4rpx 14rpx;
  border-radius: 16rpx;
  background: #e6f4ea;
  color: #2e9e5b;
}
.seal {
  position: absolute;
  right: 26rpx;
  bottom: 22rpx;
  width: 64rpx;
  height: 64rpx;
  line-height: 64rpx;
  text-align: center;
  border: 4rpx solid #d4a640;
  border-radius: 50%;
  color: #d4a640;
  font-size: 34rpx;
  opacity: 0.75;
}
</style>
