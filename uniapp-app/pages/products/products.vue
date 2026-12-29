<template>
  <view class="page">
    <view class="card head">
      <view class="row-between">
        <view class="section-title">{{ canTeach ? "商品管理" : "课程商城" }}</view>
        <view class="tabs">
          <text class="tab" :class="{ on: tab === 'all' }" @click="tab = 'all'">全部</text>
          <text v-if="!canTeach" class="tab" :class="{ on: tab === 'mine' }" @click="tab = 'mine'">我的课程</text>
        </view>
      </view>
    </view>

    <!-- 教师上传商品 -->
    <view v-if="canTeach" class="card">
      <view class="section-title">上架课程</view>
      <view class="field">
        <text class="label">商品名称</text>
        <input v-model="form.title" class="input" placeholder="请输入课程名称" placeholder-class="ph" />
      </view>
      <view class="field">
        <text class="label">课程形式</text>
        <picker :range="forms" @change="onFormChange">
          <view class="input">{{ form.form }}</view>
        </picker>
      </view>
      <view class="field">
        <text class="label">课程海报</text>
        <view class="upload-row">
          <button class="mini-btn" :disabled="uploadingCover" @click="chooseCover">{{ form.cover ? "更换海报" : "上传海报" }}</button>
          <image v-if="form.cover" class="cover-preview" :src="fullUrl(form.cover)" mode="aspectFill" />
        </view>
      </view>
      <view class="field">
        <text class="label">班次 / 类型</text>
        <input v-model="form.group_type" class="input" placeholder="如：23 软件 1 班 / Java 方向" placeholder-class="ph" />
      </view>
      <view class="row2">
        <view class="field half">
          <text class="label">价格（元）</text>
          <input v-model="form.price" type="number" class="input" placeholder="0" placeholder-class="ph" />
        </view>
        <view class="field half">
          <text class="label">状态</text>
          <picker :range="statuses" @change="onStatusChange">
            <view class="input">{{ form.status }}</view>
          </picker>
        </view>
      </view>
      <view v-if="form.form === '直播课'" class="field">
        <text class="label">开播时间（可选）</text>
        <input v-model="form.start_time" class="input" placeholder="如：2026-11-25 19:30" placeholder-class="ph" />
      </view>
      <view class="field">
        <text class="label">上课日期（可选）</text>
        <view class="row2">
          <picker mode="date" :value="form.date_from" @change="onDateFrom">
            <view class="input half">{{ form.date_from || "开始日期" }}</view>
          </picker>
          <picker mode="date" :value="form.date_to" @change="onDateTo">
            <view class="input half">{{ form.date_to || "结束日期" }}</view>
          </picker>
        </view>
      </view>
      <view class="field">
        <text class="label">上课日</text>
        <picker :range="weekdayOptions" @change="onWeekdays">
          <view class="input">{{ form.weekdays || "请选择（周末 / 周一至周五 / 每天）" }}</view>
        </picker>
      </view>
      <view class="field">
        <text class="label">每天时间段（可选）</text>
        <view class="row2">
          <picker mode="time" :value="form.time_from" @change="onTimeFrom">
            <view class="input half">{{ form.time_from || "开始时间" }}</view>
          </picker>
          <picker mode="time" :value="form.time_to" @change="onTimeTo">
            <view class="input half">{{ form.time_to || "结束时间" }}</view>
          </picker>
        </view>
      </view>
      <view v-if="form.form === '录播课'" class="field">
        <text class="label">录播内容</text>
        <view class="upload-row">
          <button class="mini-btn" :disabled="uploadingVideo" @click="chooseVideo">{{ form.video_name ? "更换视频" : "上传视频" }}</button>
          <text v-if="form.video_name" class="muted file-name">{{ form.video_name }}</text>
        </view>
        <picker v-if="replays.length" :range="replayTitles" @change="pickReplay">
          <view class="input">{{ form.replay_id ? "已选回放：" + replayTitle : "或选择直播回放" }}</view>
        </picker>
      </view>
      <view v-if="form.form === '录播课'" class="field">
        <text class="label">录播时长</text>
        <input v-model="form.duration" class="input" placeholder="如：45 分钟" placeholder-class="ph" />
      </view>
      <button class="btn-primary" :loading="saving" @click="save">上架商品</button>
    </view>

    <!-- 商品列表 -->
    <view class="card">
      <view v-if="!shown.length" class="empty">{{ tab === "mine" ? "暂无已购课程" : "暂无课程" }}</view>
      <view v-for="p in shown" :key="p.id" class="product">
        <image v-if="p.cover" class="p-cover" :src="fullUrl(p.cover)" mode="aspectFill" />
        <view class="row-between">
          <view class="p-title">{{ p.title }}</view>
          <view class="badge">{{ p.status }}</view>
        </view>
        <view class="muted meta">{{ p.form }} · {{ p.group_type || "未分类" }} · {{ p.teacher }}</view>
        <view v-if="scheduleText(p)" class="muted meta">上课：{{ scheduleText(p) }}</view>
        <view v-else-if="p.start_time" class="muted meta">开播：{{ p.start_time }}</view>
        <view class="row-between price-row">
          <text class="price">¥{{ p.price }}</text>
          <text v-if="canTeach" class="muted">已购 {{ p.buyers }} 人</text>
        </view>
        <view class="row-actions">
          <block v-if="canTeach">
            <button class="mini-btn" @click="showBuyers(p)">购买名单</button>
            <button class="mini-btn" @click="openReschedule(p)">调课</button>
            <button class="mini-btn" @click="generateCodes(p)">兑换码</button>
            <button class="mini-btn danger" @click="remove(p)">下架</button>
          </block>
          <block v-else>
            <button v-if="!isBought(p)" class="mini-btn" @click="openProduct(p)">购买</button>
            <button v-else class="mini-btn" @click="watch(p)">观看</button>
          </block>
        </view>
      </view>
    </view>

    <!-- 购买名单 -->
    <view v-if="buyers" class="mask" @click="buyers = null">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>购买名单 · {{ buyers.product.title }}</text>
          <text class="close" @click="buyers = null">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view v-if="!buyers.list.length" class="empty">暂无购买</view>
          <view v-for="(b, i) in buyers.list" :key="i" class="kv">
            <text>{{ b.student }}</text>
            <text class="muted">{{ b.time }}</text>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 调课 -->
    <view v-if="rescheduling" class="mask" @click="rescheduling = null">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>调课 · {{ rescheduling.title }}</text>
          <text class="close" @click="rescheduling = null">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="field">
            <text class="label">上课日期</text>
            <view class="row2">
              <picker mode="date" :value="rForm.date_from" @change="e => rForm.date_from = e.detail.value">
                <view class="input half">{{ rForm.date_from || "开始日期" }}</view>
              </picker>
              <picker mode="date" :value="rForm.date_to" @change="e => rForm.date_to = e.detail.value">
                <view class="input half">{{ rForm.date_to || "结束日期" }}</view>
              </picker>
            </view>
          </view>
          <view class="field">
            <text class="label">上课日</text>
            <picker :range="weekdayOptions" @change="e => rForm.weekdays = weekdayOptions[e.detail.value]">
              <view class="input">{{ rForm.weekdays || "请选择" }}</view>
            </picker>
          </view>
          <view class="field">
            <text class="label">每天时间段</text>
            <view class="row2">
              <picker mode="time" :value="rForm.time_from" @change="e => rForm.time_from = e.detail.value">
                <view class="input half">{{ rForm.time_from || "开始时间" }}</view>
              </picker>
              <picker mode="time" :value="rForm.time_to" @change="e => rForm.time_to = e.detail.value">
                <view class="input half">{{ rForm.time_to || "结束时间" }}</view>
              </picker>
            </view>
          </view>
          <button class="btn-primary" :loading="savingReschedule" @click="saveReschedule">保存调课并通知学生</button>
        </scroll-view>
      </view>
    </view>

    <!-- 录播播放 -->
    <view v-if="watching" class="mask" @click="closeWatch">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>{{ watching.title }}</text>
          <text class="close" @click="closeWatch">×</text>
        </view>
        <video v-if="watching.video_url" class="video" :src="fullUrl(watching.video_url)" controls></video>
        <block v-else-if="replayFrames.length">
          <image class="video" :src="replayFrame" mode="aspectFill" />
          <view class="muted play-info">回放 · 第 {{ replayIdx + 1 }}/{{ replayFrames.length }} 帧</view>
          <view class="row-actions">
            <button class="mini-btn" @click="toggleReplay">{{ replayTimer ? "暂停" : "播放" }}</button>
            <button class="mini-btn" @click="closeWatch">关闭</button>
          </view>
        </block>
        <view v-else class="empty">暂无录播内容</view>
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
      tab: "all",
      products: [],
      boughtList: [],
      replays: [],
      forms: ["直播课", "录播课"],
      statuses: ["未开始", "进行中", "已结束", "上架"],
      weekdayOptions: ["周末", "周一至周五", "每天"],
      form: {
        title: "", form: "直播课", group_type: "", price: "", status: "未开始",
        start_time: "", video_url: "", video_name: "", replay_id: "",
        cover: "", duration: "", date_from: "", date_to: "", weekdays: "", time_from: "", time_to: ""
      },
      saving: false,
      uploadingVideo: false,
      uploadingCover: false,
      buyers: null,
      rescheduling: null,
      rForm: { date_from: "", date_to: "", weekdays: "", time_from: "", time_to: "" },
      savingReschedule: false,
      watching: null,
      replayFrames: [],
      replayIdx: 0,
      replayTimer: null,
      replayFrame: ""
    };
  },
  computed: {
    canTeach() {
      return ["教师", "教秘", "企业导师", "企业教秘", "管理员"].includes(this.user.role);
    },
    shown() {
      return this.tab === "mine" ? this.boughtList : this.products;
    },
    replayTitles() {
      return this.replays.map((r) => r.title);
    },
    replayTitle() {
      const r = this.replays.find((x) => x.id === this.form.replay_id);
      return r ? r.title : "";
    }
  },
  onShow() {
    this.user = getUser() || {};
    this.load();
  },
  onHide() {
    this.stopReplayTimer();
  },
  onUnload() {
    this.stopReplayTimer();
  },
  methods: {
    scheduleText(p) {
      if (!p) return "";
      const parts = [];
      if (p.date_from || p.date_to) parts.push(`${p.date_from || "?"} 至 ${p.date_to || "?"}`);
      if (p.weekdays) parts.push(p.weekdays);
      if (p.time_from || p.time_to) parts.push(`每天 ${p.time_from || "?"}-${p.time_to || "?"}`);
      return parts.join(" · ");
    },
    async load() {
      try {
        this.products = await request("GET", "/api/products");
        this.boughtList = await request("GET", "/api/products/bought?name=" + encodeURIComponent(this.user.name || ""));
        this.replays = await request("GET", "/api/live/replays");
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    onFormChange(e) {
      this.form.form = this.forms[Number(e.detail.value)] || "直播课";
    },
    onStatusChange(e) {
      this.form.status = this.statuses[Number(e.detail.value)] || "未开始";
    },
    onDateFrom(e) { this.form.date_from = e.detail.value; },
    onDateTo(e) { this.form.date_to = e.detail.value; },
    onWeekdays(e) { this.form.weekdays = this.weekdayOptions[Number(e.detail.value)] || ""; },
    onTimeFrom(e) { this.form.time_from = e.detail.value; },
    onTimeTo(e) { this.form.time_to = e.detail.value; },
    pickReplay(e) {
      const r = this.replays[Number(e.detail.value)];
      if (r) {
        this.form.replay_id = r.id;
        if (!this.form.duration) this.form.duration = r.duration || "";
      }
    },
    chooseCover() {
      uni.chooseImage({
        count: 1,
        sizeType: ["compressed"],
        sourceType: ["album", "camera"],
        success: async (res) => {
          const path = (res.tempFilePaths || [])[0];
          if (!path) return;
          this.uploadingCover = true;
          try {
            const up = await uploadFile("/api/upload/file", path, "file");
            this.form.cover = up.url;
            uni.showToast({ title: "海报已上传", icon: "success" });
          } catch (e) {
            uni.showToast({ title: e.message, icon: "none" });
          } finally {
            this.uploadingCover = false;
          }
        }
      });
    },
    chooseVideo() {
      uni.chooseVideo({
        sourceType: ["album", "camera"],
        maxDuration: 300,
        success: async (res) => {
          this.uploadingVideo = true;
          try {
            const up = await uploadFile("/api/upload/video", res.tempFilePath, "file");
            this.form.video_url = up.url;
            this.form.video_name = up.name || (res.tempFile && res.tempFile.name) || "录播视频";
          } catch (e) {
            uni.showToast({ title: e.message, icon: "none" });
          } finally {
            this.uploadingVideo = false;
          }
        }
      });
    },
    async save() {
      if (!this.form.title.trim()) return uni.showToast({ title: "请填写商品名称", icon: "none" });
      this.saving = true;
      try {
        await request("POST", "/api/products", {
          title: this.form.title.trim(),
          form: this.form.form,
          group_type: this.form.group_type.trim(),
          price: this.form.price,
          status: this.form.status,
          start_time: this.form.start_time.trim(),
          video_url: this.form.video_url,
          video_name: this.form.video_name,
          replay_id: this.form.replay_id,
          cover: this.form.cover,
          duration: this.form.duration,
          date_from: this.form.date_from,
          date_to: this.form.date_to,
          weekdays: this.form.weekdays,
          time_from: this.form.time_from,
          time_to: this.form.time_to,
          teacher: this.user.name || "教师"
        });
        uni.showToast({ title: "已上架", icon: "success" });
        this.form = {
          title: "", form: "直播课", group_type: "", price: "", status: "未开始",
          start_time: "", video_url: "", video_name: "", replay_id: "",
          cover: "", duration: "", date_from: "", date_to: "", weekdays: "", time_from: "", time_to: ""
        };
        await this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.saving = false;
      }
    },
    isBought(p) {
      return this.boughtList.some((x) => x.id === p.id);
    },
    openProduct(p) {
      uni.navigateTo({ url: "/pages/course-detail/course-detail?id=" + p.id });
    },
    async watch(p) {
      if (p.form === "直播课") {
        uni.switchTab({ url: "/pages/live/live" });
        return;
      }
      if (p.video_url) {
        this.watching = p;
        return;
      }
      if (p.replay_id) {
        try {
          const d = await request("GET", "/api/live/replays/" + p.replay_id);
          this.watching = p;
          this.replayFrames = Array.isArray(d.frames) ? d.frames : [];
          this.replayIdx = 0;
          this.replayFrame = this.replayFrames.length ? fullUrl(this.replayFrames[0]) : "";
          this.stopReplayTimer();
          if (this.replayFrames.length) this.replayTimer = setInterval(this.nextReplayFrame, 2000);
        } catch (e) {
          uni.showToast({ title: e.message, icon: "none" });
        }
        return;
      }
      uni.showToast({ title: "暂无可播放内容", icon: "none" });
    },
    nextReplayFrame() {
      if (!this.replayFrames.length) return;
      this.replayIdx = (this.replayIdx + 1) % this.replayFrames.length;
      this.replayFrame = fullUrl(this.replayFrames[this.replayIdx]);
    },
    toggleReplay() {
      if (this.replayTimer) {
        this.stopReplayTimer();
      } else if (this.replayFrames.length) {
        this.replayTimer = setInterval(this.nextReplayFrame, 2000);
      }
    },
    stopReplayTimer() {
      if (this.replayTimer) {
        clearInterval(this.replayTimer);
        this.replayTimer = null;
      }
    },
    closeWatch() {
      this.stopReplayTimer();
      this.watching = null;
      this.replayFrames = [];
      this.replayIdx = 0;
      this.replayFrame = "";
    },
    async showBuyers(p) {
      try {
        const list = await request("GET", "/api/products/" + p.id + "/buyers");
        this.buyers = { product: p, list };
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    openReschedule(p) {
      this.rescheduling = p;
      this.rForm = {
        date_from: p.date_from || "",
        date_to: p.date_to || "",
        weekdays: p.weekdays || "",
        time_from: p.time_from || "",
        time_to: p.time_to || ""
      };
    },
    async saveReschedule() {
      if (!this.rescheduling) return;
      this.savingReschedule = true;
      try {
        const r = await request("PUT", "/api/products/" + this.rescheduling.id, {
          date_from: this.rForm.date_from,
          date_to: this.rForm.date_to,
          weekdays: this.rForm.weekdays,
          time_from: this.rForm.time_from,
          time_to: this.rForm.time_to
        });
        uni.showToast({ title: r && r.changed ? "调课成功，已通知学生" : "时间未变化", icon: "none" });
        this.rescheduling = null;
        await this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.savingReschedule = false;
      }
    },
    async generateCodes(p) {
      try {
        const r = await request("POST", "/api/codes/generate", { product_id: p.id, count: 5, prefix: "ELMS" });
        const codes = (r && r.codes ? r.codes : []).join("\n");
        uni.showModal({
          title: "兑换码（5 个）",
          content: codes || "生成失败",
          showCancel: false
        });
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      }
    },
    remove(p) {
      uni.showModal({
        title: "下架商品",
        content: "确认下架《" + p.title + "》？",
        success: async (r) => {
          if (!r.confirm) return;
          try {
            await request("DELETE", "/api/products/" + p.id);
            await this.load();
          } catch (e) {
            uni.showToast({ title: e.message, icon: "none" });
          }
        }
      });
    }
  }
};
</script>

<style scoped>
.head { margin-top: 12rpx; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.section-title { font-size: 34rpx; font-weight: 700; }
.tabs { display: flex; gap: 18rpx; }
.tab { font-size: 25rpx; color: #7a8a92; padding: 6rpx 16rpx; border-radius: 20rpx; }
.tab.on { background: #e8f2f6; color: #1f6f8b; font-weight: 600; }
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
.upload-row { display: flex; align-items: center; gap: 16rpx; margin-bottom: 12rpx; }
.file-name { font-size: 24rpx; }
.mini-btn {
  margin: 0;
  font-size: 25rpx;
  color: #1f6f8b;
  background: #e8f2f6;
  border-radius: 30rpx;
  padding: 8rpx 26rpx;
  line-height: 1.6;
}
.mini-btn.danger { color: #c0392b; background: #fbeaea; }
.product { padding: 18rpx 0; border-bottom: 1rpx solid #f0f4f6; }
.p-cover { width: 100%; height: 200rpx; border-radius: 14rpx; margin-bottom: 14rpx; background: #eef3f5; }
.p-title { font-size: 31rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.meta { margin-top: 8rpx; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; background: #eef3f5; color: #5b6b7a; }
.price-row { margin-top: 10rpx; }
.price { font-size: 36rpx; font-weight: 700; color: #d9534f; }
.row-actions { display: flex; gap: 16rpx; margin-top: 14rpx; flex-wrap: wrap; }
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
.kv { display: flex; justify-content: space-between; padding: 16rpx 0; border-bottom: 1rpx solid #f0f4f6; font-size: 28rpx; }
.video { width: 100%; height: 420rpx; background: #111; }
.play-info { padding: 14rpx 24rpx 0; }
</style>
