<template>
  <view class="page">
    <!-- 直播区 -->
    <view class="card">
      <view class="row-between">
        <view class="section-title">直播课堂</view>
        <view class="badge" :class="live ? 'live' : 'gray'">{{ live ? "直播中" : "未开播" }}</view>
      </view>

      <!-- 教师：开播 / 直播中 -->
      <block v-if="canTeach">
        <block v-if="!live">
          <view class="field">
            <input v-model="title" class="input" placeholder="直播标题" placeholder-class="ph" />
          </view>
          <button class="btn-primary" :loading="starting" @click="startLive">开始直播</button>
          <button class="btn-ghost save-last" @click="saveReplay">保存上次直播回放</button>
        </block>
        <block v-else>
          <camera v-if="pushing" class="camera" device-position="front" flash="off"></camera>
          <view class="live-title">{{ live.title }}</view>
          <view class="muted meta">{{ live.teacher }} · {{ live.startAt }} · 观看 {{ live.viewers }} 人</view>
          <view v-if="live.viewerNames && live.viewerNames.length" class="muted meta">观看名单：{{ live.viewerNames.join("、") }}</view>
          <view v-if="frameError" class="muted meta">摄像头没有画面：开发者工具请在设置里开启模拟摄像头，或用手机微信扫码预览；也可以在电脑端「直播课堂」开播</view>
          <view class="row-actions">
            <button class="btn-ghost" @click="saveReplay">保存回放</button>
            <button class="btn-danger" @click="stopLive">结束直播</button>
          </view>
        </block>
      </block>

      <!-- 学生：观看直播 -->
      <block v-else>
        <block v-if="live">
          <image v-if="frameUrl" class="frame" :src="frameUrl" mode="aspectFill" />
          <view v-else class="frame placeholder">老师正在直播 · 画面加载中</view>
          <view class="live-title">{{ live.title }}</view>
          <view class="muted meta">{{ live.teacher }} · {{ live.startAt }}</view>
          <view class="muted meta">观看 {{ live.viewers }} 人</view>
        </block>
        <view v-else class="empty">暂无直播</view>
      </block>
    </view>

    <!-- 回放列表 -->
    <view class="card">
      <view class="section-title">直播回放</view>
      <view v-if="!replays.length" class="empty">暂无回放</view>
      <view v-for="r in replays" :key="r.id" class="replay">
        <image v-if="r.cover" class="cover" :src="fullUrl(r.cover)" mode="aspectFill" />
        <view v-else class="cover placeholder">回放</view>
        <view class="replay-info">
          <view class="replay-title">{{ r.title }}</view>
          <view class="muted">{{ r.teacher }} · {{ r.duration }} · {{ r.time }}</view>
          <view class="muted">观看 {{ r.viewers }} 人<text v-if="canTeach && r.viewer_names">：{{ r.viewer_names }}</text></view>
        </view>
        <button class="play-btn" @click="openReplay(r)">播放</button>
      </view>
    </view>

    <!-- 回放播放弹层 -->
    <view v-if="playing" class="mask" @click="closeReplay">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>{{ playing.title }}</text>
          <text class="close" @click="closeReplay">×</text>
        </view>
        <video v-if="playing.video_url" class="play-frame" :src="fullUrl(playing.video_url)" controls></video>
        <image v-else-if="playFrame" class="play-frame" :src="playFrame" mode="aspectFill" />
        <view class="muted play-info">{{ playing.teacher }} · {{ playing.time }}<text v-if="!playing.video_url && playFrames.length"> · 第 {{ playIdx + 1 }}/{{ playFrames.length }} 帧</text></view>
        <view class="row-actions">
          <button class="btn-ghost" @click="togglePlay">{{ playTimer ? "暂停" : "继续播放" }}</button>
          <button class="btn-ghost" @click="closeReplay">关闭</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { request, uploadFile, getUser, fullUrl } from "../../common/request";

export default {
  data() {
    return {
      user: {},
      live: null,
      title: "",
      starting: false,
      pushing: false,
      frameUrl: "",
      lastFrame: "",
      frameError: false,
      joined: false,
      pollTimer: null,
      pushTimer: null,
      uploading: false,
      replays: [],
      playing: null,
      playFrames: [],
      playIdx: 0,
      playTimer: null,
      playFrame: ""
    };
  },
  computed: {
    canTeach() {
      return ["教师", "教秘", "企业导师", "企业教秘", "管理员"].includes(this.user.role);
    }
  },
  onShow() {
    this.user = getUser() || {};
    this.loadLive();
    this.loadReplays();
    this.startPolling();
  },
  onHide() {
    this.stopAll();
  },
  onUnload() {
    this.stopAll();
  },
  methods: {
    async loadLive() {
      try {
        const l = await request("GET", "/api/live");
        this.live = l || null;
        if (l && l.frame) {
          if (l.frame !== this.lastFrame) {
            this.lastFrame = l.frame;
            this.frameUrl = fullUrl(l.frame) + "?t=" + Date.now();
          }
        } else {
          this.lastFrame = "";
          if (!l) this.frameUrl = "";
        }
        if (l && !this.joined && !this.canTeach) {
          this.joined = true;
          request("POST", "/api/live/join", { name: this.user.name }).catch(() => {});
        }
        if (l && this.canTeach && this.pushing) {
          // 教师端保持推帧定时器即可
        }
      } catch (e) {}
    },
    startPolling() {
      this.stopPolling();
      this.pollTimer = setInterval(this.loadLive, this.canTeach ? 3000 : 1500);
    },
    stopPolling() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
    },
    async startLive() {
      const title = this.title.trim() || "直播课堂";
      this.starting = true;
      try {
        // 主动请求摄像头权限（首次会弹出授权；拒绝不阻断，camera 组件渲染时会再次请求）
        await new Promise((resolve) => {
          uni.authorize({ scope: "scope.camera", success: resolve, fail: resolve });
        });
        await request("POST", "/api/live/start", { title, teacher: this.user.name });
        this.pushing = true;
        this.startPush();
        await this.loadLive();
        uni.showToast({ title: "直播已开始", icon: "success" });
      } catch (e) {
        uni.showToast({ title: e.message || "开始直播失败，请检查摄像头权限", icon: "none" });
      } finally {
        this.starting = false;
      }
    },
    startPush() {
      this.stopPush();
      this.pushTimer = setInterval(this.captureFrame, 2000);
    },
    stopPush() {
      if (this.pushTimer) {
        clearInterval(this.pushTimer);
        this.pushTimer = null;
      }
      this.pushing = false;
    },
    async captureFrame() {
      if (this.uploading) return;
      this.uploading = true;
      try {
        const ctx = uni.createCameraContext();
        await new Promise((resolve) => {
          ctx.takePhoto({
            quality: "low",
            success: (res) => resolve(res.tempImagePath),
            fail: () => resolve("")
          });
        }).then(async (path) => {
          if (!path) {
            if (!this.frameError) {
              this.frameError = true;
              uni.showToast({ title: "摄像头没有画面，请开启模拟摄像头或用真机预览", icon: "none" });
            }
            return;
          }
          const up = await uploadFile("/api/upload/file", path, "file");
          await request("POST", "/api/live/frame", { url: up.url });
          this.frameError = false;
        });
      } catch (e) {
      } finally {
        this.uploading = false;
      }
    },
    async stopLive() {
      try {
        const r = await request("POST", "/api/live/stop");
        this.stopPush();
        await this.loadLive();
        await this.loadReplays();
        uni.showToast({ title: r && r.replayId ? "直播已结束，回放已自动保存" : "直播已结束", icon: "none" });
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    async saveReplay() {
      try {
        await request("POST", "/api/live/save-replay", {});
        uni.showToast({ title: "回放已保存", icon: "success" });
        await this.loadReplays();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    async loadReplays() {
      try {
        this.replays = await request("GET", "/api/live/replays");
      } catch (e) {}
    },
    async openReplay(r) {
      try {
        const d = await request("GET", "/api/live/replays/" + r.id);
        this.playing = d;
        if (d.video_url) {
          this.playFrames = [];
          this.stopPlayTimer();
          this.playFrame = "";
        } else {
          this.playFrames = Array.isArray(d.frames) ? d.frames : [];
          this.playIdx = 0;
          this.playFrame = this.playFrames.length ? fullUrl(this.playFrames[0]) : "";
          this.stopPlayTimer();
          if (this.playFrames.length) this.playTimer = setInterval(this.nextFrame, 2000);
        }
        request("POST", "/api/live/replays/" + r.id + "/view", { name: this.user.name }).catch(() => {});
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    nextFrame() {
      if (!this.playFrames.length) return;
      this.playIdx = (this.playIdx + 1) % this.playFrames.length;
      this.playFrame = fullUrl(this.playFrames[this.playIdx]);
    },
    togglePlay() {
      if (this.playTimer) {
        this.stopPlayTimer();
      } else {
        this.playTimer = setInterval(this.nextFrame, 2000);
      }
    },
    stopPlayTimer() {
      if (this.playTimer) {
        clearInterval(this.playTimer);
        this.playTimer = null;
      }
    },
    closeReplay() {
      this.stopPlayTimer();
      this.playing = null;
      this.playFrames = [];
      this.playIdx = 0;
      this.playFrame = "";
      this.loadReplays();
    },
    stopAll() {
      this.stopPolling();
      this.stopPush();
      this.stopPlayTimer();
    }
  }
};
</script>

<style scoped>
.row-between { display: flex; align-items: center; justify-content: space-between; }
.section-title { font-size: 34rpx; font-weight: 700; }
.badge { font-size: 22rpx; padding: 6rpx 16rpx; border-radius: 16rpx; }
.badge.live { background: #fde8e8; color: #d9534f; }
.badge.gray { background: #eef3f5; color: #7a8a92; }
.field { margin: 20rpx 0; }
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
.camera { width: 100%; height: 420rpx; border-radius: 14rpx; background: #111; margin-top: 16rpx; }
.frame { width: 100%; height: 420rpx; border-radius: 14rpx; background: #111; margin-top: 16rpx; }
.frame.placeholder { display: flex; align-items: center; justify-content: center; color: #889; font-size: 26rpx; }
.live-title { font-size: 32rpx; font-weight: 600; margin-top: 16rpx; }
.meta { margin-top: 8rpx; }
.row-actions { display: flex; gap: 16rpx; margin-top: 20rpx; }
.btn-ghost {
  flex: 1;
  margin: 0;
  font-size: 27rpx;
  color: #1f6f8b;
  background: #e8f2f6;
  border-radius: 12rpx;
  padding: 16rpx 0;
  line-height: 1.4;
}
.btn-danger {
  flex: 1;
  margin: 0;
  font-size: 27rpx;
  color: #fff;
  background: #c0392b;
  border-radius: 12rpx;
  padding: 16rpx 0;
  line-height: 1.4;
}
.save-last { margin-top: 16rpx; }
.replay { display: flex; align-items: center; gap: 16rpx; padding: 18rpx 0; border-bottom: 1rpx solid #f0f4f6; }
.cover { width: 150rpx; height: 100rpx; border-radius: 10rpx; background: #eef3f5; flex-shrink: 0; }
.cover.placeholder { display: flex; align-items: center; justify-content: center; color: #9fb2ba; font-size: 24rpx; }
.replay-info { flex: 1; min-width: 0; }
.replay-title { font-size: 29rpx; font-weight: 600; }
.play-btn {
  margin: 0;
  font-size: 25rpx;
  color: #fff;
  background: #1f6f8b;
  border-radius: 30rpx;
  padding: 8rpx 26rpx;
  line-height: 1.6;
}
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
.play-frame { width: 100%; height: 420rpx; background: #111; }
.play-info { padding: 16rpx 24rpx 0; }
.row-actions { padding: 0 24rpx 30rpx; }
</style>
