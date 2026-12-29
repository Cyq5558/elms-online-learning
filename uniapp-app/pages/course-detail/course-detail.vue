<template>
  <view class="page">
    <!-- 课程海报 -->
    <view class="hero">
      <image v-if="coverUrl" class="hero-img" :src="coverUrl" mode="aspectFill" />
      <view v-else class="hero-fallback">
        <view class="hero-title">{{ title }}</view>
        <view class="hero-sub">{{ teacher }}</view>
      </view>
    </view>

    <view class="card">
      <view class="row-between">
        <view class="title">{{ title }}</view>
        <view class="badge">{{ status || "课程" }}</view>
      </view>
      <view class="muted meta">{{ form }}<text v-if="groupType"> · {{ groupType }}</text></view>

      <view class="info-grid">
        <view class="info">
          <text class="info-label">授课老师</text>
          <text class="info-value">{{ teacher || "—" }}</text>
        </view>
        <view class="info">
          <text class="info-label">已报名</text>
          <text class="info-value">{{ buyers }} 人</text>
        </view>
        <view v-if="form === '直播课'" class="info">
          <text class="info-label">直播时间</text>
          <text class="info-value">{{ startTime || "待定" }}</text>
        </view>
        <view v-else class="info">
          <text class="info-label">录播时长</text>
          <text class="info-value">{{ duration || "—" }}</text>
        </view>
        <view v-if="form === '直播课'" class="info">
          <text class="info-label">直播提醒</text>
          <switch :checked="remind" color="#1f6f8b" style="transform: scale(0.7)" @change="toggleRemind" />
        </view>
      </view>

      <view v-if="scheduleText" class="schedule-row">
        <text class="info-label">上课安排</text>
        <text class="info-value">{{ scheduleText }}</text>
      </view>
    </view>

    <view v-if="productId" class="card actions">
      <button v-if="!bought" class="btn-primary" :loading="buying" @click="showPay = true">购买课程</button>
      <block v-else>
        <button v-if="form === '直播课'" class="btn-primary" @click="goLive">进入直播间</button>
        <button v-else class="btn-primary" @click="play">播放课程</button>
      </block>
    </view>
    <view v-else-if="videoUrl" class="card actions">
      <button class="btn-primary" @click="play">播放课程</button>
    </view>

    <!-- 支付方式 -->
    <view v-if="showPay" class="mask" @click="showPay = false">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>选择支付方式</text>
          <text class="close" @click="showPay = false">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="pay-opt" @click="payWith('微信支付')">
            <text class="pay-name">微信支付</text>
            <text class="pay-desc">演示环境模拟支付</text>
          </view>
          <view class="pay-opt" @click="payWith('支付宝')">
            <text class="pay-name">支付宝</text>
            <text class="pay-desc">演示环境模拟支付</text>
          </view>
          <view class="pay-opt" @click="payWith('银行卡')">
            <text class="pay-name">银行卡</text>
            <text class="pay-desc">演示环境模拟支付</text>
          </view>
          <view class="pay-code">
            <input v-model="codeInput" class="input" placeholder="输入兑换码" placeholder-class="ph" />
            <button class="mini-btn" :loading="redeeming" @click="redeemCode">兑换</button>
          </view>
          <view class="muted pay-tip">支付通道需接入商户号后启用；兑换码可来自教师生成或外部平台导入。</view>
        </scroll-view>
      </view>
    </view>

    <!-- 播放层 -->
    <view v-if="playing" class="mask" @click="closePlay">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>{{ title }}</text>
          <text class="close" @click="closePlay">×</text>
        </view>
        <video v-if="videoUrl" class="video" :src="fullUrl(videoUrl)" controls></video>
        <block v-else-if="replayFrames.length">
          <image class="video" :src="playFrame" mode="aspectFill" />
          <view class="muted play-info">回放 · 第 {{ playIdx + 1 }}/{{ replayFrames.length }} 帧</view>
        </block>
        <view v-else class="empty">暂无播放内容</view>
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
      productId: "",
      courseName: "",
      title: "",
      form: "直播课",
      status: "",
      teacher: "",
      groupType: "",
      startTime: "",
      duration: "",
      cover: "",
      buyers: 0,
      videoUrl: "",
      replayId: "",
      bought: false,
      buying: false,
      remind: false,
      scheduleText: "",
      showPay: false,
      paying: false,
      codeInput: "",
      redeeming: false,
      playing: false,
      replayFrames: [],
      playIdx: 0,
      playFrame: "",
      playTimer: null
    };
  },
  computed: {
    coverUrl() {
      return this.cover ? fullUrl(this.cover) : "";
    }
  },
  onLoad(options) {
    this.user = getUser() || {};
    this.productId = options.id || "";
    this.courseName = options.name || "";
    this.load();
  },
  onHide() {
    this.stopPlay();
  },
  onUnload() {
    this.stopPlay();
  },
  methods: {
    async load() {
      try {
        if (this.productId) {
          const p = await request("GET", "/api/products/" + this.productId);
          this.title = p.title;
          this.form = p.form;
          this.status = p.status;
          this.teacher = p.teacher;
          this.groupType = p.group_type || "";
          this.startTime = p.start_time || "";
          this.duration = p.duration || "";
          this.cover = p.cover || "";
          this.buyers = p.buyers || 0;
          this.videoUrl = p.video_url || "";
          this.replayId = p.replay_id || "";
          this.scheduleText = this.buildSchedule(p);
          const bought = await request("GET", "/api/products/bought?name=" + encodeURIComponent(this.user.name || ""));
          this.bought = Array.isArray(bought) && bought.some((x) => x.id === this.productId);
          this.remind = !!uni.getStorageSync("live_remind_" + this.productId);
        } else if (this.courseName) {
          const list = await request("GET", "/api/courses");
          const c = (list || []).find((x) => x.name === this.courseName);
          if (c) {
            this.title = c.name;
            this.teacher = c.teacher;
            this.status = c.status;
            this.form = "录播课";
            this.duration = c.lessons ? c.lessons + " 课时" : "";
            this.videoUrl = c.video_url || "";
          }
        }
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    buildSchedule(p) {
      const parts = [];
      if (p.date_from || p.date_to) parts.push(`${p.date_from || "?"} 至 ${p.date_to || "?"}`);
      if (p.weekdays) parts.push(p.weekdays);
      if (p.time_from || p.time_to) parts.push(`每天 ${p.time_from || "?"}-${p.time_to || "?"}`);
      return parts.join(" · ");
    },
    toggleRemind(e) {
      this.remind = !!(e && e.detail && e.detail.value);
      if (this.productId) uni.setStorageSync("live_remind_" + this.productId, this.remind);
      uni.showToast({ title: this.remind ? "已开启直播提醒" : "已关闭直播提醒", icon: "none" });
    },
    async payWith(channel) {
      if (!this.productId) return;
      this.paying = true;
      try {
        const r = await request("POST", "/api/pay/create", {
          product_id: this.productId,
          student: this.user.name,
          channel
        });
        uni.showToast({ title: r && r.message ? r.message : "支付成功", icon: "none" });
        await this.buy();
        this.showPay = false;
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.paying = false;
      }
    },
    async redeemCode() {
      if (!this.codeInput.trim()) return uni.showToast({ title: "请输入兑换码", icon: "none" });
      this.redeeming = true;
      try {
        await request("POST", "/api/codes/redeem", { code: this.codeInput.trim(), student: this.user.name });
        uni.showToast({ title: "兑换成功", icon: "success" });
        this.showPay = false;
        this.bought = true;
        await this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.redeeming = false;
      }
    },
    async buy() {
      if (!this.productId) return;
      this.buying = true;
      try {
        await request("POST", "/api/products/" + this.productId + "/buy", { student: this.user.name });
        uni.showToast({ title: "购买成功", icon: "success" });
        this.bought = true;
        await this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.buying = false;
      }
    },
    goLive() {
      uni.switchTab({ url: "/pages/live/live" });
    },
    async play() {
      if (this.videoUrl) {
        this.playing = true;
        return;
      }
      if (this.replayId) {
        try {
          const d = await request("GET", "/api/live/replays/" + this.replayId);
          this.replayFrames = Array.isArray(d.frames) ? d.frames : [];
          this.playIdx = 0;
          this.playFrame = this.replayFrames.length ? fullUrl(this.replayFrames[0]) : "";
          this.playing = true;
          this.stopPlay();
          if (this.replayFrames.length) {
            this.playTimer = setInterval(() => {
              this.playIdx = (this.playIdx + 1) % this.replayFrames.length;
              this.playFrame = fullUrl(this.replayFrames[this.playIdx]);
            }, 2000);
          }
        } catch (e) {
          uni.showToast({ title: e.message, icon: "none" });
        }
        return;
      }
      uni.showToast({ title: "暂无播放内容", icon: "none" });
    },
    stopPlay() {
      if (this.playTimer) {
        clearInterval(this.playTimer);
        this.playTimer = null;
      }
    },
    closePlay() {
      this.stopPlay();
      this.playing = false;
      this.replayFrames = [];
      this.playFrame = "";
    }
  }
};
</script>

<style scoped>
.hero {
  height: 360rpx;
  margin: 24rpx 24rpx 0;
  border-radius: 20rpx;
  overflow: hidden;
  background: #1f6f8b;
}
.hero-img { width: 100%; height: 100%; }
.hero-fallback {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-left: 40rpx;
  background: linear-gradient(135deg, #1f6f8b, #2e9e5b);
}
.hero-title { color: #fff; font-size: 44rpx; font-weight: 700; }
.hero-sub { color: rgba(255, 255, 255, 0.85); font-size: 26rpx; margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.title { font-size: 36rpx; font-weight: 700; flex: 1; padding-right: 14rpx; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; background: #e8f2f6; color: #1f6f8b; }
.meta { margin-top: 8rpx; }
.info-grid {
  display: flex;
  flex-wrap: wrap;
  margin-top: 20rpx;
  border-top: 1rpx solid #f0f4f6;
}
.info {
  width: 50%;
  padding: 18rpx 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.info-label { font-size: 24rpx; color: #7a8a92; }
.info-value { font-size: 29rpx; color: #16363f; font-weight: 600; }
.schedule-row {
  margin-top: 12rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid #f0f4f6;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.actions { margin-top: 12rpx; }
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
  max-height: 82vh;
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
.pay-opt {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 26rpx 20rpx;
  border: 1rpx solid #e6edf0;
  border-radius: 14rpx;
  margin-bottom: 14rpx;
}
.pay-name { font-size: 30rpx; font-weight: 600; }
.pay-desc { font-size: 23rpx; color: #9fb2ba; }
.pay-code {
  display: flex;
  gap: 16rpx;
  margin-top: 10rpx;
  align-items: center;
}
.pay-code .input {
  flex: 1;
  height: 84rpx;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 0 20rpx;
  background: #fafcfd;
  font-size: 28rpx;
  display: flex;
  align-items: center;
}
.mini-btn {
  margin: 0;
  font-size: 25rpx;
  color: #fff;
  background: #1f6f8b;
  border-radius: 30rpx;
  padding: 10rpx 28rpx;
  line-height: 1.6;
}
.pay-tip { margin-top: 18rpx; }
.ph { color: #a9bcc3; }
.video { width: 100%; height: 420rpx; background: #111; }
.play-info { padding: 14rpx 24rpx 30rpx; }
</style>
