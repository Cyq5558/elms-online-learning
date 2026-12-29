<template>
  <view class="page">
    <view class="card head">
      <view class="row-between">
        <view>
          <view class="section-title">{{ canWrite ? "作业批阅" : "我的作业" }}</view>
        </view>
        <view v-if="canWrite" class="count">
          <text class="num">{{ pendingCount }}</text>
          <text class="muted">待批</text>
        </view>
      </view>
    </view>

    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!answers.length" class="empty">暂无作业记录</view>

    <view class="card item" v-for="a in answers" :key="a.no" @click="open(a)">
      <view class="row-between">
        <view class="a-name">{{ a.student }} · {{ a.exam }}</view>
        <view class="badge" :class="a.status === '已批改' ? 'green' : 'amber'">{{ a.status }}</view>
      </view>
      <view class="muted meta">答卷号 {{ a.no }} · {{ a.time }}</view>
      <view class="tags">
        <text v-if="a.content" class="tag">文字</text>
        <text v-if="a.files && a.files.length" class="tag">附件 {{ a.files.length }}</text>
        <text v-if="a.video_url" class="tag">视频</text>
      </view>
      <view class="row-between score-row">
        <text class="muted">{{ canWrite ? "点击批改" : "总分" }}</text>
        <text class="score">{{ a.status === "已批改" ? a.score : "—" }}</text>
      </view>
    </view>

    <!-- 详情（学生 / 只读） -->
    <view v-if="detail" class="mask" @click="detail = null">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>答卷详情</text>
          <text class="close" @click="detail = null">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="muted">答卷号：{{ detail.no }}</view>
          <view class="muted">任务：{{ detail.exam }}</view>
          <view class="muted">提交时间：{{ detail.time }}</view>
          <view class="kv"><text>客观题</text><text>{{ detail.objective }} 分</text></view>
          <view class="kv"><text>主观题</text><text>{{ detail.subjective }} 分</text></view>
          <view class="kv"><text>总分</text><text class="score">{{ detail.status === "已批改" ? detail.score : "—" }} 分</text></view>
          <view v-if="detail.comment" class="comment">评语：{{ detail.comment }}</view>

          <view class="block">
            <view class="block-title">文字作答</view>
            <view class="content-text">{{ detail.content || "（未提交文字作答）" }}</view>
          </view>

          <view v-if="allFiles(detail).length" class="block">
            <view class="block-title">附件（{{ allFiles(detail).length }}）</view>
            <view v-for="(f, i) in allFiles(detail)" :key="i" class="file-row">
              <text class="file-name">{{ f.name }}</text>
              <image v-if="f.kind === 'image'" class="thumb" :src="fullUrl(f.url)" mode="aspectFill" @click="preview(f)" />
              <audio v-else-if="f.kind === 'audio'" class="audio" :src="fullUrl(f.url)" controls />
              <video v-else-if="isVideoUrl(f.url)" class="video" :src="fullUrl(f.url)" controls />
              <view v-else class="link" @click="copyLink(f)">复制下载链接</view>
            </view>
          </view>

          <video v-if="detail.video_url" class="video full" :src="fullUrl(detail.video_url)" controls></video>
        </scroll-view>
      </view>
    </view>

    <!-- 批改弹层（教师 / 教秘 / 企业导师） -->
    <view v-if="grading" class="mask" @click="grading = null">
      <view class="sheet" @click.stop>
        <view class="sheet-head">
          <text>批改答卷</text>
          <text class="close" @click="grading = null">×</text>
        </view>
        <scroll-view scroll-y class="sheet-body">
          <view class="student">
            <view class="s-name">{{ grading.student }}</view>
            <view class="muted">{{ grading.exam }} · {{ grading.no }}</view>
          </view>
          <view class="kv"><text>客观题（系统预填，可修正）</text><text>{{ grading.objective }} 分</text></view>

          <view class="block">
            <view class="block-title">文字作答</view>
            <view class="content-text">{{ grading.content || "（未提交文字作答）" }}</view>
          </view>

          <view v-if="allFiles(grading).length" class="block">
            <view class="block-title">附件（{{ allFiles(grading).length }}）</view>
            <view v-for="(f, i) in allFiles(grading)" :key="i" class="file-row">
              <text class="file-name">{{ f.name }}</text>
              <image v-if="f.kind === 'image'" class="thumb" :src="fullUrl(f.url)" mode="aspectFill" @click="preview(f)" />
              <audio v-else-if="f.kind === 'audio'" class="audio" :src="fullUrl(f.url)" controls />
              <video v-else-if="isVideoUrl(f.url)" class="video" :src="fullUrl(f.url)" controls />
              <view v-else class="link" @click="copyLink(f)">复制下载链接</view>
            </view>
          </view>

          <view class="field">
            <text class="label">客观分（0-60）</text>
            <input v-model="form.objective" type="number" class="input" placeholder="0" placeholder-class="ph" />
          </view>
          <view class="field">
            <text class="label">主观分（0-40）</text>
            <input v-model="form.subjective" type="number" class="input" placeholder="0" placeholder-class="ph" />
          </view>
          <view class="field">
            <text class="label">评语</text>
            <textarea v-model="form.comment" class="area" placeholder="填写批改评语" placeholder-class="ph" />
          </view>

          <button class="ai-btn" :loading="aiLoading" @click="aiSuggest">AI 批改建议</button>
          <button class="btn-primary save" :loading="saving" @click="saveGrade">保存批改</button>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script>
import { request, fullUrl, getUser } from "../../common/request";

export default {
  data() {
    return {
      answers: [],
      loading: true,
      detail: null,
      grading: null,
      form: { objective: 0, subjective: 0, comment: "" },
      saving: false,
      aiLoading: false,
      user: {}
    };
  },
  computed: {
    canWrite() {
      return ["教师", "教秘", "企业导师", "企业教秘"].includes(this.user.role);
    },
    pendingCount() {
      return this.answers.filter((a) => a.status !== "已批改").length;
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
        this.answers = await request("GET", "/api/answers");
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.loading = false;
      }
    },
    open(a) {
      if (this.canWrite) this.startGrade(a);
      else this.detail = a;
    },
    startGrade(a) {
      this.grading = a;
      this.form = {
        objective: a.objective || 0,
        subjective: a.subjective || 0,
        comment: a.comment || ""
      };
    },
    allFiles(a) {
      return a && Array.isArray(a.files) ? a.files : [];
    },
    isVideoUrl(url) {
      return /\.(mp4|mov|m4v|webm|avi|3gp)(\?|$)/i.test(String(url || ""));
    },
    preview(f) {
      uni.previewImage({ urls: [fullUrl(f.url)] });
    },
    copyLink(f) {
      uni.setClipboardData({
        data: fullUrl(f.url),
        success: () => uni.showToast({ title: "链接已复制", icon: "success" })
      });
    },
    async aiSuggest() {
      if (!this.grading) return;
      this.aiLoading = true;
      try {
        const r = await request("POST", "/api/ai/grade", { no: this.grading.no });
        this.form.subjective = r.subjective;
        this.form.comment = r.comment;
        uni.showToast({ title: "建议已填入", icon: "none" });
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.aiLoading = false;
      }
    },
    async saveGrade() {
      if (!this.grading) return;
      const obj = Math.max(0, Math.min(60, Number(this.form.objective) || 0));
      const sub = Math.max(0, Math.min(40, Number(this.form.subjective) || 0));
      this.saving = true;
      try {
        await request("PUT", "/api/answers/" + this.grading.no, {
          objective: obj,
          subjective: sub,
          comment: this.form.comment.trim()
        });
        uni.showToast({ title: "批改已保存", icon: "success" });
        this.grading = null;
        await this.load();
      } catch (e) {
        uni.showToast({ title: e.message, icon: "none" });
      } finally {
        this.saving = false;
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
.num { font-size: 52rpx; font-weight: 700; color: #d99a2b; }
.item { margin-top: 12rpx; }
.a-name { font-size: 30rpx; font-weight: 600; flex: 1; padding-right: 14rpx; }
.meta { margin-top: 8rpx; }
.tags { display: flex; gap: 10rpx; margin-top: 10rpx; }
.tag {
  font-size: 22rpx;
  color: #1f6f8b;
  background: #e8f2f6;
  border-radius: 10rpx;
  padding: 2rpx 12rpx;
}
.score-row { margin-top: 12rpx; }
.score { font-size: 40rpx; font-weight: 700; color: #1f6f8b; }
.badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 16rpx; }
.green { background: #e6f4ea; color: #2e9e5b; }
.amber { background: #fdf3e3; color: #d99a2b; }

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
  max-height: 85vh;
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
.student { margin-bottom: 16rpx; }
.s-name { font-size: 34rpx; font-weight: 700; }
.kv {
  display: flex;
  justify-content: space-between;
  padding: 14rpx 0;
  border-bottom: 1rpx solid #f0f4f6;
  font-size: 28rpx;
}
.comment { margin-top: 16rpx; color: #4a626b; font-size: 28rpx; }
.block { margin-top: 18rpx; }
.block-title { font-size: 26rpx; color: #4a626b; margin-bottom: 10rpx; }
.content-text {
  background: #f7fafb;
  border-radius: 12rpx;
  padding: 16rpx 18rpx;
  font-size: 28rpx;
  line-height: 1.6;
  color: #16363f;
  white-space: pre-wrap;
  word-break: break-all;
}
.file-row { padding: 10rpx 0; border-bottom: 1rpx dashed #eef3f5; }
.file-name { font-size: 27rpx; color: #16363f; display: block; margin-bottom: 8rpx; }
.thumb { width: 220rpx; height: 160rpx; border-radius: 10rpx; background: #eef3f5; }
.audio { width: 100%; }
.video { width: 100%; height: 300rpx; border-radius: 12rpx; background: #000; }
.video.full { margin-top: 18rpx; }
.link { color: #1f6f8b; font-size: 27rpx; }
.field { margin-top: 22rpx; }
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
.area {
  width: 100%;
  min-height: 140rpx;
  border: 1rpx solid #dde7ea;
  border-radius: 12rpx;
  padding: 16rpx 20rpx;
  background: #fafcfd;
  font-size: 28rpx;
  box-sizing: border-box;
}
.ph { color: #a9bcc3; }
.ai-btn {
  margin-top: 20rpx;
  font-size: 27rpx;
  color: #8a5a00;
  background: #fdf3e0;
  border-radius: 12rpx;
}
.save { margin-top: 16rpx; }
</style>
